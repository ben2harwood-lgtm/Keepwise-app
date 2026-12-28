/**
 * Works out the registrable domain (the part someone had to register) from a host, without a network request.
 * This is a short, hand-kept extract of the Public Suffix List (publicsuffix.org), not the whole list. An ending
 * that is not listed here is reported as unsure, so the screen never guesses where the main address starts.
 */

/** Endings under which names are registered directly. */
const SINGLE = new Set((
  "com net org info biz edu gov mil int name pro mobi top xyz icu cyou buzz rest sbs cfd monster lol vip win bond " +
  "online site shop store live click link app dev page blog cloud tech digital email world today group services " +
  "support help life work club fun space care news media agency academy center solutions network zone art design " +
  "io co me tv ai cc ws pw tk ml ga cf gq uk ie scot wales cymru london eu ca de fr es it nl be at ch se no dk fi " +
  "pl pt gr cz ru cn in au nz jp kr mx sg hk example test invalid"
).split(" "));

/** Endings made of two or more parts, including common services where anyone can make their own address. */
const MULTI = new Set((
  "co.uk org.uk me.uk ltd.uk plc.uk net.uk gov.uk ac.uk nhs.uk police.uk mod.uk sch.uk " +
  "com.au net.au org.au edu.au gov.au id.au asn.au co.nz org.nz net.nz govt.nz ac.nz co.za org.za gov.za " +
  "co.in net.in org.in gov.in ac.in co.jp ne.jp or.jp ac.jp go.jp co.kr or.kr com.cn net.cn org.cn gov.cn " +
  "com.br net.br org.br gov.br com.mx com.ar com.tr com.sg com.hk com.my com.ng com.pk com.ph com.tw co.il co.id " +
  "co.th com.ua gov.ie uk.com uk.net gb.net co.com us.com de.com " +
  "github.io gitlab.io pages.dev workers.dev r2.dev web.app firebaseapp.com netlify.app vercel.app herokuapp.com " +
  "onrender.com fly.dev surge.sh glitch.me replit.dev replit.app ngrok.io ngrok-free.app trycloudflare.com " +
  "duckdns.org blogspot.com blogspot.co.uk wixsite.com weebly.com myshopify.com azurewebsites.net " +
  "cloudfront.net appspot.com s3.amazonaws.com"
).split(" "));

/** UK endings only public bodies can use, so the ending itself says something about the organisation. */
const PUBLIC_BODY = new Set(["gov.uk", "nhs.uk", "police.uk", "mod.uk", "ac.uk", "sch.uk"]);
// "co", "com" and the like before a country code usually form a two-part ending, listed or not.
const SECOND_LEVEL = /^(?:co|com|org|net|gov|edu|ac|mil|sch|or|ne|go)$/;

export type Domain = {
  /** The registrable domain, or the whole host when unsure or when the host is only an ending. */
  domain: string;
  /** How many of the host's last labels make up the registrable domain. */
  labels: number;
  /** How many of those labels are the owner's own choice to match a name against. */
  nameLabels: number;
  sure: boolean;
  /** The ending, when only approved public bodies can register under it (gov.uk, nhs.uk and the like). */
  restricted?: string;
};

/** `host` is a parsed (ASCII, lower case) host name, not an IP address. */
export function registrableDomain(host: string): Domain {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  const whole = { domain: labels.join("."), labels: labels.length, nameLabels: labels.length };
  if (labels.length === 1) return { ...whole, sure: true };

  let size = 0;
  for (let from = 0; from < labels.length; from++) {
    if (MULTI.has(labels.slice(from).join("."))) { size = labels.length - from; break; }
  }
  const last = labels[labels.length - 1];
  if (!size) {
    const unlisted = !SINGLE.has(last) || (last.length === 2 && labels.length > 2 && SECOND_LEVEL.test(labels[labels.length - 2]));
    if (unlisted) return { ...whole, sure: false };
    size = 1;
  }
  const suffix = labels.slice(-size).join(".");
  // Every school address has the local authority in its ending: school.authority.sch.uk.
  if (suffix === "sch.uk" && labels.length > size) size += 1;
  const count = Math.min(labels.length, size + 1);
  return {
    domain: labels.slice(-count).join("."),
    labels: count,
    nameLabels: PUBLIC_BODY.has(suffix) ? count - 1 : 1,
    sure: true,
    ...(PUBLIC_BODY.has(suffix) ? { restricted: suffix } : {}),
  };
}
