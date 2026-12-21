import { ENGLISH_WORDS } from "./english-words.generated";
import { id, validDay, versionTag } from "../../../contracts/primitives";
import type { ScamAnalysisResult, ScamMatch } from "../../../contracts/scam-analysis";
import { compileRules, hasCurrentAdvice, type AdvicePack, type RulePack } from "./bundle";
import { findHits, prepareMatchText } from "./matching";

export const MAX_INPUT_CHARACTERS = 8_000;
const MAX_MATCHES = 80; // Shared result contract limit.
const MAX_RUN_MS = 75;
const ENGINE_VERSION = "1.0.0";
const TIMEOUT = Symbol("request-check-timeout");
const CANCELLED = Symbol("request-check-cancelled");

export interface RequestAnalysisOptions {
  /** The caller assigns an ephemeral ID independent of the submitted text. */
  runId: string;
  /** Publication date checks use the caller's current ISO calendar date. */
  today: string;
  /** Language declaration from the caller. The default is the English prototype. */
  language?: string;
  signal?: Pick<AbortSignal, "aborted">;
  /** Monotonic clock, injectable for deterministic timeout tests. */
  now?: () => number;
}

const OTHER_LATIN = /\b(?:el|la|los|las|que|por|para|con|una|necesito|ahora|mismo|der|die|das|und|ich|nicht|bitte|den|du|mir|schick|gerade|ist|ein|il|che|per|non|sono|della|ciao|puoi|mi|nie|jest|się|proszę|czy|dla|na|je|pas|vous|nous|les|des|merci|est|une|por favor|obrigado|você|soy|tu|hijo|perdí|teléfono|envíame|libras|favor|hola|ihr|paket|wartet|bezahlen|sie|gebühr|mamma|ho|perso|telefono|mandami|euro|subito|czesc|mamo|moj|nowy|zrob|przelew|funtow|bonjour|maman|c'est|mon|nouveau|numéro|peux|m'envoyer|livres|mes|ton)\b/giu;
const ENGLISH = /\b(?:the|and|you|your|to|is|are|of|for|it|in|on|please|with|this|that|me|my|have|can|will|send|just|not)\b/giu;
/** Latin-script text that is plainly not English: the checker's rules only read English, so it never says "nothing matched". */
const FUNCTION_WORDS = new Set(("the a an and or but so if of to in on at by for with from as is are was were be been am it its this that these those i me my we us our you your u ur r he she they them his her their there here what who how when where why which " +
  "not no yes do does did dont cant wont im ive ill id youre theyre thats whats have has had will would can could should may might must just now then than too very please pls plz hi hey hello thanks thank also about after before again all any more some one two get got go going come back out up down over into only own same such through under while no nor").split(" "));
