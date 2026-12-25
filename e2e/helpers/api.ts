export const DEFAULT_API_URL =
  'https://remindanyone-109055600533.us-central1.run.app';

/** Valid 16x16 JPEG Data URI so Android Image renders cleanly in E2E tests. */
export const E2E_SAMPLE_JPEG_DATA_URI =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABLAAEBAAAAAAAAAAAAAAAAAAAABgEBAAAAAAAAAAAAAAAAAAAABhABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJsAsE3/2Q==';

export interface E2eReminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  status: 'Created' | 'Completed';
  creator_id: number;
  recipient_id: number;
  last_reminded_at?: string | null;
  has_attachment_photo?: boolean;
  has_completion_photo?: boolean;
}

export interface CreateReminderInput {
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  recipient_id: number;
  attachment_photo?: string | null;
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Unexpected non-JSON response (${response.status}): ${text.slice(0, 200)}`,
    );
  }
}

async function requireJson(
  response: Response,
  fallbackMessage: string,
): Promise<any> {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `${fallbackMessage}: ${response.status} ${response.statusText}${body ? ` - ${body.slice(0, 200)}` : ''}`,
    );
  }
  return readJson(response);
}

export function createE2eApiClient(baseUrl?: string): {
  baseUrl: string;
  createdReminderIds: Set<number>;
  loginTestUser(): Promise<string>;
  loginSender(): Promise<string>;
  getMe(token: string): Promise<{ id: number; username: string }>;
  ensureFriendship(senderToken: string, friendIdentifier?: string): Promise<void>;
  listReminders(token: string): Promise<E2eReminder[]>;
  createReminder(
    token: string,
    input: CreateReminderInput,
  ): Promise<E2eReminder>;
  updateReminderStatus(
    token: string,
    reminderId: number,
    status: 'Created' | 'Completed',
    completionPhoto?: string | null,
  ): Promise<E2eReminder>;
  deleteReminder(token: string, id: number): Promise<void>;
  cleanupCreatedReminders(token: string): Promise<void>;
  cleanupStaleE2eReminders(token: string, creatorId: number): Promise<void>;
} {
  const resolvedBaseUrl =
    baseUrl ??
    process.env.API_URL ??
    process.env.EXPO_PUBLIC_API_URL ??
    DEFAULT_API_URL;
  const createdReminderIds = new Set<number>();
  const createdByToken = new Map<number, string>();

  async function apiFetch(
    path: string,
    init: RequestInit = {},
    token?: string,
  ): Promise<Response> {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(joinUrl(resolvedBaseUrl, path), { ...init, headers });
  }

  return {
    baseUrl: resolvedBaseUrl,
    createdReminderIds,

    async loginTestUser(): Promise<string> {
      const response = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ id_token: 'test-token' }),
      });
      const data = await requireJson(response, 'Test-user login failed');
      if (!data || typeof data.access_token !== 'string') {
        throw new Error('Test-user login response did not contain access_token');
      }
      return data.access_token;
    },

    async loginSender(): Promise<string> {
      const body =
        'username=test_sender&password=dev';
      const headers = new Headers({
        'Content-Type': 'application/x-www-form-urlencoded',
      });
      const response = await fetch(joinUrl(resolvedBaseUrl, '/auth/token'), {
        method: 'POST',
        headers,
        body,
      });
      const data = await requireJson(response, 'Sender login failed');
      if (!data || typeof data.access_token !== 'string') {
        throw new Error('Sender login response did not contain access_token');
      }
      return data.access_token;
    },

    async getMe(
      token: string,
    ): Promise<{ id: number; username: string }> {
      const response = await apiFetch('/auth/me', { method: 'GET' }, token);
      const data = await requireJson(response, 'Fetching current user failed');
      if (
        !data ||
        typeof data.id !== 'number' ||
        typeof data.username !== 'string'
      ) {
        throw new Error('Unexpected /auth/me response');
      }
      return { id: data.id, username: data.username };
    },

    async ensureFriendship(
      senderToken: string,
      friendIdentifier = 'testuser',
    ): Promise<void> {
      const response = await apiFetch(
        '/friends/',
        {
          method: 'POST',
          body: JSON.stringify({
            friend_email_or_username: friendIdentifier,
          }),
        },
        senderToken,
      );

      if (response.ok) return;
      if (response.status >= 400 && response.status < 500) return;

      const body = await response.text();
      throw new Error(
        `Ensuring friendship failed: ${response.status} ${response.statusText}${body ? ` - ${body.slice(0, 200)}` : ''}`,
      );
    },

    async listReminders(token: string): Promise<E2eReminder[]> {
      const response = await apiFetch(
        '/reminders/',
        { method: 'GET' },
        token,
      );
      const data = await requireJson(
        response,
        'Listing reminders failed',
      );
      if (!Array.isArray(data)) {
        throw new Error('Unexpected /reminders/ response');
      }
      return data as E2eReminder[];
    },

    async createReminder(
      token: string,
      input: CreateReminderInput,
    ): Promise<E2eReminder> {
      const response = await apiFetch(
        '/reminders/',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
        token,
      );
      const data = await requireJson(
        response,
        'Creating reminder failed',
      );
      if (!data || typeof data.id !== 'number') {
        throw new Error('Unexpected create-reminder response');
      }
      createdReminderIds.add(data.id);
      createdByToken.set(data.id, token);
      return data as E2eReminder;
    },

    async updateReminderStatus(
      token: string,
      reminderId: number,
      status: 'Created' | 'Completed',
      completionPhoto?: string | null,
    ): Promise<E2eReminder> {
      const response = await apiFetch(
        `/reminders/${encodeURIComponent(String(reminderId))}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            status,
            ...(completionPhoto ? { completion_photo: completionPhoto } : {}),
          }),
        },
        token,
      );
      const data = await requireJson(
        response,
        `Updating reminder ${reminderId} failed`,
      );
      if (!data || typeof data.id !== 'number') {
        throw new Error('Unexpected update-reminder response');
      }
      return data as E2eReminder;
    },

    async deleteReminder(token: string, id: number): Promise<void> {
      const response = await apiFetch(
        `/reminders/${encodeURIComponent(String(id))}`,
        { method: 'DELETE' },
        token,
      );

      if (response.ok || response.status === 404) {
        createdReminderIds.delete(id);
        createdByToken.delete(id);
        return;
      }

      const body = await response.text();
      throw new Error(
        `Deleting reminder ${id} failed: ${response.status} ${response.statusText}${body ? ` - ${body.slice(0, 200)}` : ''}`,
      );
    },

    async cleanupCreatedReminders(token: string): Promise<void> {
      const ids = Array.from(createdReminderIds).filter(
        (id) => createdByToken.get(id) === token,
      );
      await Promise.all(
        ids.map(async (id) => {
          try {
            await this.deleteReminder(token, id);
          } catch (error) {
            const detail =
              error instanceof Error ? error.message : String(error);
            console.warn(
              `[E2E cleanup] Failed to delete reminder ${id}: ${detail}`,
            );
          }
        }),
      );
    },

    async cleanupStaleE2eReminders(
      token: string,
      creatorId: number,
    ): Promise<void> {
      try {
        const reminders = await this.listReminders(token);
        const stale = reminders.filter(
          (r) => r.creator_id === creatorId && /^TC\d{2}\b/.test(r.title),
        );
        await Promise.all(
          stale.map(async (r) => {
            try {
              await this.deleteReminder(token, r.id);
            } catch (error) {
              const detail =
                error instanceof Error ? error.message : String(error);
              console.warn(
                `[E2E stale cleanup] Failed to delete reminder ${r.id}: ${detail}`,
              );
            }
          }),
        );
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.warn(
          `[E2E stale cleanup] Failed to list reminders: ${detail}`,
        );
      }
    },
  };
}
