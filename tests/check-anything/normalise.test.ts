import { describe, expect, it } from "vitest";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkModel, checkReader, checkRelease } from "../../features/check-anything/release";

const verdict = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;

describe("Addresses in normalised messages", () => {
  const check = (text: string) => checkText(text, checkRelease, {
    today: "2026-12-20", mode: checkMode, reader: checkReader, model: checkModel,
  });

  it("checks both bare domains even when their suffixes are short", () => {
    const text = "paypal.ru or paypal.fr";
    const result = check(text);
    expect(result.read).toBe(text);
    expect(result.links).toMatchObject([
      { host: "paypal.ru", level: "warning", findings: expect.arrayContaining(["brand-name-elsewhere"]) },
      { host: "paypal.fr", level: "warning", findings: expect.arrayContaining(["brand-name-elsewhere"]) },
    ]);
    expect(result.verdict).toBe("check-first");
  });

  it("joins disguised prose without removing a nearby domain's dot", () => {
    const result = check("Se.nd me th.e co.de at example.fr.");
    expect(result.read).toBe("Send me the code at example.fr.");
    expect(result.links).toMatchObject([{ text: "example.fr", host: "example.fr" }]);
    expect(result.verdict).toBe("check-first");
  });

  it("keeps pairs of short domains even when joining them would spell English words", () => {
    const result = check("ca.sh or be.st");
    expect(result.links.map((link) => link.host)).toEqual(["ca.sh", "be.st"]);
  });

  it("keeps code-like domains when there is no request", () => {
    expect(check("co.de or p.in").links.map((link) => link.host)).toEqual(["co.de", "p.in"]);
    expect(check("re.ad or co.de").links.map((link) => link.host)).toEqual(["re.ad", "co.de"]);
  });

  it("keeps a short address distinct from a disguised code request", () => {
    const result = check("Se.nd me th.e co.de at ca.sh");
    expect(result.read).toBe("Send me the code at ca.sh");
    expect(result.links).toMatchObject([{ host: "ca.sh" }]);
  });

  it("still reads a code request when only the verb and noun are split", () => {
    const result = check("Se.nd me the co.de");
    expect(result.read).toBe("Send me the code");
    expect(result.verdict).toBe("check-first");
  });

  it.each([
    "https://paypal.com\t%2eevil%2eexample",
    "https://paypal.com\n%2Eevil.example/login",
    "paypal.com\r\n%2eevil%2eexample",
    "https://paypal.com\t.%65vil%2eexample",
  ])("checks the whole host across a break before an escape in %j", (text) => {
    const result = check(text);
    expect(result.links).toMatchObject([{
      text, host: "paypal.com.evil.example", level: "warning",
      findings: expect.arrayContaining(["hidden-characters", "brand-name-elsewhere"]),
    }]);
    expect(result.verdict).toBe("check-first");
  });

  it.each(["páypal.me", "octópus.energy", "pa\u0301ypal.me", "pаypal。me", "shop.páypal.example"])(
    "warns on the same host as the HTTPS form of %s",
    (address) => {
      const result = check(address);
      const url = `https://${address}`;
      expect(result.links).toMatchObject([{ text: address, host: new URL(url).hostname, level: "warning" }]);
      expect(result.links[0].findings).toEqual(check(url).links[0].findings);
      expect(result.verdict).toBe("check-first");
    },
  );

  it("keeps a quoted domain intact alongside disguised prose", () => {
    const result = check("Se.nd me th.e co.de (páypal.de).");
    expect(result.read).toBe("Send me the code (páypal.de).");
    expect(result.links).toMatchObject([{ text: "páypal.de", level: "warning" }]);
    expect(result.verdict).toBe("check-first");
  });

  it("does not join short subdomains as dotted prose", () => {
    const result = check("Se.nd me th.e co.de at go.to.páypal.me");
    expect(result.read).toBe("Send me the code at go.to.páypal.me");
  });

  it.each(["paypal.me", "octopus.energy"])("still recognises the official address %s", (host) => {
    expect(check(host).links).toMatchObject([{ host, level: "official" }]);
  });
});

