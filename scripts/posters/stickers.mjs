/*
  STICKERS with the QR, first looks (2026-12-16), for Quincy House.

  Drawn at 100 px an inch and shot at 3x = 300 dpi, like the posters. The
  words are the posters' (NO-SLOP 25), cut to fit: the owner's question and
  "Waitlist open.". The QR is the posters' code, it opens the waitlist.

  Run: node scripts/posters/stickers.mjs
  Out: mockups/posters/stickers/<look>.png (300 dpi) and stickers/previews.html
*/
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\//, ""), "../..");
const OUT = path.join(ROOT, "mockups/posters/stickers");
mkdirSync(OUT, { recursive: true });

const S = 3;
const URL_QR = "https://getunisport.com/waitlist";
const INK = "#141618", BLUE = "#1f32c1", NAVY = "#2f3b52";
const HEAD = "Looking to find somebody to train", HEAD_EM = "with?";
const CALL = "Waitlist", CALL_EM = "open.";

const MARK_PATHS = `
  <path d="M28 34 V56 Q28 82 50 82 H51" fill="none" stroke="${NAVY}" stroke-width="14" stroke-linecap="butt"/>
  <path d="M72 34 V56 Q72 82 50 82" fill="none" stroke="${BLUE}" stroke-width="14" stroke-linecap="butt"/>
  <circle cx="28" cy="34" r="7" fill="${NAVY}"/><circle cx="72" cy="34" r="7" fill="${BLUE}"/>
  <circle cx="28" cy="16" r="8.5" fill="${NAVY}"/><circle cx="72" cy="16" r="8.5" fill="${BLUE}"/>`;
const mark = (h, style = "") =>
  `<svg viewBox="19.5 7.5 61 81.5" height="${h}" style="display:block;${style}">${MARK_PATHS}</svg>`;

const BARBELL_I = (() => {
  const BOX_H = 170, CAP_TOP = 15, BASE = 155, CAP_H = 140, STEM = 11.9, STUB = 9;
  const PLATE_W = STEM * 3.2, PLATE_H = STEM * 1.45, BOX_W = PLATE_W * 1.18, CX = BOX_W / 2;
  const CAP_EM = 0.72, SLANT = 13.1;
  const HEIGHT_EM = (CAP_EM * BOX_H) / CAP_H, WIDTH_EM = (HEIGHT_EM * BOX_W) / BOX_H;
  const SHIFT_EM = ((BOX_H - BASE) / CAP_H) * CAP_EM;
  const plate = (y) => `<rect x="${(CX - PLATE_W / 2).toFixed(2)}" y="${y}" width="${PLATE_W.toFixed(2)}"
    height="${PLATE_H.toFixed(2)}" rx="${(PLATE_H * 0.22).toFixed(2)}" fill="${BLUE}"/>`;
  return `<svg viewBox="0 0 ${BOX_W.toFixed(2)} ${BOX_H}" width="${WIDTH_EM.toFixed(4)}em" height="${HEIGHT_EM.toFixed(4)}em"
    style="display:inline-block;vertical-align:baseline;transform:translateY(${SHIFT_EM.toFixed(4)}em);margin-left:.05em;margin-right:-.035em;overflow:visible">
    <g transform="rotate(${SLANT} ${CX.toFixed(2)} ${(CAP_TOP + BASE) / 2})">
      <rect x="${(CX - STEM / 2).toFixed(2)}" y="${CAP_TOP - STUB}" width="${STEM.toFixed(2)}" height="${CAP_H + STUB * 2}"
        rx="${(STEM * 0.12).toFixed(2)}" fill="${INK}"/>
      ${plate(CAP_TOP)}${plate((BASE - PLATE_H).toFixed(2))}
    </g></svg>`;
})();
const WORDMARK = `<span class="serif" style="font-style:italic;letter-spacing:-.025em">UN${BARBELL_I}<span style="color:${BLUE}">sport</span></span>`;
const lockup = (size) => `<div style="display:flex;align-items:center;gap:${size * 0.28}px;font-size:${size}px;line-height:1">
  ${mark(size * 0.92)}${WORDMARK}</div>`;
