import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { detectInAppBrowser } from "../../detectors/inApp";
import { detectBrowser, detectRenderingEngine } from "../../detectors/userAgentString";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID_WV =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36";

const IN_APP = [
  ["Instagram on iOS", `${IOS} Mobile/15E148 Instagram 357.0.0.21.83 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 652330347)`, "Instagram"],
  ["Instagram on Android", `${ANDROID_WV} Instagram 357.0.0.25.101 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; en_US; 652330360)`, "Instagram"],
  ["Facebook on iOS", `${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.38.109;FBBV/668380145;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBLC/en_US;FBOP/5]`, "Facebook"],
  ["Facebook on Android", `${ANDROID_WV} [FB_IAB/FB4A;FBAV/490.0.0.51.109;]`, "Facebook"],
  ["Messenger on iOS", `${IOS} Mobile/15E148 LightSpeed [FBAN/MessengerLiteForiOS;FBAV/490.0.0.27.107;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1]`, "Facebook"],
  ["TikTok on iOS", `${IOS} Mobile/15E148 musical_ly_37.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US BytedanceWebview/d8a21c6`, "TikTok"],
  ["TikTok on Android", `${ANDROID_WV} trill_370504 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/37.5.4 BytedanceWebview/d8a21c6`, "TikTok"],
  ["Snapchat on iOS", `${IOS} Mobile/15E148 Snapchat/13.17.0.40 (like Safari/8620.1.16.10.10, panda)`, "Snapchat"],
  ["LinkedIn on iOS", `${IOS} Mobile/15E148 [LinkedInApp]/9.30.5021`, "LinkedIn"],
  ["Pinterest on iOS", `${IOS} Mobile/15E148 [Pinterest/iOS]`, "Pinterest"],
  ["X on Android", `${ANDROID_WV} TwitterAndroid`, "X"],
  ["WeChat on iOS", `${IOS} Mobile/15E148 MicroMessenger/8.0.54(0x18003637) NetType/WIFI Language/en`, "WeChat"],
  ["LINE on iOS", `${IOS} Mobile/15E148 Safari Line/14.19.0`, "LINE"],
  ["Google app on iOS", `${IOS} GSA/343.0.695551749 Mobile/15E148 Safari/604.1`, "Google"],
  ["unknown Android app (System WebView)", ANDROID_WV, "WebView"],
  ["unknown iOS app (WKWebView)", `${IOS} Mobile/15E148`, "WebView"],
] as const;

const REGULAR_BROWSERS = [
  ["Safari on iPhone", `${IOS} Version/18.1 Mobile/15E148 Safari/604.1`],
  ["Safari on macOS", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"],
  ["Chrome on iOS", `${IOS} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`],
  ["Firefox on iOS", `${IOS} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`],
  ["Chrome on Android", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"],
  ["Samsung Internet", "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36"],
  ["Chrome on Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"],
  ["Firefox on macOS", "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0"],
] as const;

const nav = (userAgent: string, extra: object = {}) => ({ userAgent, ...extra }) as Navigator;

describe("In-app browser detection", () => {
  for (const [label, ua, expected] of IN_APP) {
    it(`detects ${label} as ${expected}`, () => {
      expect(detectInAppBrowser(nav(ua))).toBe(expected);
    });
  }

  for (const [label, ua] of REGULAR_BROWSERS) {
    it(`does not flag ${label}`, () => {
      expect(detectInAppBrowser(nav(ua))).toBeUndefined();
    });
  }

  it("does not flag an iOS home-screen web app", () => {
    expect(detectInAppBrowser(nav(`${IOS} Mobile/15E148`, { standalone: true }))).toBeUndefined();
  });

  it("handles empty User-Agent strings", () => {
    expect(detectInAppBrowser(nav(""))).toBeUndefined();
  });

  it("reports WebKit for unknown browsers on Apple devices", () => {
    const instagram = nav(IN_APP[0][1]);
    expect(detectBrowser(instagram)).toBeUndefined();
    expect(detectRenderingEngine(undefined, instagram)).toEqual({ name: "WebKit", version: "605.1.15" });
  });
});

describe("useUserAgent hook - in-app browsers", () => {
  let useUserAgent: typeof import("../../useUserAgent").useUserAgent;
  beforeEach(async () => {
    vi.resetModules();
    ({ useUserAgent } = await import("../../useUserAgent"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window.navigator as any).userAgentData;
  });

  it("reports Instagram on iOS (User-Agent string path)", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IN_APP[0][1]);
    const { result } = renderHook(() => useUserAgent());

    expect(result.current.inAppBrowser).toBe("Instagram");
    expect(result.current.renderingEngine?.name).toBe("WebKit");
    expect(result.current.device?.device).toBe("iPhone");
  });

  it("reports Facebook on Android (Client Hints path), also with high entropy", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IN_APP[3][1]);
    Object.defineProperty(window.navigator, "userAgentData", {
      configurable: true,
      value: {
        brands: [{ brand: "Android WebView", version: "131" }, { brand: "Chromium", version: "131" }],
        mobile: true,
        platform: "Android",
        getHighEntropyValues: vi.fn().mockResolvedValue({
          brands: [],
          mobile: true,
          platform: "Android",
          model: "Pixel 8",
        }),
      },
    });
    const { result } = renderHook(() => useUserAgent({ highEntropy: true }));

    expect(result.current.detectionMethod).toBe("client-hints");
    expect(result.current.inAppBrowser).toBe("Facebook");

    await waitFor(() => expect(result.current.device?.model).toBe("Pixel 8"));
    expect(result.current.inAppBrowser).toBe("Facebook");
  });

  it("leaves inAppBrowser undefined in a regular browser", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(REGULAR_BROWSERS[0][1]);
    const { result } = renderHook(() => useUserAgent());

    expect(result.current.browser?.name).toBe("Safari");
    expect(result.current.inAppBrowser).toBeUndefined();
  });
});
