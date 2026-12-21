import { findLinks } from "./links";

/**
 * Reads a message the way a person would, before any rule looks at it: look-alike letters, full-width letters,
 * digits for letters ("c0d3"), dots, underscores and spaces between letters, and hidden characters are all removed.
 * Web addresses are left alone (apart from defanged "hxxps" and "[.]"), so tricks inside a link are still reported.
 */
const CONFUSABLES: Record<string, string> = {
  а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", і: "i", ј: "j", ѕ: "s", ԁ: "d", һ: "h", ԛ: "q", ԝ: "w", к: "k", м: "m", т: "t", н: "h", в: "b", ё: "e", ь: "b", ґ: "r", ӏ: "l",
  А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", Х: "X", У: "Y", І: "I", Ј: "J", Ѕ: "S",
  // Rare scripts that carry Latin look-alikes: Lisu, Coptic, Armenian.
  ꓮ: "A", ꓐ: "B", ꓚ: "C", ꓓ: "D", ꓰ: "E", ꓝ: "F", ꓖ: "G", ꓧ: "H", ꓲ: "I", ꓙ: "J", ꓗ: "K", ꓡ: "L", ꓟ: "M", ꓠ: "N", ꓳ: "O", ꓑ: "P", ꓢ: "S", ꓣ: "R", ꓔ: "T", ꓴ: "U", ꓦ: "V", ꓪ: "W", ꓫ: "X", ꓬ: "Y", ꓜ: "Z", ꓒ: "D", ꓤ: "Z", ꓩ: "F", ꓕ: "T", ⳙ: "u", ⳡ: "u",
  ⲁ: "a", ⲃ: "b", ⲉ: "e", ⲏ: "h", ⲓ: "i", ⲕ: "k", ⲙ: "m", ⲛ: "n", ⲟ: "o", ⲣ: "p", ⲥ: "c", ⲧ: "t", ⲩ: "y", ⲭ: "x", Ⲁ: "A", Ⲃ: "B", Ⲉ: "E", Ⲏ: "H", Ⲓ: "I", Ⲕ: "K", Ⲙ: "M", Ⲛ: "N", Ⲟ: "O", Ⲣ: "P", Ⲥ: "C", Ⲧ: "T", Ⲩ: "Y", Ⲭ: "X",
  օ: "o", ս: "u", ո: "n", ց: "g", հ: "h", ք: "p", վ: "v", ա: "w", ռ: "n", ɡ: "g",
  ι: "i", α: "a", ε: "e", ο: "o", ρ: "p", ν: "v", τ: "t", κ: "k", υ: "u", χ: "x", Α: "A", Β: "B", Ε: "E", Ι: "I", Κ: "K", Μ: "M", Ν: "N", Ο: "O", Ρ: "P", Τ: "T", Χ: "X", Υ: "Y", Ζ: "Z",
};
const INVISIBLE = /[\u200b-\u200f\u2060\ufeff\u00ad\u202a-\u202d\u202f\u2066-\u2069\ufe00-\ufe0f\u{e0000}-\u{e007f}\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u3164\uffa0]/gu;
const SMALL_CAPS: Record<string, string> = { "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ꜰ": "f", "ɢ": "g", "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k", "ʟ": "l", "ᴍ": "m", "ɴ": "n", "ᴏ": "o", "ᴘ": "p", "ǫ": "q", "ʀ": "r", "ꜱ": "s", "ᴛ": "t", "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "ʏ": "y", "ᴢ": "z" };
/** Characters that have no business inside ordinary Latin text and are used to slip past checks. */
// A variation selector after an emoji ("❤️") is how phones send emoji, so only one after a letter counts (Neon review,
// PR 312 finding 9). An invisible character between two letters ("s\u200bend") is a disguise (finding 4).
const DISGUISE = /[\u0370-\u03ff\u0400-\u04ff\u0530-\u058f\u2c80-\u2cff\ua4d0-\ua4ff\uff21-\uff5a\u1d00-\u1d7f\ua730-\ua7ff\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]|[A-Za-z][\u0300-\u036f\ufe00-\ufe0f]|(?<=[A-Za-z])[\u200b-\u200f\u2060\ufeff\u034f]+(?=[A-Za-z])/gu;
/** Look-alike characters sitting inside otherwise Latin words: a word that mixes scripts is a disguise, not a language. */
export function mixedScriptWords(input: string): number {
  return (input.match(/\S+/g) ?? []).filter((word) => /[A-Za-z]/.test(word) && /[\u0370-\u03ff\u0400-\u04ff\u0530-\u058f\u2c80-\u2cff\ua4d0-\ua4ff\uff21-\uff5a\u1d00-\u1d7f\ua730-\ua7ff]/u.test(word)).length;
}
/** How many disguise characters a message holds, when most of its letters are Latin. */
export function disguiseCount(input: string): number {
  if (typeof input !== "string") return 0;
  const found = input.match(DISGUISE)?.length ?? 0;
  if (!found) return 0;
  const letters = input.match(/\p{L}/gu)?.length ?? 0;
  const latin = input.match(/[A-Za-z]/g)?.length ?? 0;
  return latin >= letters / 3 || found >= 3 ? found : 0;
}
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };
const NOT_LEET = /^\d+(?:st|nd|rd|th|am|pm|g|gb|mb|kb|kg|km|mph|p|k|m|x|s|hrs?|mins?|d|h)$/i;
const TLD_ENDING = /\.(?:com|net|org|uk|io|me|app|info|co|gov|edu|xyz|top|online)$/i;

