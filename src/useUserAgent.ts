import { useEffect, useState, useSyncExternalStore } from "react";
import type { Agent, UseUserAgentOptions, NavigatorUAData } from "./types";
import { isSSR } from "./utils/ssr";
import { detectFromClientHints, DEFAULT_HIGH_ENTROPY_HINTS } from "./detectors/clientHints";
import { detectBrowser, detectDevice, detectRenderingEngine } from "./detectors/userAgentString";
import { getDeviceTypeClassification } from "./detectors/device";
import { detectInAppBrowser } from "./detectors/inApp";

/** Returned on the server and during hydration */
const SSR_AGENT: Agent = {
  device: undefined,
  browser: undefined,
  renderingEngine: undefined,
  detectionMethod: "ssr",
};

// The user agent never changes during a page's lifetime, so detection runs
// once per page and every component shares the same (stable) result.
let cachedAgent: Agent | undefined;
const highEntropyCache = new Map<string, Promise<Agent>>();

function getUserAgentData(): NavigatorUAData | undefined {
  return (window.navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData;
}

function detectAgent(): Agent {
  const navigator = window.navigator;
  const userAgentData = getUserAgentData();
  // Client Hints don't reveal in-app browsers, so always check the UA string
  const inAppBrowser = detectInAppBrowser(navigator);

  // Client Hints (Chromium browsers in secure contexts) - synchronous without high entropy
  if (userAgentData) {
    return { ...(detectFromClientHints(userAgentData) as Agent), inAppBrowser };
  }

  // Fallback to User-Agent string parsing (Firefox, Safari, iOS, insecure contexts)
  const browser = detectBrowser(navigator);
  const device = detectDevice(navigator);

  return {
    browser,
    device,
    renderingEngine: detectRenderingEngine(browser?.name, navigator),
    detectionMethod: "user-agent-string",
    deviceType: device ? getDeviceTypeClassification(device.isMobile, device.device) : undefined,
    inAppBrowser,
  };
}

function getAgent(): Agent {
  if (isSSR()) return SSR_AGENT;
  return (cachedAgent ??= detectAgent());
}

function getServerAgent(): Agent {
  return SSR_AGENT;
}

// Nothing to subscribe to: the user agent is static
function subscribe() {
  return () => {};
}

function getHighEntropyAgent(userAgentData: NavigatorUAData, hintsKey: string): Promise<Agent> {
  let promise = highEntropyCache.get(hintsKey);
  if (!promise) {
    const hints = hintsKey.split(",") as NonNullable<UseUserAgentOptions["hints"]>;
    promise = Promise.resolve(detectFromClientHints(userAgentData, { highEntropy: true, hints })).then(
      (agent) => ({ ...agent, inAppBrowser: getAgent().inAppBrowser })
    );
    highEntropyCache.set(hintsKey, promise);
  }
  return promise;
}

/**
 * -----------------------------------------------------------
 *  Use User Agent
 * -----------------------------------------------------------
 * Detects the user agent and returns an object with the current
 * `device`, the `browser` and the `renderingEngine` the user is
 * using.
 *
 * This hook uses the modern User-Agent Client Hints API when available,
 * falling back to traditional User-Agent string parsing for other browsers.
 * Detection runs once per page and the result is shared by all components.
 * On the client the result is available on the very first render; during
 * SSR and hydration `detectionMethod` is `"ssr"` and all values are undefined.
 *
 * *Type*: React Hook
 *
 * @param options - Optional configuration for detection behavior
 * @param options.highEntropy - Request detailed device information (Client Hints only)
 * @param options.hints - Specific high entropy hints to request
 * @returns The user agent object
 *
 * @example
 * ```typescript
 * // Basic usage
 * const agent = useUserAgent();
 *
 * // With high entropy values
 * const agent = useUserAgent({ highEntropy: true });
 *
 * // With specific hints
 * const agent = useUserAgent({
 *   highEntropy: true,
 *   hints: ['architecture', 'model']
 * });
 * ```
 * -----------------------------------------------------------
 */
export const useUserAgent = (options?: UseUserAgentOptions): Agent => {
  const agent = useSyncExternalStore(subscribe, getAgent, getServerAgent);

  // Stable string key so a new `hints` array on every render doesn't refetch
  const hintsKey = options?.highEntropy
    ? (options.hints ?? DEFAULT_HIGH_ENTROPY_HINTS).join(",")
    : "";
  const [highEntropy, setHighEntropy] = useState<{ key: string; agent: Agent }>();

  useEffect(() => {
    const userAgentData = getUserAgentData();
    if (!hintsKey || !userAgentData) return;

    // Ignore results that resolve after unmount or after the hints changed
    let cancelled = false;
    getHighEntropyAgent(userAgentData, hintsKey).then((result) => {
      if (!cancelled) setHighEntropy({ key: hintsKey, agent: result });
    });

    return () => {
      cancelled = true;
    };
  }, [hintsKey]);

  return highEntropy?.key === hintsKey ? highEntropy.agent : agent;
};
