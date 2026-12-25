/**
 * Unit tests for the stream resolver's pure helpers (no network).
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");

const { findDirectMedia, decodeAbyssDatas } = require("../src/scrapers/resolver");

test("findDirectMedia extracts m3u8/mp4 URLs from HTML/JS", () => {
  const html = `
    <script>
      var sources = [
        "https://cdn1.example.com/hls/episode01.m3u8",
        "//cdn2.example.com/video/episode01.mp4?token=abc123"
      ];
    </script>`;
  const found = findDirectMedia(html);
  // HLS preferred for adaptive streaming
  assert.equal(found, "https://cdn1.example.com/hls/episode01.m3u8");
});

test("findDirectMedia upgrades protocol-relative URLs", () => {
  const found = findDirectMedia('<source src="//cdn.example.com/a.mp4">');
  assert.equal(found, "https://cdn.example.com/a.mp4");
});

test("findDirectMedia returns null when there is no media", () => {
  assert.equal(findDirectMedia("<html><body>ads and scripts</body></html>"), null);
});

test("decodeAbyssDatas decodes the base64 config blob", () => {
  // {"slug":"test","media":"https://cdn.example.com/x.m3u8"} in base64
  const payload = Buffer.from(
    '{"slug":"test","md5_id":1,"user_id":2,"media":"https://cdn.example.com/x.m3u8"}'
  ).toString("base64");
  const html = `<script>const datas = "${payload}";</script>`;
  const cfg = decodeAbyssDatas(html);
  assert.ok(cfg);
  assert.equal(cfg.slug, "test");
  assert.equal(cfg.media, "https://cdn.example.com/x.m3u8");
});

test("decodeAbyssDatas handles \\uXXXX escapes inside the blob", () => {
  const json = '{"slug":"abc","media":"https://cdn.example.com/y.mp4"}';
  // Encode with a \\u0041-style escape mixed in (simulating the real page)
  const encoded = Buffer.from(json.replace("abc", "a\\u0041bc")).toString("base64");
  const cfg = decodeAbyssDatas(`<script>const datas = "${encoded}";</script>`);
  assert.ok(cfg);
  assert.equal(cfg.slug, "aAbc".replace("A", "A")); // \u0041 === 'A'
});

test("decodeAbyssDatas returns null on garbage", () => {
  assert.equal(decodeAbyssDatas("<script>const datas = '%%%not base64%%%';</script>"), null);
  assert.equal(decodeAbyssDatas("<html>no datas here</html>"), null);
});
