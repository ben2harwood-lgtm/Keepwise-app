// Builds the apps' offline copy of /emergency from the same words as the website (lib/safety/help-pages.ts).
// Run: node scripts/build-offline-emergency.mjs. tests/mobile/emergency-parity.test.ts fails if the file is out of date.
// While the words are held it writes mobile/held/emergency.html, which the apps don't include. After that, mobile/www/emergency.html.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const SERVICES = {
  999: "emergency services", 101: "police", 111: "NHS", 116123: "Samaritans", 85258: "Shout",
  "03001232040": "Report Fraud", "03004260101": "Police Scotland", "02890650222": "police in Northern Ireland",
  "08001979995": "Regional Emergency Social Work Service", "08001111": "Childline", "08088005000": "NSPCC Helpline", "08088088000": "Lifeline",
  "08082000247": "National Domestic Abuse Helpline", "08081689111": "Victim Support", "08000271234": "Scottish domestic abuse helpline",
  "08088010800": "Welsh domestic abuse helpline", "08088021414": "Northern Ireland domestic abuse helpline", "03456000459": "Revenge Porn Helpline",
  "02070080151": "Forced Marriage Unit", "02070085000": "Forced Marriage Unit outside office hours",
};

/** The switches that hold the page's words: [file in lib/safety, function]. */
export const HOLDS = [["help-pages-held", "helpPagesHeld"], ["help-page-lines", "helpPageLinesHeld"], ["missing-child-help", "missingChildHelpHeld"],
  ["picture-help", "pictureHelpHeld"], ["watched-device", "watchedDeviceHeld"]];

async function words() {
  const { outputFiles } = await build({
    bundle: true, write: false, platform: "node", format: "cjs", external: ["react", "react-dom"], jsx: "automatic",
    stdin: { resolveDir: root, loader: "tsx", contents: `
      import { renderToStaticMarkup } from "react-dom/server";
      import { HelpBlock } from "./components/safety/HelpText";
      import { APP_MEDICAL_LINE, EMERGENCY_CARDS, EMERGENCY_PAGE, HELP } from "./lib/safety/help-pages";
      import { EMERGENCY_LINES } from "./lib/safety/help-page-lines";
      import { HOME_ABUSE_HELP, homeAbuseHelpHeld } from "./lib/safety/home-abuse-help";
      ${HOLDS.map(([file, name]) => `import { ${name} } from "./lib/safety/${file}";`).join("\n      ")}
      export const held = [${HOLDS.map(([, name]) => `${name}()`).join(", ")}];
      const html = (block) => renderToStaticMarkup(<HelpBlock block={block} page="/emergency" />);
      export const leave = homeAbuseHelpHeld() ? "" : HOME_ABUSE_HELP.LEAVE;
      export const medical = html(APP_MEDICAL_LINE);
      export const cards = EMERGENCY_CARDS().map((card) => ({ ...card, blocks: card.blocks.map(html) }));
      export const title = EMERGENCY_PAGE.TITLE, situations = EMERGENCY_PAGE.SITUATIONS, bullying = EMERGENCY_PAGE.BULLYING_LINK, threshold = HELP.THRESHOLD;
      export const top = [HELP.NO_VOICE, EMERGENCY_PAGE.INTRO, { strong: HELP.MEDICAL }, HELP.LOW, { strong: EMERGENCY_LINES.MISSING }, EMERGENCY_LINES.NI_101, HELP.CHECKED].map(html);
    ` },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  return module.exports;
}

/** Each number says whose it is. The website's other pages aren't in the apps, so a paragraph that links to one is left out. */
const offline = (blocks) => blocks.filter((html) => !/href="\//.test(html)).map((html) => {
  const named = html.replaceAll("&#x27;", "'").replace(/<a href="(tel|sms):(\d+)">([^<]+)<\/a>/g, (_, kind, number, visible) => {
    if (!SERVICES[number]) throw new Error(`Name the service for ${number}`);
    return `<a href="${kind}:${number}" aria-label="${visible} ${SERVICES[number]}">${visible}</a>`;
  });
  return named.replace(/^<h4>(.*)<\/h4>$/, "<h3>$1</h3>");
});

export async function offlineEmergencyPage() {
  const { cards, title, situations, bullying, threshold, top, leave, medical } = await words();
  const lines = (blocks, indent) => offline(blocks).map((html) => `${indent}${html}`).join("\n");
  return `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <title>${title}</title>
  <link rel="stylesheet" href="app.css">
</head>
<body>
  <!-- Built by scripts/build-offline-emergency.mjs from the website's words (lib/safety/help-pages.ts). Don't edit it by hand.
       Every card is open, because older phones can't open a folded one from a link.
       Routing only: no advice beyond the website's page, nothing to sell. -->
  <header class="top">
    <!-- 999 comes first in the page so VoiceOver reads it first; app.css keeps the toolbar above it on screen. -->
    <p class="band"><a href="tel:999" aria-label="${threshold} Emergency services">${threshold}</a></p>
    <div class="toolbar">
      <a class="back" href="index.html" aria-label="KeepWise">‹ KeepWise</a>
      <span class="offline-chip">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2l20 20M3 11a14 14 0 0 1 4-2m5-1a14 14 0 0 1 9 3M7 15a8 8 0 0 1 8-1M12 19v.1"/></svg>
        Works offline
      </span>
    </div>
    <h1>${title}</h1>
${lines(top, "    ")}
  </header>
  <main>
    <nav class="card" aria-labelledby="situations-title">
      <h2 id="situations-title">${situations}</h2>
      <ul>
${cards.filter((card) => card.id !== "no-voice").map((card) => `        <li><a href="#${card.id}">${card.id === "bullying" ? bullying : card.title}</a></li>`).join("\n")}
      </ul>
    </nav>
${cards.map((card) => `    <section class="card" id="${card.id}">
      <h2>${card.title}</h2>
${lines(card.blocks, "      ")}
    </section>`).join("\n")}
  </main>
  <footer class="foot"><p>General signposting, not legal or professional advice. Checked against the website's emergency page when this version of the app was built.</p>
${lines([medical], "    ")}
  </footer>${leave && `
  <!-- The words for the Android app's own button (EmergencyCalls.leave). Hidden, because nothing on this page can close it. -->
  <p data-kw-leave hidden>${leave}</p>`}
</body>
</html>
`;
}

/** All five switches go together. With some on and some off there is no right place for the page, so nothing is written. */
export function offlineEmergencyDestination(held) {
  if (held.length !== HOLDS.length) throw new Error("Pass every switch");
  if (held.every((one) => one === false)) return "mobile/www/emergency.html";
  if (held.every((one) => one === true)) return "mobile/held/emergency.html";
  throw new Error("The switches in HOLDS must all be on hold, or all off. Nothing was written.");
}

export const offlineEmergencyFile = async () => offlineEmergencyDestination((await words()).held);

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(`${root}/${await offlineEmergencyFile()}`, await offlineEmergencyPage());