const qr = (size, style = "") => `<div class="qr" style="width:${size}px;height:${size}px;${style}"></div>`;
const em = (t) => `<em style="color:${BLUE}">${t}</em>`;

/* every look: its size in inches x 100, its cut shape, what is on it */
const LOOKS = {
  /* A: 3 x 3 in square, the blue stripe down the left */
  square: { w: 300, h: 300, r: 18, draw: () => `
    <div style="position:absolute;left:0;top:0;bottom:0;width:12px;background:${BLUE}"></div>
    <div style="position:absolute;left:30px;top:24px">${lockup(24)}</div>
    <div class="serif" style="position:absolute;left:30px;right:20px;top:64px;font-size:30px;line-height:1.02">${HEAD} ${em(HEAD_EM)}</div>
    ${qr(134, "position:absolute;right:10px;bottom:10px")}
    <div class="serif" style="position:absolute;left:30px;bottom:26px;font-size:30px;line-height:1">${CALL}<br>${em(CALL_EM)}</div>` },

  /* B: 3.5 in round, the logo with the code in the mouth of the U */
  round: { w: 350, h: 350, r: 175, draw: () => {
    const k = 3.0, mw = 61 * k, mh = 81.5 * k, left = (350 - mw) / 2, top = 30;
    const qx = left + (35 - 19.5) * k, qy = top + (27.5 - 7.5) * k, qs = 30 * k;
    return `
    <div style="position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 0 10px ${BLUE}"></div>
    ${mark(mh, `position:absolute;left:${left}px;top:${top}px`)}
    ${qr(qs - 4, `position:absolute;left:${qx + 2}px;top:${qy + 2}px`)}
    <div style="position:absolute;left:0;right:0;top:${top + mh + 2}px;text-align:center;font-size:32px;line-height:1">${WORDMARK}</div>`; } },

  /* C: 3.5 x 2 in, laptop or door size, the code on the right */
  rect: { w: 350, h: 200, r: 14, draw: () => `
    <div style="position:absolute;left:0;top:0;bottom:0;width:12px;background:${BLUE}"></div>
    <div style="position:absolute;left:28px;top:20px">${lockup(22)}</div>
    <div class="serif" style="position:absolute;left:28px;width:170px;top:56px;font-size:25px;line-height:1.02">${HEAD} ${em(HEAD_EM)}</div>
    <div class="serif" style="position:absolute;left:28px;bottom:18px;font-size:22px;line-height:1">${CALL} ${em(CALL_EM)}</div>
    ${qr(150, "position:absolute;right:8px;top:25px")}` },

  /* D: 2 x 2.6 in, the code big, the name under it */
  tag: { w: 200, h: 260, r: 16, draw: () => `
    <div style="position:absolute;left:0;right:0;top:0;height:10px;background:${BLUE}"></div>
    ${qr(176, "position:absolute;left:12px;top:20px")}
    <div style="position:absolute;left:0;right:0;top:196px;text-align:center;font-size:28px;line-height:1">${WORDMARK}</div>
    <div class="serif" style="position:absolute;left:0;right:0;top:234px;text-align:center;font-size:18px;line-height:1">${CALL} ${em(CALL_EM)}</div>` },
};
const NAMES = {
  square: "A Square, 3 x 3 in", round: "B Round, 3.5 in", rect: "C Rectangle, 3.5 x 2 in", tag: "D Code first, 2 x 2.6 in",
};

const css = (w, h, r) => `
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { width:${w}px; height:${h}px; overflow:hidden; background:transparent; }
  body { font-family:"Plus Jakarta Sans", system-ui, sans-serif; -webkit-font-smoothing:antialiased; color:${INK}; }
  .st { position:relative; width:${w}px; height:${h}px; overflow:hidden; background:#fff; border-radius:${r}px; }
  .serif { font-family:"Instrument Serif", Georgia, serif; font-weight:400; letter-spacing:-.012em; text-wrap:balance; }
  .serif em { font-style:italic; }
  .qr svg { display:block; width:100%; height:100%; }
`;

