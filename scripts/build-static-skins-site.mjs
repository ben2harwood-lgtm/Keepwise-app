#!/usr/bin/env node
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "keepwise-skins-site");
const SOURCE_DIR = path.join(ROOT, "brand-design");

const SKINS = [
  {
    slug: "apple",
    label: "Apple",
    eyebrow: "Skin A",
    name: "Apple Platform",
    description:
      "Product-led clarity, dashboard artefacts, and the cleanest conversion path.",
    source: "full-offer-platform.html",
  },
  {
    slug: "schools",
    label: "Schools",
    eyebrow: "Skin B",
    name: "AIReadySchools-Inspired",
    description: "School and PTA-friendly education technology clarity.",
    source: "aiready-schools-inspired.html",
  },
  {
    slug: "gemini",
    label: "Gemini",
    eyebrow: "Skin C",
    name: "Gemini-Inspired",
    description: "Airy AI-native colour and conversational product surfaces.",
    source: "gemini-inspired-platform.html",
  },
  {
    slug: "research",
    label: "Research",
    eyebrow: "Skin D",
    name: "Research Institute",
    description: "Evidence-first premium trust layer with editorial restraint.",
    source: "research-institute-premium.html",
  },
];

const routerStyle = `
<style>
  .keepwise-skin-router {
    position: fixed;
    left: 50%;
    bottom: max(16px, env(safe-area-inset-bottom));
    transform: translateX(-50%);
    z-index: 9999;
    display: flex;
    align-items: center;
    gap: 6px;
    width: min(calc(100vw - 24px), 560px);
    padding: 7px;
    border: 1px solid rgba(17, 24, 39, .12);
    border-radius: 999px;
    background: rgba(255, 255, 255, .92);
    box-shadow: 0 18px 60px rgba(15, 23, 42, .18);
    backdrop-filter: blur(18px);
  }
  .keepwise-skin-router a {
    flex: 1 1 auto;
    min-width: 0;
    border-radius: 999px;
    padding: 9px 11px;
    color: #1d1d1f;
    font: 700 12px/1.1 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
    letter-spacing: 0;
    text-align: center;
    text-decoration: none;
    white-space: nowrap;
  }
  .keepwise-skin-router a:hover {
    background: rgba(0, 113, 227, .08);
  }
  .keepwise-skin-router a[aria-current="page"] {
    background: #1d1d1f;
    color: #fff;
  }
  @media (max-width: 640px) {
    .keepwise-skin-router {
      overflow-x: auto;
      justify-content: flex-start;
      border-radius: 8px;
    }
    .keepwise-skin-router a {
      flex: 0 0 auto;
    }
  }
</style>`;

function skinRouter(activeSlug) {
  const links = SKINS.map((skin) => {
    const current = skin.slug === activeSlug ? ' aria-current="page"' : "";
    return `<a href="/skins/${skin.slug}"${current}>${skin.label}</a>`;
  }).join("");

  return `
<nav class="keepwise-skin-router" aria-label="Keepwise design skin switcher">
  <a href="/skins">All skins</a>
  ${links}
</nav>`;
}

function rewriteSkinHtml(html, activeSlug) {
  const withAssets = html
    .replace(/src="assets\//g, 'src="../assets/')
    .replace(/src='assets\//g, "src='../assets/")
    .replace(/href="assets\//g, 'href="../assets/')
    .replace(/href='assets\//g, "href='../assets/")
    .replace("</head>", `${routerStyle}\n</head>`);

  return withAssets.replace(
    /<body([^>]*)>/,
    `<body$1>${skinRouter(activeSlug)}`,
  );
}

function indexHtml() {
  const cards = SKINS.map(
    (skin) => `
      <a class="card" href="${skin.slug}/">
        <span>${skin.eyebrow}</span>
        <h2>${skin.name}</h2>
        <p>${skin.description}</p>
      </a>`,
  ).join("");

  return `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Keepwise design skins</title>
  <meta name="description" content="Keepwise design skin previews: Apple, AIReadySchools-inspired, Gemini-inspired and Research Institute.">
  <style>
    :root {
      color-scheme: light;
      --ink: #1d1d1f;
      --muted: #5f6673;
      --line: #d9dde5;
      --surface: #ffffff;
      --canvas: #f5f7fb;
      --accent: #0071e3;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: var(--ink);
      background: var(--canvas);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
      letter-spacing: 0;
    }
    main {
      min-height: 100vh;
      padding: 64px 20px;
      display: grid;
      align-content: center;
    }
    .wrap {
      width: min(1120px, 100%);
      margin: 0 auto;
    }
    .eyebrow {
      margin: 0 0 12px;
      color: var(--accent);
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
    }
    h1 {
      max-width: 780px;
      margin: 0;
      font-size: clamp(42px, 7vw, 86px);
      line-height: .95;
      letter-spacing: 0;
    }
    .lede {
      max-width: 720px;
      margin: 24px 0 34px;
      color: var(--muted);
      font-size: 20px;
      line-height: 1.5;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
    .card {
      min-height: 210px;
      padding: 22px;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 8px;
      text-decoration: none;
      box-shadow: 0 18px 48px rgba(15, 23, 42, .08);
    }
    .card:hover {
      border-color: rgba(0, 113, 227, .38);
      transform: translateY(-2px);
    }
    .card span {
      color: var(--accent);
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .card h2 {
      margin: 46px 0 10px;
      font-size: 24px;
      line-height: 1.08;
    }
    .card p {
      margin: 0;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.45;
    }
    @media (max-width: 900px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 560px) {
      main { padding: 36px 14px; align-content: start; }
      .grid { grid-template-columns: 1fr; }
      .card { min-height: 160px; }
      .card h2 { margin-top: 28px; }
    }
  </style>
</head>
<body>
  <main>
    <div class="wrap">
      <p class="eyebrow">Keepwise skins</p>
      <h1>Apple, Gemini, Schools and Research previews.</h1>
      <p class="lede">Use this routing page to compare the four static Keepwise design directions without localhost or the app shell.</p>
      <div class="grid">${cards}
      </div>
    </div>
  </main>
</body>
</html>`;
}

await rm(OUT_DIR, { force: true, recursive: true });
await mkdir(OUT_DIR, { recursive: true });
await cp(path.join(SOURCE_DIR, "assets"), path.join(OUT_DIR, "assets"), {
  recursive: true,
});
await writeFile(path.join(OUT_DIR, "index.html"), indexHtml(), "utf8");

for (const skin of SKINS) {
  const html = await readFile(path.join(SOURCE_DIR, skin.source), "utf8");
  const targetDir = path.join(OUT_DIR, skin.slug);
  await mkdir(targetDir, { recursive: true });
  await writeFile(
    path.join(targetDir, "index.html"),
    rewriteSkinHtml(html, skin.slug),
    "utf8",
  );
}

await mkdir(path.join(OUT_DIR, "institute"), { recursive: true });
await writeFile(
  path.join(OUT_DIR, "institute", "index.html"),
  '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/skins/research"><link rel="canonical" href="/skins/research"><title>Research skin</title><a href="/skins/research">Research skin</a>',
  "utf8",
);

console.log(`Built static Keepwise skins site at ${OUT_DIR}`);
