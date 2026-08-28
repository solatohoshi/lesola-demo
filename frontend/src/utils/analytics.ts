export type AnalyticsEventName =
  | 'add_to_list'
  | 'bookmark_status_updated'
  | 'catalog_edit_submitted'
  | 'correction_submitted'
  | 'create_list'
  | 'join_group'
  | 'login'
  | 'rating_submitted'
  | 'review_started'
  | 'search'
  | 'select_content'
  | 'sign_up'
  | 'sign_up_started'
  | 'view_item'
  | 'where_to_find_click'
  | 'where_to_watch_click';

export type AnalyticsEventParameters = Record<string, string | number | boolean | undefined>;

type Gtag = (command: 'event', eventName: string, parameters?: Record<string, string | number | boolean>) => void;

declare global {
  interface Window {
    gtag?: Gtag;
  }
}

/**
 * Sends a product event only when Google Analytics is available. Callers must
 * not include email addresses, names, free-form search terms, review text, or
 * any other user-provided personal information in event parameters.
 */
export function trackAnalyticsEvent(eventName: AnalyticsEventName, parameters: AnalyticsEventParameters = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;

  const definedParameters = Object.fromEntries(
    Object.entries(parameters).filter((entry): entry is [string, string | number | boolean] => entry[1] !== undefined),
  );

  window.gtag('event', eventName, definedParameters);
}
