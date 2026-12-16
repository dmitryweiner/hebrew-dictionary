// Hebrew speech through speechSynthesis (decision 40; after hebrew-verbs,
// which took it from misparim). Without a Hebrew voice the app keeps its 🔊
// buttons disabled and tells how to install one. The Hebrew voices are
// listed best first, and the best speaks unless the learner chose another
// (plans/2026-12-16-voice-settings.md, decisions 83–84): Apple's one Hebrew
// voice, Carmit, comes in a standard (compact) and a downloaded enhanced or
// premium quality, told apart by the voiceURI only.

/** The part of a SpeechSynthesisVoice the app reads. */
export type VoiceLike = Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'voiceURI'>;

/** The part of speechSynthesis the app uses; V is its voice type, U its utterance type. */
export interface Synth<V extends VoiceLike, U extends Utterance<V>> {
  getVoices(): V[];
  speak(utterance: U): void;
  cancel(): void;
  addEventListener(type: 'voiceschanged', listener: () => void): void;
  removeEventListener(type: 'voiceschanged', listener: () => void): void;
}

interface Utterance<V> {
  lang: string;
  voice: V | null;
  rate: number;
}

/** Best first: Apple's premium and enhanced, a natural (online) voice, an unknown one, Apple's compact. */
export type VoiceQuality = 'premium' | 'enhanced' | 'natural' | 'standard';
const RANK: Record<VoiceQuality | 'unknown', number> = { premium: 0, enhanced: 1, natural: 2, unknown: 3, standard: 4 };

export interface VoiceInfo {
  /** The voiceURI, or the name where a browser gives none: what the settings keep. */
  id: string;
  /** The name without a quality it repeats: «Carmit», not «Carmit (Enhanced)». */
  name: string;
  /** Null when neither the voiceURI nor the name tells it. */
  quality: VoiceQuality | null;
}

export interface Speaker {
  /** The Hebrew voices, best first. */
  voices(): VoiceInfo[];
  /** The voice that speaks: the chosen one while it is there, else the best; null without a Hebrew voice. */
  voice(): VoiceInfo | null;
  /** The voice to speak with by its id; null for the best. */
  choose(id: string | null): void;
  say(text: string): void;
  /** Calls `listener` when the voices change; returns a function that stops it. */
  watch(listener: () => void): () => void;
}

/** What the settings' «Послушать» says. */
export const VOICE_SAMPLE = 'שָׁלוֹם, מָה שְׁלוֹמְךָ?';

/** A little slower than the default, so a learner hears every vowel. */
const RATE = 0.9;

export function isHebrewVoice(voice: Pick<SpeechSynthesisVoice, 'lang'>): boolean {
  return /^(he|iw)([-_]|$)/iu.test(voice.lang);
}

const QUALITY_IN_NAME = /\s*\((enhanced|premium)\)\s*$/iu;

export function voiceInfo(voice: VoiceLike): VoiceInfo {
  const uri = voice.voiceURI.toLowerCase();
  const named = QUALITY_IN_NAME.exec(voice.name)?.[1]?.toLowerCase();
  const quality: VoiceQuality | null =
    uri.includes('.premium.') || named === 'premium'
      ? 'premium'
      : uri.includes('.enhanced.') || named === 'enhanced'
        ? 'enhanced'
        : /\b(natural|online)\b/iu.test(voice.name)
          ? 'natural'
          : uri.includes('.compact.')
            ? 'standard'
            : null;
  return { id: voice.voiceURI || voice.name, name: voice.name.replace(QUALITY_IN_NAME, ''), quality };
}

/** Only Apple's standard voice is there: a better one can be downloaded (decision 85). */
export const onlyStandard = (voices: VoiceInfo[]): boolean => voices.length > 0 && voices.every((v) => v.quality === 'standard');

export function createSpeaker<V extends VoiceLike, U extends Utterance<V>>(
  synth: Synth<V, U> | null,
  utterance: (text: string) => U,
): Speaker {
  let chosen: string | null = null;
  // The sort is stable: voices of one quality keep the system's order.
  const hebrew = () =>
    (synth?.getVoices().filter(isHebrewVoice) ?? [])
      .map((voice) => ({ voice, info: voiceInfo(voice) }))
      .toSorted((a, b) => RANK[a.info.quality ?? 'unknown'] - RANK[b.info.quality ?? 'unknown']);
  const current = () => {
    const voices = hebrew();
    return voices.find((v) => v.info.id === chosen) ?? voices[0] ?? null;
  };
  return {
    voices: () => hebrew().map((v) => v.info),
    voice: () => current()?.info ?? null,
    choose(id) {
      chosen = id;
    },
    say(text) {
      const voice = current()?.voice;
      if (!synth || !voice) return;
      synth.cancel();
      const u = utterance(text);
      u.lang = voice.lang;
      u.voice = voice;
      u.rate = RATE;
      synth.speak(u);
    },
    watch(listener) {
      synth?.addEventListener('voiceschanged', listener);
      return () => synth?.removeEventListener('voiceschanged', listener);
    },
  };
}

/** The browser's speech, or a speaker without voices where there is no speechSynthesis. */
export function browserSpeaker(): Speaker {
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  return createSpeaker(supported ? window.speechSynthesis : null, (text) => new SpeechSynthesisUtterance(text));
}
