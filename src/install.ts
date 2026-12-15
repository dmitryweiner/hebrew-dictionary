// The offer to install the app (plans/2026-12-15-user-feedback.md, decision
// 77): Chrome, Edge and Android's browsers send beforeinstallprompt, whose
// prompt() asks the user; Safari on an iPhone or iPad has none, so the app
// tells how (Поделиться → На экран «Домой»); other browsers, and the app
// opened from its icon, get no offer. The window and navigator are
// parameters, so tests fake them.

export type InstallWay = 'prompt' | 'ios';

export interface Installer {
  /** How the app can be installed now, or null. */
  way(): InstallWay | null;
  /** The browser's prompt, once per its event; true when the user accepts. */
  prompt(): Promise<boolean>;
  /** Called when the way changes: `installed` once the app is. */
  listen(listener: (installed: boolean) => void): void;
}

interface InstallWindow extends Pick<EventTarget, 'addEventListener'> {
  matchMedia(query: string): { matches: boolean };
}
interface InstallNavigator {
  userAgent: string;
  maxTouchPoints: number;
}

/** Chrome's BeforeInstallPromptEvent, which TypeScript's DOM types lack. */
interface PromptEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: string }>;
}
const isPromptEvent = (event: Event): event is PromptEvent =>
  'prompt' in event && typeof event.prompt === 'function' && 'userChoice' in event && event.userChoice instanceof Promise;

/** An iPhone, or an iPad, which asks for the desktop site as a Mac with a touch screen. */
const isApple = (nav: InstallNavigator) =>
  /iPhone|iPad|iPod/u.test(nav.userAgent) || (/Macintosh/u.test(nav.userAgent) && nav.maxTouchPoints > 1);

export function browserInstaller(win: InstallWindow, nav: InstallNavigator): Installer {
  // Safari's own flag of an app opened from the home screen.
  const standalone = win.matchMedia('(display-mode: standalone)').matches || ('standalone' in nav && nav.standalone === true);
  let event: PromptEvent | null = null;
  let installed = standalone;
  const listeners: ((installed: boolean) => void)[] = [];
  const notify = () => listeners.forEach((l) => l(installed));

  win.addEventListener('beforeinstallprompt', (e) => {
    if (!isPromptEvent(e)) return;
    e.preventDefault();
    event = e;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    installed = true;
    event = null;
    notify();
  });

  return {
    way: () => (installed ? null : event ? 'prompt' : isApple(nav) ? 'ios' : null),
    async prompt() {
      const shown = event;
      event = null;
      if (!shown) return false;
      await shown.prompt();
      const { outcome } = await shown.userChoice;
      return outcome === 'accepted';
    },
    listen(listener) {
      listeners.push(listener);
    },
  };
}

/** No way to install: the tests' default, and a browser without the API. */
export const noInstaller: Installer = { way: () => null, prompt: async () => false, listen: () => {} };
