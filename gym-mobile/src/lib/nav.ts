import { router } from 'expo-router';

/**
 * Go back, or navigate to `fallback` when there's nothing to go back to.
 *
 * On web a sub-page is reachable directly — a refresh, a bookmark, a pasted
 * URL — and in those cases the navigation stack is empty, so plain
 * `router.back()` throws "GO_BACK was not handled by any navigator" and the
 * button does nothing.
 */
export function goBack(fallback: string) {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback as never);
}
