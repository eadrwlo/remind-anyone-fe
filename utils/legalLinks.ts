export type WebPagePath = '/privacy' | '/delete-account' | '/about';

const WEB_APP_ORIGIN = 'https://remindanyone.web.app';

/** Build a localized external web page URL matching the active app language. */
export function getWebPageUrl(
  path: WebPagePath,
  language?: string,
): `${typeof WEB_APP_ORIGIN}${WebPagePath}?lang=${'pl' | 'en'}` {
  const lang = language?.startsWith('pl') ? 'pl' : 'en';
  return `${WEB_APP_ORIGIN}${path}?lang=${lang}`;
}
