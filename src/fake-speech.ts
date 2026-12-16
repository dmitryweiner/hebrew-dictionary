// Fakes of speechSynthesis for the tests (src/speech.test.ts in node, the
// jsdom tests through src/testing.ts): voices a test sets and changes, the
// utterances spoken.

import { vi } from 'vitest';
import { createSpeaker, type Speaker, type VoiceLike } from './speech';

export type FakeVoice = VoiceLike;

export interface FakeUtterance {
  text: string;
  lang: string;
  voice: FakeVoice | null;
  rate: number;
}

export const fakeUtterance = (text: string): FakeUtterance => ({ text, lang: '', voice: null, rate: 1 });

/** A speechSynthesis with these voices; `fire` tells the listeners they changed. */
export function fakeSynth(voices: FakeVoice[]) {
  const listeners = new Set<() => void>();
  const synth = {
    voices: [...voices],
    spoken: [] as FakeUtterance[],
    getVoices: () => synth.voices,
    speak: (u: FakeUtterance) => synth.spoken.push(u),
    cancel: vi.fn<() => void>(),
    addEventListener: (_: 'voiceschanged', l: () => void) => listeners.add(l),
    removeEventListener: (_: 'voiceschanged', l: () => void) => listeners.delete(l),
    fire: () => listeners.forEach((l) => l()),
    listeners,
  };
  return synth;
}

/** A voice name is one Hebrew voice of unknown quality; null is none. */
type Voices = FakeVoice[] | string | null;
const voicesOf = (voices: Voices): FakeVoice[] =>
  voices === null ? [] : typeof voices === 'string' ? [{ lang: 'he-IL', name: voices, voiceURI: voices }] : voices;

/** The app's real speaker on a fake speechSynthesis; `say` records the texts, `voices()` changes them and tells the listeners. */
export function fakeSpeaker(voices: Voices = 'Carmit') {
  const synth = fakeSynth(voicesOf(voices));
  const real = createSpeaker(synth, fakeUtterance);
  const say = vi.fn<(text: string) => void>((text) => real.say(text));
  const speaker: Speaker = { ...real, say };
  return {
    speaker,
    say,
    synth,
    voices(next: Voices) {
      synth.voices = voicesOf(next);
      synth.fire();
    },
  };
}
