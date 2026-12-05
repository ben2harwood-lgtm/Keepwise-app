import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SKIN_FILES: Record<string, string> = {
  "product-tour": "product-tour.html",
  apple: "full-offer-platform.html",
  schools: "aiready-schools-inspired.html",
  gemini: "gemini-inspired-platform.html",
  institute: "research-institute-premium.html",
  research: "research-institute-premium.html",
};

const SKIN_NAV = [
  { slug: "product-tour", label: "Tour" },
  { slug: "apple", label: "Apple" },
  { slug: "gemini", label: "Gemini" },
  { slug: "schools", label: "Schools" },
  { slug: "research", label: "Research" },
] as const;

const SKIN_ALIASES: Record<string, string> = {
  institute: "research",
};

function buildSkinRouter(activeSkin: string) {
  const links = SKIN_NAV.map(({ slug, label }) => {
    const active = slug === activeSkin ? ' aria-current="page"' : "";
    return `<a href="/skins/${slug}"${active}>${label}</a>`;
  }).join("");

  return `
<nav class="keepwise-skin-router" aria-label="Keepwise design skin switcher">
  <a href="/skins">All skins</a>
  ${links}
  <a href="/">Live app</a>
</nav>`;
}

function addSkinRouter(html: string, activeSkin: string) {
  const canonicalSkin = SKIN_ALIASES[activeSkin] ?? activeSkin;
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
    width: min(calc(100vw - 24px), 620px);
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

  const withAssets = html
    .replace(/src="assets\//g, 'src="/skins/assets/')
    .replace(/src='assets\//g, "src='/skins/assets/")
    .replace(/src="\.\.\/assets\//g, 'src="/skins/assets/')
    .replace(/src='\.\.\/assets\//g, "src='/skins/assets/")
    .replace(/href="assets\//g, 'href="/skins/assets/')
    .replace(/href='assets\//g, "href='/skins/assets/")
    .replace(/href="\.\.\/"/g, 'href="/skins"')
    .replace(/href='\.\.\/'/g, "href='/skins'")
    .replace(/href="\.\.\/apple\/"/g, 'href="/skins/apple"')
    .replace(/href='\.\.\/apple\/'/g, "href='/skins/apple'")
    .replace(/href="\.\.\/schools\/"/g, 'href="/skins/schools"')
    .replace(/href='\.\.\/schools\/'/g, "href='/skins/schools'")
    .replace(/href="\.\.\/gemini\/"/g, 'href="/skins/gemini"')
    .replace(/href='\.\.\/gemini\/'/g, "href='/skins/gemini'")
    .replace(/href="\.\.\/research\/"/g, 'href="/skins/research"')
    .replace(/href='\.\.\/research\/'/g, "href='/skins/research'")
    .replace(/href="\.\.\/institute\/"/g, 'href="/skins/research"')
    .replace(/href='\.\.\/institute\/'/g, "href='/skins/research'")
    .replace("</head>", `${routerStyle}\n</head>`);

  return withAssets.replace(
    /<body([^>]*)>/,
    `<body$1>${buildSkinRouter(canonicalSkin)}`,
  );
}

export async function GET(
  _req: Request,
  props: { params: Promise<{ skin: string }> },
) {
  const params = await props.params;
  const file = SKIN_FILES[params.skin];
  if (!file) {
    return NextResponse.json({ error: "unknown_skin" }, { status: 404 });
  }

  const html = await readFile(
    path.join(process.cwd(), "brand-design", file),
    "utf8",
  );

  return new NextResponse(addSkinRouter(html, params.skin), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