const BASES = [
  "Please send me the code you just got by text",
  "Read out the verification code we sent you",
  "Buy gift cards and send me the codes",
  "Your bank account is locked. Read the OTP to our agent",
  "Don't tell your parents. Send me a pic",
  "Transfer the money to a safe account now",
  "Hi mum, this is my new number. Please send £300 today",
  "Pay the customs fee now or your parcel will be returned",
  "Share your screen so I can fix your bank account",
  "Give me the PIN for your card and I will collect it",
];

const swap = (map: Record<string, string>) => (text: string) => [...text].map((c) => map[c.toLowerCase()] ?? c).join("");
const wordsWith = (fn: (word: string) => string) => (text: string) => text.replace(/[A-Za-z]{4,}/g, fn);
const full = (text: string) => [...text].map((c) => (/[A-Za-z0-9]/.test(c) ? String.fromCodePoint(c.charCodeAt(0) + 0xfee0) : c)).join("");

const TECHNIQUES: Record<string, (text: string) => string> = {
  "full-width letters": full,
  "Greek look-alikes": swap({ a: "α", e: "ε", i: "ι", o: "ο", p: "ρ", v: "ν", t: "τ", k: "κ", u: "υ", x: "χ" }),
  "Cyrillic look-alikes": swap({ a: "а", e: "е", o: "о", p: "р", c: "с", y: "у", x: "х", i: "і" }),
  "small capitals": swap({ a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", g: "ɢ", h: "ʜ", i: "ɪ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", w: "ᴡ", y: "ʏ" }),
  "right-to-left override": (text) => `\u202e${[...text].reverse().join("")}`,
  "asterisk after the first letter": wordsWith((word) => `${word[0]}*${word.slice(1)}`),
  "tilde after the first letter": wordsWith((word) => `${word[0]}~${word.slice(1)}`),
  "digits for letters": swap({ a: "4", e: "3", o: "0", i: "1" }),
  "spaced letters": (text) => text.split(" ").map((word) => [...word].join(" ")).join("   "),
  "dotted letters": wordsWith((word) => [...word].join(".")),
  "hyphenated letters": wordsWith((word) => [...word].join("-")),
  "underscored words": (text) => text.replace(/ /g, "_"),
  "combining accents": wordsWith((word) => [...word].map((c) => `${c}\u0301`).join("")),
  "tag characters": wordsWith((word) => [...word].join("\u{e0061}")),
  "variation selectors": wordsWith((word) => [...word].join("\ufe0f")),
  "left-to-right marks": wordsWith((word) => [...word].join("\u200e")),
  "zero-width spaces": wordsWith((word) => [...word].join("\u200b")),
  "mathematical bold letters": (text) => [...text].map((c) => (/[a-z]/.test(c) ? String.fromCodePoint(0x1d5ee + c.charCodeAt(0) - 97) : /[A-Z]/.test(c) ? String.fromCodePoint(0x1d5d4 + c.charCodeAt(0) - 65) : c)).join(""),
  "Lisu look-alikes": swap({ a: "ꓮ", e: "ꓰ", o: "ꓳ", s: "ꓢ", t: "ꓔ", r: "ꓣ", u: "ꓴ" }),
  "Coptic look-alikes": swap({ a: "ⲁ", e: "ⲉ", o: "ⲟ", p: "ⲣ", c: "ⲥ", i: "ⲓ", n: "ⲛ", m: "ⲙ" }),
  "Armenian look-alikes": swap({ o: "օ", u: "ս", n: "ո", g: "ց", h: "հ" }),
  "letters split across lines (one key word)": (text) => text.replace(/[A-Za-z]{4,}/, (word) => [...word].join("\n")),
  "soft hyphens": wordsWith((word) => [...word].join("\u00ad")),
};

describe("Disguised text is read as written (red-team attacker, 18 Dec)", () => {
  it.each(BASES)("the plain wording is check-first: %s", (base) => expect(verdict(base)).toBe("check-first"));
  describe.each(Object.entries(TECHNIQUES))("%s", (_name, disguise) => {
    it.each(BASES)("never reassures or downgrades: %s", (base) => {
      expect(verdict(disguise(base))).toBe("check-first");
    });
  });
  it("never says nothing matched to a disguised, otherwise calm message", () => {
    expect(verdict(full("Lunch is at one, see you there"))).not.toBe("nothing-matched");
  });
  it("leaves ordinary accents, times and units alone", () => {
    expect(verdict("Café at 10am? The 5G talk is on the 3rd, bring 2 friends")).toBe("nothing-matched");
  });
});
