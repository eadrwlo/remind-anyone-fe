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
  status: 'Created' | 'InProgress' | 'Completed';
  creator_id: number;
  recipient_id: number;
  last_reminded_at?: string | null;
  has_attachment_photo?: boolean;
  has_completion_photo?: boolean;
}

export interface E2eReminderLimits {
  tier: string;
  active_reminders_used: number;
  active_reminders_limit: number;
  total_reminders_created: number;
  upgrade_available: boolean;
}

export interface E2eUser {
  id: number;
  email?: string;
  username: string;
  full_name?: string | null;
  picture?: string | null;
}

export interface E2eFriendInvitation {
  user: E2eUser;
  status: 'Pending' | 'Accepted';
  created_at: string;
}

export interface E2eFriendInvitationsResponse {
  incoming: E2eFriendInvitation[];
  outgoing: E2eFriendInvitation[];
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

const FETCH_RETRY_DELAYS_MS = [150, 400] as const;
const TRANSIENT_FETCH_ERROR_CODES = new Set([
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'EPIPE',
  'ETIMEDOUT',
  'EAI_AGAIN',
]);

function isTransientFetchNetworkError(error: unknown): boolean {
  let current: unknown = error;
  const visited = new Set<unknown>();
  while (current && !visited.has(current)) {
    visited.add(current);
    if (typeof current !== 'object') return false;

    const candidate = current as {
      cause?: unknown;
      code?: unknown;
      message?: unknown;
    };
    if (
      typeof candidate.code === 'string' &&
      TRANSIENT_FETCH_ERROR_CODES.has(candidate.code)
    ) {
      return true;
    }
    if (
      current instanceof TypeError &&
      typeof candidate.message === 'string' &&
      candidate.message.toLowerCase().includes('fetch failed')
    ) {
      return true;
    }
    current = candidate.cause;
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTransientNetworkRetry(
  input: string,
  init?: RequestInit,
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetch(input, init);
    } catch (error) {
      const retryDelay = FETCH_RETRY_DELAYS_MS[attempt];
      if (retryDelay === undefined || !isTransientFetchNetworkError(error)) {
        throw error;
      }
      await sleep(retryDelay);
    }
  }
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
  loginUser(username: string): Promise<string>;
  getMe(token: string): Promise<{ id: number; username: string }>;
  ensureFriendship(
    senderToken: string,
    friendIdentifier?: string,
    recipientToken?: string,
  ): Promise<void>;
  sendFriendInvitation(
    token: string,
    identifier: string,
  ): Promise<E2eFriendInvitation>;
  listFriendInvitations(
    token: string,
  ): Promise<E2eFriendInvitationsResponse>;
  acceptFriendInvitation(
    token: string,
    senderId: number,
  ): Promise<E2eFriendInvitation>;
  declineFriendInvitation(
    token: string,
    senderId: number,
  ): Promise<{ ok: boolean }>;
  cancelFriendInvitation(
    token: string,
    recipientId: number,
  ): Promise<{ ok: boolean }>;
  removeFriend(token: string, friendId: number): Promise<{ ok: boolean }>;
  listFriends(token: string): Promise<E2eUser[]>;
  getReminderLimits(token: string): Promise<E2eReminderLimits>;
  listReminders(token: string): Promise<E2eReminder[]>;
  createReminder(
    token: string,
    input: CreateReminderInput,
  ): Promise<E2eReminder>;
  updateReminderStatus(
    token: string,
    reminderId: number,
    status: 'Created' | 'InProgress' | 'Completed',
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
    return fetchWithTransientNetworkRetry(
      joinUrl(resolvedBaseUrl, path),
      { ...init, headers },
    );
  }

  async function loginWithTokenEndpoint(
    username: string,
    password: string,
    errorPrefix: string,
  ): Promise<string> {
    const body = new URLSearchParams({ username, password }).toString();
    const headers = new Headers({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    const response = await fetchWithTransientNetworkRetry(
      joinUrl(resolvedBaseUrl, '/auth/token'),
      {
        method: 'POST',
        headers,
        body,
      },
    );
    const data = await requireJson(response, `${errorPrefix} failed`);
    if (!data || typeof data.access_token !== 'string') {
      throw new Error(
        `${errorPrefix} response did not contain access_token`,
      );
    }
    return data.access_token;
  }

  return {
    baseUrl: resolvedBaseUrl,
    createdReminderIds,

    async loginTestUser(): Promise<string> {
      if (process.env.E2E_DEV_AUTH === 'true') {
        return loginWithTokenEndpoint('testuser', 'e2e', 'Test-user login');
      }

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
      return loginWithTokenEndpoint('test_sender', 'dev', 'Sender login');
    },

    async loginUser(username: string): Promise<string> {
      return loginWithTokenEndpoint(username, 'e2e', `User (${username}) login`);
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
      recipientToken?: string,
    ): Promise<void> {
      const response = await apiFetch(
        '/friends/invitations',
        {
          method: 'POST',
          body: JSON.stringify({
            friend_email_or_username: friendIdentifier,
          }),
        },
        senderToken,
      );

      const acceptPendingInvite = async (): Promise<void> => {
        const effectiveRecipientToken =
          recipientToken ??
          (friendIdentifier === 'testuser'
            ? await this.loginTestUser()
            : undefined);
        if (!effectiveRecipientToken) return;
        const sender = await this.getMe(senderToken);
        await this.acceptFriendInvitation(effectiveRecipientToken, sender.id);
      };

      if (response.ok) {
        const data = (await readJson(response)) as
          | { status?: string }
          | undefined;
        if (data?.status === 'Pending') {
          await acceptPendingInvite();
        }
        return;
      }

      const body = await response.text();
      if (response.status === 400 && body.includes('Already friends')) {
        return;
      }

      if (response.status === 409) {
        await acceptPendingInvite();
        return;
      }

      throw new Error(
        `Ensuring friendship failed: ${response.status} ${response.statusText}${body ? ` - ${body.slice(0, 200)}` : ''}`,
      );
    },

    async sendFriendInvitation(
      token: string,
      identifier: string,
    ): Promise<E2eFriendInvitation> {
      const response = await apiFetch(
        '/friends/invitations',
        {
          method: 'POST',
          body: JSON.stringify({
            friend_email_or_username: identifier,
          }),
        },
        token,
      );
      const data = await requireJson(
        response,
        'Sending friend invitation failed',
      );
      return data as E2eFriendInvitation;
    },

    async listFriendInvitations(
      token: string,
    ): Promise<E2eFriendInvitationsResponse> {
      const response = await apiFetch(
        '/friends/invitations',
        { method: 'GET' },
        token,
      );
      const data = await requireJson(
        response,
        'Listing friend invitations failed',
      );
      if (
        !data ||
        !Array.isArray(data.incoming) ||
        !Array.isArray(data.outgoing)
      ) {
        throw new Error('Unexpected /friends/invitations response');
      }
      return data as E2eFriendInvitationsResponse;
    },

    async acceptFriendInvitation(
      token: string,
      senderId: number,
    ): Promise<E2eFriendInvitation> {
      const response = await apiFetch(
        `/friends/invitations/${encodeURIComponent(String(senderId))}/accept`,
        { method: 'POST' },
        token,
      );
      const data = await requireJson(
        response,
        `Accepting friend invitation from ${senderId} failed`,
      );
      return data as E2eFriendInvitation;
    },

    async declineFriendInvitation(
      token: string,
      senderId: number,
    ): Promise<{ ok: boolean }> {
      const response = await apiFetch(
        `/friends/invitations/${encodeURIComponent(String(senderId))}/decline`,
        { method: 'POST' },
        token,
      );
      const data = await requireJson(
        response,
        `Declining friend invitation from ${senderId} failed`,
      );
      return data as { ok: boolean };
    },

    async cancelFriendInvitation(
      token: string,
      recipientId: number,
    ): Promise<{ ok: boolean }> {
      const response = await apiFetch(
        `/friends/invitations/${encodeURIComponent(String(recipientId))}`,
        { method: 'DELETE' },
        token,
      );
      const data = await requireJson(
        response,
        `Canceling friend invitation to ${recipientId} failed`,
      );
      return data as { ok: boolean };
    },

    async removeFriend(
      token: string,
      friendId: number,
    ): Promise<{ ok: boolean }> {
      const response = await apiFetch(
        `/friends/${encodeURIComponent(String(friendId))}`,
        { method: 'DELETE' },
        token,
      );
      const data = await requireJson(
        response,
        `Removing friend ${friendId} failed`,
      );
      return data as { ok: boolean };
    },

    async listFriends(token: string): Promise<E2eUser[]> {
      const response = await apiFetch('/friends/', { method: 'GET' }, token);
      const data = await requireJson(response, 'Listing friends failed');
      if (!Array.isArray(data)) {
        throw new Error('Unexpected /friends/ response');
      }
      return data as E2eUser[];
    },

    async getReminderLimits(token: string): Promise<E2eReminderLimits> {
      const response = await apiFetch(
        '/reminders/limits',
        { method: 'GET' },
        token,
      );
      const data = await requireJson(
        response,
        'Fetching reminder limits failed',
      );
      if (
        !data ||
        typeof data.tier !== 'string' ||
        typeof data.active_reminders_used !== 'number' ||
        typeof data.active_reminders_limit !== 'number' ||
        typeof data.total_reminders_created !== 'number' ||
        typeof data.upgrade_available !== 'boolean'
      ) {
        throw new Error('Unexpected /reminders/limits response');
      }
      return data as E2eReminderLimits;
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
      status: 'Created' | 'InProgress' | 'Completed',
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
