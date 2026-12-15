// The app's addresses: on GitHub the source code, the issues, and a new
// issue with its title and text filled in (decision 60); the author's mail
// and a letter with its subject and text (decision 76).

export const REPO = 'https://github.com/dmitryweiner/hebrew-dictionary';
export const ISSUES = `${REPO}/issues`;

/** The page of a new issue with its title and body filled in. */
export const newIssue = (title: string, body: string): string => `${ISSUES}/new?${new URLSearchParams({ title, body }).toString()}`;

export const MAIL = 'dmitry.weiner@gmail.com';

/** A letter to the author with its subject and body filled in: spaces as %20, which a mail client reads (+ it does not). */
export const newLetter = (subject: string, body: string): string =>
  `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
