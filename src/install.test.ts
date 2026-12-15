import { describe, expect, it, vi } from 'vitest';
import { browserInstaller } from './install';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';

/** A window with its events and display mode; a navigator of the given browser. */
function browser({ userAgent = ANDROID, maxTouchPoints = 5, standalone = false, appleStandalone = false } = {}) {
  const win = Object.assign(new EventTarget(), {
    matchMedia: (query: string) => ({ matches: standalone && query.includes('standalone') }),
  });
  const nav = { userAgent, maxTouchPoints, ...(appleStandalone && { standalone: true }) };
  return { win, nav, installer: browserInstaller(win, nav) };
}

/** Chrome's beforeinstallprompt: its prompt() and the user's choice. */
function promptEvent(outcome: 'accepted' | 'dismissed') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn<() => Promise<void>>(async () => {}),
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  });
  return event;
}

describe('the offer to install (decision 77)', () => {
  it('has no way on a browser that offers none, until its prompt comes', () => {
    const { win, installer } = browser();
    const listener = vi.fn<(installed: boolean) => void>();
    installer.listen(listener);
    expect(installer.way()).toBeNull();
    const event = promptEvent('accepted');
    win.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true); // the browser's own mini-bar stays away: the app asks
    expect(installer.way()).toBe('prompt');
    expect(listener).toHaveBeenCalledWith(false);
  });

  it("shows the browser's prompt and tells the user's choice; the prompt is used once", async () => {
    const { win, installer } = browser();
    const event = promptEvent('accepted');
    win.dispatchEvent(event);
    await expect(installer.prompt()).resolves.toBe(true);
    expect(event.prompt).toHaveBeenCalled();
    expect(installer.way()).toBeNull();
    win.dispatchEvent(promptEvent('dismissed'));
    await expect(installer.prompt()).resolves.toBe(false);
  });

  it('tells when the app is installed', () => {
    const { win, installer } = browser();
    const listener = vi.fn<(installed: boolean) => void>();
    installer.listen(listener);
    win.dispatchEvent(promptEvent('accepted'));
    win.dispatchEvent(new Event('appinstalled'));
    expect(listener).toHaveBeenLastCalledWith(true);
    expect(installer.way()).toBeNull();
  });

  it('tells how on an iPhone and an iPad, whose Safari has no prompt', () => {
    expect(browser({ userAgent: IPHONE }).installer.way()).toBe('ios');
    expect(browser({ userAgent: MAC, maxTouchPoints: 5 }).installer.way()).toBe('ios'); // an iPad asks for the desktop site
    expect(browser({ userAgent: MAC, maxTouchPoints: 0 }).installer.way()).toBeNull();
  });

  it('offers nothing in the installed app', () => {
    const android = browser({ standalone: true });
    android.win.dispatchEvent(promptEvent('accepted'));
    expect(android.installer.way()).toBeNull();
    expect(browser({ userAgent: IPHONE, appleStandalone: true }).installer.way()).toBeNull();
  });
});
