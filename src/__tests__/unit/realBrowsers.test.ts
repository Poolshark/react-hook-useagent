import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useUserAgent } from "../../useUserAgent";
import { detectBrowser, detectDevice, detectRenderingEngine } from "../../detectors/userAgentString";
import type { NavigatorUAData } from "../../types";

/**
 * Real-world User-Agent strings for browsers without Client Hints support
 * (Firefox, Safari and all iOS browsers), checked end to end.
 */
const REAL_BROWSERS = [
  {
    label: "Firefox on macOS",
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0",
    browser: { name: "Firefox", version: "133.0" },
    device: { platform: "Mac OS", device: "Desktop PC", isMobile: false },
    engine: { name: "Gecko", version: "133.0" },
  },
  {
    label: "Firefox on Windows",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
    browser: { name: "Firefox", version: "133.0" },
    device: { platform: "Windows", device: "Desktop PC", isMobile: false },
    engine: { name: "Gecko", version: "133.0" },
  },
  {
    label: "Firefox on Linux",
    ua: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    browser: { name: "Firefox", version: "133.0" },
    device: { platform: "Linux", device: "Desktop PC", isMobile: false },
    engine: { name: "Gecko", version: "133.0" },
  },
  {
    label: "Firefox on Android phone",
    ua: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
    browser: { name: "Firefox", version: "133.0" },
    device: { platform: "Android", device: "Android", isMobile: true },
    engine: { name: "Gecko", version: "133.0" },
  },
  {
    label: "Firefox on iOS",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
    browser: { name: "Firefox", version: "133.0" },
    device: { platform: "iOS", device: "iPhone", isMobile: true },
    engine: { name: "WebKit", version: "605.1.15" },
  },
  {
    label: "Safari on macOS",
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    browser: { name: "Safari", version: "18.1" },
    device: { platform: "Mac OS", device: "Desktop PC", isMobile: false },
    engine: { name: "WebKit", version: "605.1.15" },
  },
  {
    label: "Safari on iPhone",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    browser: { name: "Safari", version: "18.1" },
    device: { platform: "iOS", device: "iPhone", isMobile: true },
    engine: { name: "WebKit", version: "605.1.15" },
  },
  {
    label: "Safari on iPadOS (desktop-class UA)",
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    maxTouchPoints: 5,
    browser: { name: "Safari", version: "18.1" },
    device: { platform: "iOS", device: "iPad", isMobile: false },
    engine: { name: "WebKit", version: "605.1.15" },
  },
  {
    label: "Chrome on iOS",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    browser: { name: "Chrome", version: "131.0.6778.73" },
    device: { platform: "iOS", device: "iPhone", isMobile: true },
    engine: { name: "WebKit", version: "605.1.15" },
  },
  {
    label: "Edge on iOS",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/131.0.2903.68 Mobile/15E148 Safari/605.1.15",
    browser: { name: "Edge", version: "131.0.2903.68" },
    device: { platform: "iOS", device: "iPhone", isMobile: true },
    engine: { name: "WebKit", version: "605.1.15" },
  },
] as const;

function mockNavigator(ua: string, maxTouchPoints = 0, userAgentData?: NavigatorUAData) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(ua);
  // jsdom does not implement maxTouchPoints
  Object.defineProperty(window.navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
  if (userAgentData) {
    Object.defineProperty(window.navigator, "userAgentData", {
      value: userAgentData,
      configurable: true,
    });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  delete (window.navigator as any).userAgentData;
  delete (window.navigator as any).maxTouchPoints;
});

describe("Real-world browsers (User-Agent string fallback)", () => {
  for (const c of REAL_BROWSERS) {
    it(`detects ${c.label}`, () => {
      const nav = {
        userAgent: c.ua,
        maxTouchPoints: "maxTouchPoints" in c ? c.maxTouchPoints : 0,
      } as Navigator;
      const browser = detectBrowser(nav);

      expect(browser).toEqual(c.browser);
      expect(detectDevice(nav)).toEqual(c.device);
      expect(detectRenderingEngine(browser?.name, nav)).toEqual(c.engine);
    });
  }
});

describe("useUserAgent hook", () => {
  it("falls back to UA string parsing in Firefox", async () => {
    mockNavigator(REAL_BROWSERS[0].ua);
    const { result } = renderHook(() => useUserAgent());

    await waitFor(() => expect(result.current.detectionMethod).toBe("user-agent-string"));
    expect(result.current.browser).toEqual({ name: "Firefox", version: "133.0" });
    expect(result.current.renderingEngine?.name).toBe("Gecko");
    expect(result.current.deviceType).toBe("desktop");
  });

  it("detects an iPad running Safari as a tablet", async () => {
    const ipad = REAL_BROWSERS.find((c) => c.label.startsWith("Safari on iPadOS"))!;
    mockNavigator(ipad.ua, 5);
    const { result } = renderHook(() => useUserAgent());

    await waitFor(() => expect(result.current.browser?.name).toBe("Safari"));
    expect(result.current.device?.device).toBe("iPad");
    expect(result.current.deviceType).toBe("tablet");
    expect(result.current.renderingEngine?.name).toBe("WebKit");
  });

  it("uses Client Hints in Chromium browsers and reports Blink", async () => {
    mockNavigator("Mozilla/5.0", 0, {
      brands: [
        { brand: "Google Chrome", version: "131" },
        { brand: "Chromium", version: "131" },
        { brand: "Not_A Brand", version: "24" },
      ],
      mobile: false,
      platform: "macOS",
      getHighEntropyValues: vi.fn(),
    });
    const { result } = renderHook(() => useUserAgent());

    await waitFor(() => expect(result.current.detectionMethod).toBe("client-hints"));
    expect(result.current.browser).toEqual({ name: "Chrome", version: "131" });
    expect(result.current.renderingEngine).toEqual({ name: "Blink", version: "131" });
    expect(result.current.device?.platform).toBe("Mac OS");
  });

  it("merges high-entropy values when requested", async () => {
    mockNavigator("Mozilla/5.0", 0, {
      brands: [{ brand: "Microsoft Edge", version: "131" }, { brand: "Chromium", version: "131" }],
      mobile: false,
      platform: "Windows",
      getHighEntropyValues: vi.fn().mockResolvedValue({
        brands: [],
        mobile: false,
        platform: "Windows",
        architecture: "x86",
        platformVersion: "15.0.0",
        uaFullVersion: "131.0.2903.86",
      }),
    });
    const { result } = renderHook(() => useUserAgent({ highEntropy: true }));

    await waitFor(() => expect(result.current.device?.architecture).toBe("x86"));
    expect(result.current.browser).toEqual({ name: "Edge", version: "131", fullVersion: "131.0.2903.86" });
    expect(result.current.device?.platformVersion).toBe("15.0.0");
  });

  it("does not update state after unmount", async () => {
    let resolve!: (v: any) => void;
    mockNavigator("Mozilla/5.0", 0, {
      brands: [{ brand: "Google Chrome", version: "131" }],
      mobile: false,
      platform: "Windows",
      getHighEntropyValues: () => new Promise((r) => (resolve = r)),
    });
    const errorSpy = vi.spyOn(console, "error");
    const { result, unmount } = renderHook(() => useUserAgent({ highEntropy: true }));

    unmount();
    resolve({ brands: [], mobile: false, platform: "Windows" });
    await new Promise((r) => setTimeout(r, 0));

    expect(result.current.browser).toBeUndefined();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
