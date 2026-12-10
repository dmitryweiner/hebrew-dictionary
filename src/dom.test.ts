// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { withHebrew } from './dom';

const runs = (text: string) =>
  withHebrew(text).map((part) => (typeof part === 'string' ? part : part instanceof HTMLElement ? `[${part.textContent}]` : ''));

describe('withHebrew', () => {
  it('isolates each Hebrew run of a Russian text', () => {
    expect(runs('мн. ч. — יְלָדִים от יֶלֶד.')).toEqual(['мн. ч. — ', '[יְלָדִים]', ' от ', '[יֶלֶד]', '.']);
  });

  it('keeps a phrase of Hebrew words one run, so it reads right to left', () => {
    expect(runs('с שֶׁלִּי: הַסֵּפֶר שֶׁלִּי — «моя книга»')).toEqual(['с ', '[שֶׁלִּי]', ': ', '[הַסֵּפֶר שֶׁלִּי]', ' — «моя книга»']);
  });
});
