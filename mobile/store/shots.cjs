// Store screenshots from the app's own screens (mobile/www), captioned. Run: node mobile/store/shots.cjs
// Sizes: App Store 6.9" iPhone 1320x2868 and 13" iPad 2064x2752; Google Play phone 1080x2340; feature graphic 1024x500.
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const www = path.join(__dirname, "..", "www");
const out = path.join(__dirname, "screenshots");
fs.mkdirSync(out, { recursive: true });

// Version 1 has the scam checker off (RELEASE.md), so no screenshot shows or mentions it.
const SHOTS = [
  { page: "emergency.html", caption: "Who to call, even offline", sub: "Scams, blackmail, images, distress: the right UK service, one tap away.", scroll: 0 },
  { page: "index.html", caption: "A family check-in, on a quiet reminder", sub: "Ten minutes, once a month or every three: what's new on phones, apps and messages.", scroll: 9999, reminder: true },
  { page: "emergency.html", caption: "Numbers that work without a signal", sub: "Saved in the app, so they open when you need them.", scroll: 700 },
];
const SIZES = [
  { name: "iphone-6.9", w: 1320, h: 2868, scale: 3 },
  { name: "ipad-13", w: 2064, h: 2752, scale: 2 },
  { name: "android-phone", w: 1080, h: 2340, scale: 2.5 },
];

(async () => {
  const browser = await chromium.launch();
  for (const size of SIZES) {
    const cssW = Math.round(size.w / size.scale), cssH = Math.round(size.h / size.scale);
    const phoneW = Math.round(cssW * 0.86), phoneH = Math.round(cssH * 0.74);
    for (const [i, shot] of SHOTS.entries()) {
      // 1. The real screen at device size.
      const ctx = await browser.newContext({ viewport: { width: phoneW, height: phoneH }, deviceScaleFactor: size.scale, colorScheme: "light" });
      const page = await ctx.newPage();
      await page.goto("file://" + path.join(www, shot.page));
      if (shot.reminder) await page.evaluate(() => {
        // Show the reminder switched on, as it looks in the app once notifications are allowed.
        document.querySelector('input[value="monthly"]').checked = true;
        document.getElementById("remind-status").textContent = "On: 6pm on the 1st of each month.";
      });
      if (shot.scroll) await page.evaluate((y) => window.scrollTo(0, y === 9999 ? document.body.scrollHeight : y), shot.scroll);
      const screen = (await page.screenshot()).toString("base64");
      await ctx.close();
      // 2. Framed with a caption.
      const frame = await browser.newContext({ viewport: { width: cssW, height: cssH }, deviceScaleFactor: size.scale });
      const f = await frame.newPage();
      await f.setContent(`<html><body style="margin:0;width:${cssW}px;height:${cssH}px;overflow:hidden;
        background:radial-gradient(120% 70% at 10% 0%,#dce9e1,#eef1ec 55%,#bfd9c9);font-family:-apple-system,system-ui,sans-serif;color:#0e1512">
        <div style="padding:${Math.round(cssH*0.045)}px ${Math.round(cssW*0.08)}px 0;text-align:center">
          <div style="font-weight:800;font-size:${Math.round(cssW*0.075)}px;letter-spacing:-0.02em;line-height:1.1">${shot.caption}</div>
          <div style="margin-top:10px;font-size:${Math.round(cssW*0.038)}px;line-height:1.35;color:#2b3530">${shot.sub}</div>
        </div>
        <img src="data:image/png;base64,${screen}" style="position:absolute;left:${Math.round((cssW-phoneW)/2)}px;bottom:${Math.round(cssH*0.035)}px;width:${phoneW}px;height:${phoneH}px;border-radius:${Math.round(cssW*0.07)}px;box-shadow:0 20px 60px rgba(14,21,18,.25);border:6px solid #0f3b2e">
      </body></html>`);
      await f.screenshot({ path: path.join(out, `${size.name}-${i + 1}.png`) });
      await frame.close();
    }
  }
  // Google Play feature graphic and 512 icon.
  const g = await browser.newContext({ viewport: { width: 1024, height: 500 } });
  const gp = await g.newPage();
  await gp.setContent(`<html><body style="margin:0;width:1024px;height:500px;background:#0f3b2e;color:#f4f1ea;font-family:-apple-system,system-ui,sans-serif;display:flex;align-items:center;gap:48px;padding:0 72px;box-sizing:border-box">
    <svg width="180" height="180" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f4f1ea"/><path d="M21 16h7v13.5L39.5 16H48L35.6 30.2 49 48h-8.6l-9.6-13.2-2.8 3.1V48h-7z" fill="#0f3b2e"/></svg>
    <div><div style="font-size:64px;font-weight:800;letter-spacing:-0.02em">KeepWise</div>
    <div style="font-size:34px;margin-top:8px;color:#bfd9c9">Family check-in reminders</div></div></body></html>`);
  await gp.screenshot({ path: path.join(out, "play-feature-graphic.png") });
  await g.close();
  await browser.close();
  console.log("Wrote", fs.readdirSync(out).length, "images to", out);
})();
