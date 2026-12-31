/**
 * Advertising and visitor-counting companies, by the addresses they are known to use. The list is
 * short on purpose. An address that is not on it is never called a tracker, so our count is a
 * minimum. Last read through on 31 December 2026.
 */
const COMPANIES: Record<string, string[]> = {
  Google: [
    "google-analytics.com",
    "googletagmanager.com",
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "adtrafficquality.google",
  ],
  Meta: ["facebook.net", "facebook.com"],
  Microsoft: ["clarity.ms", "bat.bing.com", "bat.bing.net"],
  TikTok: ["analytics.tiktok.com"],
  LinkedIn: ["snap.licdn.com", "px.ads.linkedin.com"],
  X: ["static.ads-twitter.com", "analytics.twitter.com", "ads-api.twitter.com"],
  Pinterest: ["ct.pinterest.com"],
  Reddit: ["redditstatic.com", "alb.reddit.com"],
  Snapchat: ["sc-static.net", "tr.snapchat.com"],
  Amazon: ["amazon-adsystem.com"],
  Yandex: ["mc.yandex.ru", "mc.yandex.com", "an.yandex.ru"],
  Criteo: ["criteo.com", "criteo.net"],
  Taboola: ["taboola.com"],
  Outbrain: ["outbrain.com"],
  Hotjar: ["hotjar.com", "hotjar.io"],
  Mixpanel: ["mixpanel.com", "mxpnl.com"],
  Amplitude: ["amplitude.com"],
  Segment: ["segment.com", "segment.io"],
  PostHog: ["posthog.com"],
  Matomo: ["matomo.cloud"],
  Plausible: ["plausible.io"],
  Cloudflare: ["cloudflareinsights.com"],
  Adobe: ["demdex.net", "omtrdc.net"],
  Quantcast: ["quantserve.com", "quantcount.com"],
  Comscore: ["scorecardresearch.com"],
  Xandr: ["adnxs.com"],
  Magnite: ["rubiconproject.com"],
  PubMatic: ["pubmatic.com"],
  OpenX: ["openx.net"],
  "Index Exchange": ["casalemedia.com", "indexww.com"],
  "The Trade Desk": ["adsrvr.org"],
  Ezoic: ["ezoic.net", "ezojs.com", "ezoic.com"],
  Mediavine: ["mediavine.com"],
  "Media.net": ["media.net"],
  AdRoll: ["adroll.com"],
  HubSpot: ["hs-analytics.net", "hs-scripts.com", "hsadspixel.net"],
  FullStory: ["fullstory.com"],
  "Lucky Orange": ["luckyorange.com"],
  Mouseflow: ["mouseflow.com"],
  "Crazy Egg": ["crazyegg.com"],
  StatCounter: ["statcounter.com"],
};

const isPartOf = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** Names the companies behind the addresses a page called. The tool's own address never counts. */
export function trackersIn(hosts: readonly string[], home: string): string[] {
  const own = new URL(home).hostname.replace(/^www\./, "");
  const others = hosts.filter((host) => !isPartOf(host, own) && !isPartOf(own, host));
  return Object.entries(COMPANIES)
    .filter(([, domains]) =>
      domains.some((domain) => others.some((host) => isPartOf(host.toLowerCase(), domain))),
    )
    .map(([name]) => name)
    .toSorted((a, b) => a.localeCompare(b));
}
