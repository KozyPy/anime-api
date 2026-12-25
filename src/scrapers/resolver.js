/**
 * Stream resolver — fixes the "clicking a stream bounces through redirects"
 * problem (GitHub issue follow-up).
 *
 * Embed URLs from the source site often redirect (e.g. filesforever →
 * pro.theneozen.com, abyssplayer → abyss.to at top level, p2pplay ad
 * layers). This module follows the redirect chain server-side and extracts
 * the *directly playable* media URL when possible:
 *
 *  1. Generic: scan the final HTML/JS for .m3u8 / .mp4 sources.
 *  2. Provider-specific resolvers for the known embed families:
 *     - *.p2pplay.pro      → /api/public/resolve?file1=<id>&host=<host>
 *     - abyssplayer.com    → decode the base64 `datas` config blob
 *     - theneozen family   → POST /embedhelper2.php (sid) → sources
 *  3. Fallback: return the final post-redirect URL (clients can play it in
 *     a WebView) with `direct: false`.
 */
const axios = require("axios");
const headers = require("../configs/headers");

const http = axios.create({
  headers,
  timeout: 15000,
  maxRedirects: 10,
  validateStatus: () => true,
});

const DIRECT_MEDIA_RE =
  /(?:https?:)?\/\/[^"'\s<>\\]+\.(?:m3u8|mp4|webm)(?:\?[^"'\s<>\\]*)?/gi;

function absolutize(u) {
  if (!u) return null;
  if (u.startsWith("//")) return "https:" + u;
  return u;
}

/** Scan HTML/JS for direct media URLs. */
function findDirectMedia(html) {
  const matches = String(html || "").match(DIRECT_MEDIA_RE);
  if (!matches) return null;
  // Prefer HLS (m3u8) — best for adaptive streaming in ExoPlayer.
  const m3u8 = matches.find((m) => m.includes(".m3u8"));
  return absolutize(m3u8 || matches[0]);
}

/** p2pplay family: resolve via their public API. */
async function resolveP2Pplay(url) {
  try {
    const u = new URL(url);
    const fileId = (u.hash || "").replace(/^#/, "").trim() ||
      u.pathname.split("/").filter(Boolean).pop() || "";
    if (!fileId) return null;
    const res = await http.get(
      `${u.origin}/api/public/resolve`,
      { params: { file1: fileId, host: u.hostname } }
    );
    const data = res.data;
    if (data && data.ok && data.url) {
      return { mediaUrl: absolutize(data.url), provider: "p2pplay" };
    }
  } catch {
    /* fall through */
  }
  return null;
}

/** abyssplayer: decode the embedded base64 `datas` config blob. */
function decodeAbyssDatas(html) {
  const m = String(html).match(/datas\s*=\s*"([^"]+)"/);
  if (!m) return null;
  try {
    const raw = m[1]
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    const padded = raw + "=".repeat((-raw.length) % 4);
    const decoded = Buffer.from(padded, "base64").toString("utf8");
    // The blob is JSON like {"slug":...,"media":"<possibly obfuscated>"}
    const jsonMatch = decoded.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[0]);
  } catch {
    return null;
  }
}

/** theneozen family (filesforever etc.): ask their embed helper API. */
async function resolveTheneozen(finalUrl) {
  try {
    const u = new URL(finalUrl);
    // sid appears in paths like /svid/<sid> or query params
    const sid =
      (u.pathname.match(/\/svid\/([A-Za-z0-9_-]+)/) || [])[1] ||
      u.searchParams.get("sid") || "";
    if (!sid) return null;
    const res = await http.post(
      `${u.origin}/embedhelper2.php`,
      new URLSearchParams({ sid, UserFavSite: "", currentDomain: "" }).toString(),
      { headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded", Referer: finalUrl } }
    );
    const sources = res.data && res.data.sources;
    if (!sources) return null;
    // Return the friendly names + site URLs; the client can pick one.
    const list = Object.values(sources).map((s) => ({
      name: s.friendlyName || null,
      siteUrl: s.siteUrl || null,
    }));
    return { provider: "theneozen", sources: list };
  } catch {
    return null;
  }
}

/**
 * Resolve any stream/embed URL to the best playable URL.
 * @param {string} url  original embed URL
 * @returns {Promise<{originalUrl, finalUrl, direct, mediaUrl, mediaType, provider}>}
 */
async function resolveStream(url) {
  if (!url || !/^https?:\/\//i.test(url)) {
    const err = new Error("A valid http(s) url query param is required");
    err.status = 400;
    throw err;
  }

  const result = {
    originalUrl: url,
    finalUrl: url,
    direct: false,
    mediaUrl: null,
    mediaType: null,
    provider: null,
  };

  // 1. Follow redirects and grab the final page.
  let html = "";
  try {
    const res = await http.get(url);
    result.finalUrl =
      (res.request && res.request.res && res.request.res.responseUrl) || url;
    html = typeof res.data === "string" ? res.data : String(res.data ?? "");
  } catch (err) {
    result.provider = "unreachable";
    return result;
  }

  // 2. Generic direct-media scan of the final page.
  const mediaUrl = findDirectMedia(html);
  if (mediaUrl) {
    return {
      ...result,
      direct: true,
      mediaUrl,
      mediaType: mediaUrl.includes(".m3u8") ? "hls" : "direct",
      provider: result.provider || "generic",
    };
  }

  // 3. Provider-specific resolvers.
  const host = (() => {
    try {
      return new URL(result.finalUrl).hostname;
    } catch {
      return "";
    }
  })();

  if (host.includes("p2pplay")) {
    const r = await resolveP2Pplay(url);
    if (r) {
      return {
        ...result,
        direct: true,
        mediaUrl: r.mediaUrl,
        mediaType: r.mediaUrl.includes(".m3u8") ? "hls" : "direct",
        provider: r.provider,
      };
    }
  }

  if (host.includes("abyssplayer") || host.includes("abyss.to")) {
    const cfg = decodeAbyssDatas(html);
    if (cfg && typeof cfg.media === "string" && /^https?:\/\//i.test(cfg.media)) {
      return {
        ...result,
        direct: true,
        mediaUrl: cfg.media,
        mediaType: cfg.media.includes(".m3u8") ? "hls" : "direct",
        provider: "abyssplayer",
      };
    }
    // media blob is encrypted; the page itself is still playable in a WebView.
    result.provider = "abyssplayer";
    return result;
  }

  if (host.includes("theneozen") || host.includes("filesforever")) {
    const r = await resolveTheneozen(result.finalUrl);
    if (r) {
      result.provider = r.provider;
      result.sources = r.sources; // helpful metadata for the client
    }
    return result;
  }

  // 4. Fallback: final URL is playable (WebView / ExoPlayer may handle it).
  result.provider = result.provider || "redirect-followed";
  return result;
}

module.exports = { resolveStream, findDirectMedia, decodeAbyssDatas };
