import { describe, expect, it, vi } from 'vitest';
import { createSpeaker, isHebrewVoice, onlyStandard, voiceInfo, type Synth } from './speech';
import { fakeSynth, fakeUtterance, type FakeUtterance, type FakeVoice } from './fake-speech';

const hebrewVoices = (voices: FakeVoice[]) => createSpeaker(fakeSynth(voices), fakeUtterance).voices();
const carmit = (quality: string): FakeVoice => ({ lang: 'he-IL', name: 'Carmit', voiceURI: `com.apple.voice.${quality}.he-IL.Carmit` });

describe('speech', () => {
  it('knows a Hebrew voice by its language, old code iw included', () => {
    expect(['he-IL', 'he', 'iw_IL', 'HE-il'].every((lang) => isHebrewVoice({ lang }))).toBe(true);
    expect(['en-US', 'hr-HR', 'hev'].some((lang) => isHebrewVoice({ lang }))).toBe(false);
  });

  it("tells a voice's quality by Apple's voiceURI or a natural voice's name", () => {
    expect(voiceInfo(carmit('compact'))).toEqual({ id: 'com.apple.voice.compact.he-IL.Carmit', name: 'Carmit', quality: 'standard' });
    expect(voiceInfo(carmit('enhanced')).quality).toBe('enhanced');
    expect(voiceInfo(carmit('premium')).quality).toBe('premium');
    expect(voiceInfo({ lang: 'he-IL', name: 'Microsoft Hila Online (Natural) - Hebrew (Israel)', voiceURI: 'x' }).quality).toBe('natural');
    expect(voiceInfo({ lang: 'he-IL', name: 'Microsoft Asaf - Hebrew (Israel)', voiceURI: 'y' }).quality).toBeNull();
  });

  it('drops the quality a name repeats, and falls back to the name without a voiceURI', () => {
    expect(voiceInfo({ lang: 'he-IL', name: 'Carmit (Enhanced)', voiceURI: 'com.apple.voice.enhanced.he-IL.Carmit' }).name).toBe('Carmit');
    expect(voiceInfo({ lang: 'he-IL', name: 'Carmit (Premium)', voiceURI: '' })).toEqual({
      id: 'Carmit (Premium)',
      name: 'Carmit',
      quality: 'premium',
    });
  });

  it('says a text with the Hebrew voice, stopping what it was saying', () => {
    const synth = fakeSynth([{ lang: 'en-US', name: 'Samantha', voiceURI: 's' }, carmit('compact')]);
    const speaker = createSpeaker(synth satisfies Synth<FakeVoice, FakeUtterance>, fakeUtterance);
    expect(speaker.voice()?.name).toBe('Carmit');
    speaker.say('שָׁלוֹם');
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]).toMatchObject({ text: 'שָׁלוֹם', lang: 'he-IL', voice: synth.voices[1] });
  });

  it('lists the Hebrew voices best first and speaks with the best unless one is chosen (decisions 83–84)', () => {
    const asaf = { lang: 'he-IL', name: 'Asaf', voiceURI: 'asaf' };
    const synth = fakeSynth([carmit('compact'), asaf, carmit('enhanced'), { lang: 'en-US', name: 'Alex', voiceURI: 'a' }]);
    const speaker = createSpeaker(synth, fakeUtterance);
    expect(speaker.voices().map((v) => [v.name, v.quality])).toEqual([
      ['Carmit', 'enhanced'],
      ['Asaf', null],
      ['Carmit', 'standard'],
    ]);
    expect(speaker.voice()?.quality).toBe('enhanced');
    speaker.choose('asaf');
    expect(speaker.voice()?.name).toBe('Asaf');
    speaker.say('שָׁלוֹם');
    expect(synth.spoken[0]?.voice).toBe(asaf);
    speaker.choose('gone');
    expect(speaker.voice()?.quality).toBe('enhanced');
    speaker.choose(null);
    expect(speaker.voice()?.quality).toBe('enhanced');
  });

  it('knows when only a standard voice is there, so a better one can be downloaded (decision 85)', () => {
    expect(onlyStandard(hebrewVoices([carmit('compact')]))).toBe(true);
    expect(onlyStandard(hebrewVoices([carmit('compact'), carmit('enhanced')]))).toBe(false);
    expect(onlyStandard(hebrewVoices([{ lang: 'he-IL', name: 'Asaf', voiceURI: 'asaf' }]))).toBe(false);
    expect(onlyStandard([])).toBe(false);
  });

  it('stays silent without a Hebrew voice or without speech at all', () => {
    const synth = fakeSynth([{ lang: 'en-US', name: 'Samantha', voiceURI: 's' }]);
    const speaker = createSpeaker(synth, fakeUtterance);
    expect(speaker.voice()).toBeNull();
    expect(speaker.voices()).toEqual([]);
    speaker.say('שָׁלוֹם');
    expect(synth.spoken).toEqual([]);
    expect(createSpeaker(null, fakeUtterance).voice()).toBeNull();
  });

  it('reports voices that load later (Chrome loads them after the page)', () => {
    const synth = fakeSynth([]);
    const speaker = createSpeaker(synth, fakeUtterance);
    const changed = vi.fn<() => void>();
    const stop = speaker.watch(changed);
    synth.voices.push(carmit('compact'));
    synth.fire();
    expect(changed).toHaveBeenCalledOnce();
    expect(speaker.voice()?.name).toBe('Carmit');
    stop();
    expect(synth.listeners.size).toBe(0);
  });
});