// Use the link checker's domain rules before folding accents or look-alikes into a different host.
// A slash or colon alone is not an address ("send/share", "mum/dad"): it needs a scheme, "www.", or a dot before it
// (Neon review, PR 312 finding 4), so hidden characters in slash-joined words are still read.
const dotBeforeSlash = (token: string) => {
  const at = token.search(/[/\\:]/);
  return at > 0 && /[.。．｡]/u.test(token.slice(0, at));
};
const isLinkLike = (token: string) => /^[^\p{L}\p{N}]*(?:[a-z][a-z0-9+.-]*:\/\/|(?:mailto|data|javascript|tel|sms):)|^[^\p{L}\p{N}]*www\.|@\p{L}+\./iu.test(token)
  || dotBeforeSlash(token) || (/[.。．｡]/u.test(token) && findLinks(token).length > 0);

function readToken(token: string): string {
  let t = token.normalize("NFD").replace(/([A-Za-z])[\u0300-\u036f]+/g, "$1").normalize("NFKC").replace(INVISIBLE, "").replace(/[ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡʏᴢ]/g, (c) => SMALL_CAPS[c] ?? c);
  // Accents piled on plain letters ("sẹ̈nd"): drop them from letters that are plain Latin.
  t = t.replace(/([A-Za-z])[\u0300-\u036f]+/g, "$1");
  if (/\p{Script=Latin}/u.test(t) && /[\u0370-\u03ff\u0400-\u04ff\u0530-\u058f\u2c80-\u2cff\ua4d0-\ua4ff]/u.test(t)) t = t.replace(/[\u0370-\u03ff\u0400-\u04ff\u0530-\u058f\u2c80-\u2cff\ua4d0-\ua4ff]/gu, (c) => CONFUSABLES[c] ?? c);
  return t;
}

