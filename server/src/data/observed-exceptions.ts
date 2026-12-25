/**
 * Hosts that refuse automated citation checks. Their source-published URLs
 * stay in the dataset as device-specific citations; the observed ledger records
 * the 403 state and retries later, while the accuracy audit treats them as
 * tracked exceptions instead of unresolved warnings.
 */
export const OBSERVED_BLOCKED_HOSTS: Record<string, string> = {
  "forum.xda-developers.com":
    "XDA returns HTTP 403 to automated checks; the URL is a source-published device-specific thread.",
  "xdaforums.com":
    "XDA returns HTTP 403 to automated checks; the URL is a source-published device-specific thread.",
};

export function isObservedBlockedHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host in OBSERVED_BLOCKED_HOSTS ||
      Object.keys(OBSERVED_BLOCKED_HOSTS).some((blocked) =>
        host.endsWith(`.${blocked}`),
      )
    );
  } catch {
    return false;
  }
}