function fillQRs(url, ink) {
  for (const el of document.querySelectorAll(".qr")) {
    const q = qrcode(0, "M");
    q.addData(url); q.make();
    const n = q.getModuleCount(), z = 4, size = n + 2 * z;
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + z} ${r + z}h1v1h-1z`;
    el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="${ink}"/></svg>`;
  }
}

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: "new",
  args: ["--no-sandbox", "--hide-scrollbars", "--font-render-hinting=none"],
});
const page = await browser.newPage();
const made = [];
for (const [key, { w, h, r, draw }] of Object.entries(LOOKS)) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: S });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"></script>
    <style>${css(w, h, r)}</style></head><body><div class="st">${draw()}</div></body></html>`, { waitUntil: "load", timeout: 60000 });
  await page.evaluate(fillQRs, URL_QR, INK);
  await page.evaluateHandle("document.fonts.ready");
  const box = await page.$eval(".qr", (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  const file = path.join(OUT, `${key}.png`);
  await page.screenshot({ path: file, type: "png", omitBackground: true });
  made.push({ key, file, box });
  console.log("  " + path.basename(file));
}

/* every code must read, made small like a phone photo from arm's length */
const check = await browser.newPage();
await check.setContent(`<script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"></script>`, { waitUntil: "load" });
for (const { key, file, box: [x, y, w, h] } of made) {
  const meta = await sharp(file).metadata();
  const pad = 6;
  const left = Math.max(0, Math.round((x - pad) * S)), top = Math.max(0, Math.round((y - pad) * S));
  const width = Math.min(meta.width - left, Math.round((w + 2 * pad) * S));
  const height = Math.min(meta.height - top, Math.round((h + 2 * pad) * S));
  const small = await sharp(file).extract({ left, top, width, height }).flatten({ background: "#fff" })
    .resize(Math.max(150, Math.round(w * 1.1))).png().toBuffer();
  const got = await check.evaluate(async (src) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height);
    const r = jsQR(d.data, d.width, d.height);
    return r ? r.data : null;
  }, "data:image/png;base64," + small.toString("base64"));
  console.log(`  ${key}: ${got === URL_QR ? "reads" : "DOES NOT READ"} ${URL_QR}`);
}
await browser.close();

const cards = await Promise.all(made.map(async ({ key, file }) => {
  const png = await sharp(file).resize({ width: 900, withoutEnlargement: true }).png().toBuffer();
  return `<figure><div class="pad"><img src="data:image/png;base64,${png.toString("base64")}" alt="${NAMES[key]}"></div><figcaption>${NAMES[key]}</figcaption></figure>`;
}));
writeFileSync(path.join(OUT, "previews.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>UNIsport stickers</title>
<style>
  * { box-sizing:border-box; margin:0; }
  body { background:#fff; color:${INK}; font:600 18px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { border-top:6px solid ${BLUE}; padding:18px 24px; font-size:22px; font-weight:700; }
  main { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:24px; padding:0 24px 24px; max-width:1800px; margin:0 auto; }
  figure { border:1px solid #d9dee6; border-left:5px solid ${BLUE}; border-radius:10px; overflow:hidden; }
  .pad { background:#dfe4ea; padding:28px; display:flex; align-items:center; justify-content:center; min-height:360px; }
  .pad img { display:block; max-width:100%; height:auto; filter:drop-shadow(0 3px 8px rgba(16,22,44,.25)); }
  figcaption { padding:12px 16px; }
  @media (max-width:1100px) { main { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
  @media (max-width:560px) { main { grid-template-columns:1fr; padding:0 16px 16px; gap:16px; } .pad { min-height:0; } }
</style></head><body>
<header>Stickers</header>
<main>${cards.join("\n")}</main>
</body></html>`);
console.log("wrote " + OUT);
