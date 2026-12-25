/** Only an on-device English voice may read course text: no network voice hears what a family is practising. */
export function localVoice(synth: SpeechSynthesis) {
  try {
    const local = synth.getVoices().filter((voice) => voice.localService === true);
    return local.find((voice) => voice.lang === "en-GB") ?? local.find((voice) => /^en(-|$)/i.test(voice.lang)) ?? null;
  } catch {
    return null;
  }
}