/** English-positive: a message of six or more words in which few words are common English function words is not read as English. */
function lowOnEnglish(input: string): boolean {
  // Addresses and file names are left out word by word: a split, not a backtracking pattern, so a long run with no
  // spaces stays linear (Neon review, PR 312 finding 11).
  const words = input.split(/\s+/).filter((token) => !/[/\\:@]|\w\.\w/.test(token)).join(" ").toLowerCase().replace(/[’‘ʼ]/g, "'").match(/\p{L}+(?:'\p{L}+)?/gu) ?? [];
  if (words.length < 6) return false;
  const known = (word: string) => FUNCTION_WORDS.has(word.replace(/'/g, "")) || FUNCTION_WORDS.has(word.split("'")[0]) || ENGLISH_WORDS.has(word);
  return words.filter(known).length / words.length < 0.4;
}
export function looksNotEnglish(input: string): boolean {
  if (lowOnEnglish(input)) return true;
  const other = input.match(OTHER_LATIN)?.length ?? 0;
  const english = input.match(ENGLISH)?.length ?? 0;
  return (other >= 3 || (other >= 2 && /[áéíóúñüöäßàèìòùçłąęś]/iu.test(input))) && other >= english * 2;
}

function inputIssue(input: unknown, language = "en"): string | null {
  if (typeof input !== "string" || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(input)) {
    return "unsupported-format";
  }
  if (!input.trim()) return "empty-input";
  if (!/^en(?:-[a-z0-9]{2,8})*$/i.test(language)) return "unsupported-language";
  if (/\p{L}/u.test(input) && !/\p{Script=Latin}/u.test(input)) return "unsupported-language";
  if (looksNotEnglish(input)) return "unsupported-language";
  return null;
}

/** The production caller supplies a versioned release from the publication layer. */
export function createRequestAnalyser(
  rules: RulePack,
  advice: AdvicePack,
  mode: "published" | "development" = "published",
) {
  let compiled: ReturnType<typeof compileRules> = null;
  try {
    compiled = compileRules(rules, advice, mode);
  } catch {
    // Malformed static bundle. The run returns a closed result without echoing it.
  }
  const ruleVersion = versionTag(rules.version) ? rules.version : "unavailable";
  const contentVersion = versionTag(advice.version) ? advice.version : "unavailable";

  return function analyse(input: unknown, options: RequestAnalysisOptions): ScamAnalysisResult {
    const versions = {
      runId: id(options.runId) ? options.runId : "invalid-run",
      engineVersion: ENGINE_VERSION,
      ruleVersion,
      contentVersion,
    };
    const fail = (processing: Exclude<ScamAnalysisResult["processing"], "complete">, reason: string): ScamAnalysisResult => ({
      ...versions, state: "could-not-analyse", coverage: processing === "unsupported" ? "unsupported" : "partial",
      processing, matches: [], actionIds: [], uncertaintyReasons: [reason],
    });
    try {
      const now = options.now ?? (() => performance.now());
      const started = now();
      const checkpoint = () => {
        if (options.signal?.aborted) throw CANCELLED;
        if (now() - started >= MAX_RUN_MS) throw TIMEOUT;
      };
      checkpoint();
      if (!compiled || !validDay(options.today) || !id(options.runId)) {
        return fail("error", "analysis-configuration-unavailable");
      }
      if (typeof input === "string" && input.length > MAX_INPUT_CHARACTERS * 2) {
        return fail("unsupported", "input-too-long");
      }
      if (typeof input === "string") {
        let characters = 0;
        for (const _ of input) {
          if (++characters > MAX_INPUT_CHARACTERS) return fail("unsupported", "input-too-long");
          if (characters % 256 === 0) checkpoint();
        }
      }
      const issue = inputIssue(input, options.language);
      if (typeof input !== "string" || issue) return fail("unsupported", issue ?? "unsupported-format");

      const prepared = prepareMatchText(input);
      checkpoint();
      if (!/\p{L}/u.test(prepared.text)) return fail("unsupported", "insufficient-context");
      const hits = findHits(prepared.text, compiled, checkpoint, MAX_MATCHES);
      if (hits === null) return fail("error", "match-limit-reached");

      const matches: ScamMatch[] = [];
      for (const hit of hits) {
        if (!hasCurrentAdvice(hit.rule, options.today, mode)) return fail("error", "current-guidance-unavailable");
        matches.push({
          start: hit.start, end: hit.end, ruleId: hit.rule.id,
          explanationId: hit.rule.explanationId, verificationActionId: hit.rule.actionId,
        });
      }
      const mixedScript = /(?=\p{L})(?!\p{Script=Latin})./u.test(prepared.text);
      checkpoint();
      const uncertaintyReasons = [matches.length ? "sender-and-context-unknown" : "outside-patterns-possible"];
      if (prepared.redacted) uncertaintyReasons.push("redacted-content");
      if (mixedScript) uncertaintyReasons.push("mixed-script");
      return {
        ...versions, state: matches.length ? "requests-to-check" : "no-supported-request-identified",
        coverage: prepared.redacted || mixedScript ? "partial" : "complete", processing: "complete",
        matches, uncertaintyReasons, actionIds: [...new Set(matches.map((match) => match.verificationActionId))],
      };
    } catch (error) {
      if (error === CANCELLED) return fail("cancelled", "analysis-cancelled");
      if (error === TIMEOUT) return fail("timeout", "analysis-timeout");
      return fail("error", "analysis-failed");
    }
  };
}
