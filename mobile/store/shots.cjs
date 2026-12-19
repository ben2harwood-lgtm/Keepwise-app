// Frame reviewed PNG crops from signed builds. See docs/mobile/SUBMISSION.md.
const path = require("node:path");
const fs = require("node:fs");

const contacts = {
  caption: "Read UK contact numbers offline",
  sub: "Calls, texts and websites need service.",
};
const SHOTS = [
  contacts,
  { caption: "Family check-in reminders", sub: "Choose a reminder for a family check-in every month or every three months." },
  contacts,
];
const SIZES = [
  { name: "iphone-6.9", w: 1320, h: 2868 },
  { name: "ipad-13", w: 2064, h: 2752 },
  { name: "android-phone", w: 1080, h: 2340 },
];

// A device tester must check the pixels and scheduling on each build before framing.
function checkCapture(review) {
  if (!review || typeof review.build !== "string" || !review.build.trim() ||
      review.scheduled !== true || review.footer !== "Delete my account" || review.checkerFree !== true) {
    throw new Error("Check the signed build, successful scheduling, deletion wording and crops before framing.");
  }
}

function frameHtml(shot, screen) {
  return `<!doctype html><html lang="en-GB"><body style="margin:0;height:100vh;box-sizing:border-box;
    display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:3vh;padding:4vh 7vw;
    background:radial-gradient(120% 70% at 10% 0%,#dce9e1,#eef1ec 55%,#bfd9c9);
    font-family:-apple-system,system-ui,sans-serif;color:#0e1512">
    <header style="text-align:center">
      <div style="font-weight:800;font-size:min(7.5vw,5vh);letter-spacing:-0.02em;line-height:1.1">${shot.caption}</div>
      <div style="margin-top:1vh;font-size:min(3.8vw,2.6vh);line-height:1.35;color:#2b3530">${shot.sub}</div>
    </header>
    <img src="data:image/png;base64,${screen}" style="place-self:center;min-width:0;min-height:0;max-width:100%;max-height:100%;
      box-sizing:border-box;object-fit:contain;box-shadow:0 1vh 3vh rgba(14,21,18,.25);border:.6vw solid #0f3b2e">
  </body></html>`;
}

function checkLayout({ w, h }, copy, frame) {
  if (!copy || !frame || frame.y <= copy.y + copy.height || frame.y + frame.height > h ||
      frame.x < 0 || frame.x + frame.width > w || frame.width <= 0 || frame.height <= 0) {
    throw new Error("Check the caption and frame layout before submission.");
  }
}

async function main(input) {
  if (!input) throw new Error("Provide the signed captures directory. See docs/mobile/SUBMISSION.md.");
  const review = JSON.parse(fs.readFileSync(path.join(input, "review.json"), "utf8"));
  const out = path.join(__dirname, "screenshots");
  for (const { name } of SIZES) {
    checkCapture(review[name]);
    for (const i of SHOTS.keys()) {
      const file = `${name}-${i + 1}.png`;
      if (fs.readFileSync(path.join(input, file)).equals(fs.readFileSync(path.join(out, file)))) {
        throw new Error(`Use a fresh device capture for ${file}.`);
      }
    }
  }
  const { chromium } = require("playwright-core");
  const browser = await chromium.launch();
  try {
    for (const { name, w, h } of SIZES) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      for (const [i, shot] of SHOTS.entries()) {
        const file = `${name}-${i + 1}.png`;
        const screen = fs.readFileSync(path.join(input, file), "base64");
        await page.setContent(frameHtml(shot, screen));
        await page.locator("img").evaluate(img => img.decode());
        const copy = await page.locator("header").boundingBox();
        const frame = await page.locator("img").boundingBox();
        checkLayout({ w, h }, copy, frame);
        await page.screenshot({ path: path.join(out, file) });
      }
      await page.close();
    }
    // Google Play feature graphic.
    const gp = await browser.newPage({ viewport: { width: 1024, height: 500 } });
    await gp.setContent(`<html><body style="margin:0;width:1024px;height:500px;background:#0f3b2e;color:#f4f1ea;font-family:-apple-system,system-ui,sans-serif;display:flex;align-items:center;gap:48px;padding:0 72px;box-sizing:border-box">
      <svg width="180" height="180" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f4f1ea"/><path d="M21 16h7v13.5L39.5 16H48L35.6 30.2 49 48h-8.6l-9.6-13.2-2.8 3.1V48h-7z" fill="#0f3b2e"/></svg>
      <div><div style="font-size:64px;font-weight:800;letter-spacing:-0.02em">KeepWise</div>
      <div style="font-size:34px;margin-top:8px;color:#bfd9c9">${SHOTS[1].caption}</div></div></body></html>`);
    await gp.screenshot({ path: path.join(out, "play-feature-graphic.png") });
  } finally {
    await browser.close();
  }
}

module.exports = { SHOTS, checkCapture, checkLayout, frameHtml };
if (require.main === module) main(process.argv[2]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
