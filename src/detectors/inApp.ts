import type { InAppBrowser } from "../types";
import { IN_APP_PATTERNS } from "../constants/patterns";

/**
 * Detects whether the page runs inside an app's embedded browser (WebView)
 *
 * In-app browsers (Instagram, Facebook, TikTok, ...) often break features such as
 * Google sign-in (`disallowed_useragent`), payments, downloads and pop-ups, so
 * sites commonly ask users to open the page in their real browser instead.
 *
 * Detection is based on the tokens apps append to the User-Agent string, plus
 * the generic markers of Android System WebView (`; wv)`) and Apple's WKWebView
 * (WebKit on an Apple device without the `Safari/` token). iOS home-screen web
 * apps look like a WKWebView too, but are excluded via `navigator.standalone`.
 *
 * Apps that open links in SFSafariViewController or Chrome Custom Tabs send the
 * regular Safari/Chrome User-Agent and are not detected - they are real browsers.
 *
 * @param navigator - The Navigator object containing the userAgent string
 * @returns The app name, "WebView" for an unidentified embedded browser, or
 *          undefined in a regular browser
 *
 * @example
 * ```typescript
 * if (detectInAppBrowser(window.navigator)) {
 *   // Suggest opening the page in Safari / Chrome
 * }
 * ```
 */
export function detectInAppBrowser(navigator: Navigator): InAppBrowser | undefined {
  const userAgent = navigator.userAgent;
  if (!userAgent || typeof userAgent !== "string") {
    return undefined;
  }

  for (const { name, pattern } of IN_APP_PATTERNS) {
    if (pattern.test(userAgent)) {
      return name;
    }
  }

  // Android System WebView marks itself with "; wv)"
  if (/; wv\)/.test(userAgent)) {
    return "WebView";
  }

  // Apple WKWebView: WebKit on an Apple device without the "Safari/" token
  const isStandaloneWebApp = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (
    /iPhone|iPad|iPod|Macintosh/.test(userAgent) &&
    /AppleWebKit\//.test(userAgent) &&
    !/Safari\//.test(userAgent) &&
    !isStandaloneWebApp
  ) {
    return "WebView";
  }

  return undefined;
}