export function readAsWritten(input: string): string {
  if (typeof input !== "string") return input;
  let text = input.replace(/\bhxxp(s?):/gi, "http$1:").replace(/\[\.\]|\(\.\)/g, ".").replace(/\bo\.t\.p\b/gi, "otp");
  // Right-to-left override: the text after it is shown reversed, so read it the way it is shown.
  text = text.replace(/\u202e([^\u202c\u2069]*)(?:\u202c|\u2069)?/gu, (_m, run: string) => [...run].reverse().join(""));
  // Spaced-out letters: "c o d e".
  if (/(?<![\p{L}\p{N}])(?:\p{L}[ \n]){3,}\p{L}(?![\p{L}\p{N}])/u.test(text)) {
    // Once one word is spelled out letter by letter, shorter runs ("m e") are too, and wide gaps are word breaks.
    text = text.replace(/(?<![\p{L}\p{N}'])(?:[\p{L}'][ \n]){1,}\p{L}(?![\p{L}\p{N}])/gu, (run) => run.replace(/[ \n]/g, "")).replace(/ {2,}/g, " ");
  }
  // Word by word, leaving anything that is, or sits inside, a web address as written.
  text = text.replace(/\S+/g, (token) => {
    if (isLinkLike(token)) return token;
    let t = readToken(token);
    // "s.e.n.d", "c-o-d-e", "s*e*n*d": single letters joined by a separator.
    if (/^\p{L}(?:[._\-*~]\p{L}){2,}[.,!?:;]*$/u.test(t)) t = t.replace(/(?<=\p{L})[._\-*~](?=\p{L})/gu, "");
    // "send_the_code_now": underscores are spaces.
    else if (/\p{L}_\p{L}/u.test(t) && !/[\p{L}\p{N}]\.[\p{L}\p{N}]/u.test(t)) t = t.replace(/_+/g, " ");
    // "don't/tell your mum/dad, meet/me": a slash between words is a word break (same length, so offsets hold).
    t = t.replace(/(?<=\p{L})\/(?=\p{L})/gu, " ");
    // "s*end c*ode", "s~end": a stray mark right after a word's first letter.
    if (/^\p{L}[*~]\p{L}{2,}[.,!?:;]*$/u.test(t)) t = t.replace(/[*~]/g, "");
    return t;
  });
  // "Se.nd me th.e 6-di.git co.de": only join whole ASCII words, never part of an internationalised host.
  const dottedWord = /(?<=(?:^|\s)(?:\d+-)?)[a-zA-Z]+(?:\.[a-zA-Z]+)+(?=[.,!?:;]*(?:\s|$))/g;
  const dotted = new Set(text.match(dottedWord)?.filter((word) => !/^www\./i.test(word) && !TLD_ENDING.test(word) && word.split(".").some((part) => part.length <= 2)) ?? []);
  if (dotted.size >= 2) {
    // "Se.nd" and "co.de" look like addresses too. Only join them inside a code request.
    // Pad the trial reading so its phrase offsets still point into the original text.
    const trial = text.replace(dottedWord, (word) => word.replace(/\./g, "").padEnd(word.length));
    const requests = [...trial.matchAll(/\b(?:please\s+)?(?:send|give|tell|read|share|enter)\s+(?:(?:me|us|the|your|a)\s+)*(?:\d+-digit\s+)?(?:codes?|pin|otp)\b(?:\s+please)?/gi)];
    text = text.replace(dottedWord, (word, offset: number) => {
      if (!dotted.has(word)) return word;
      if (isLinkLike(word) && !requests.some((match) => offset >= match.index && offset < match.index + match[0].length)) return word;
      return word.replace(/\./g, "");
    });
  }
  // Digits for letters: only when at least two words in the message are spelled that way, so "10am" and "5G" are untouched.
  const leetWords = text.match(/\p{L}[0-9@$]+\p{L}|(?<![\p{L}\p{N}])[0-9]\p{L}{2,}(?![\p{L}\p{N}])|(?<=\p{L}{2})0(?![\p{L}\p{N}])/gu) ?? [];
  if (leetWords.length >= 2) {
    text = text.replace(/\S+/g, (token) => {
      if (isLinkLike(token) || !/\p{L}/u.test(token) || !/[0-9@$]/.test(token) || NOT_LEET.test(token.replace(/[^\p{L}\p{N}]/gu, ""))) return token;
      return token.replace(/[0134578@$]/g, (c) => LEET[c] ?? c);
    });
  }
  return text;
}
