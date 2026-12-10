// The app's addresses on GitHub: the source code, the issues, and a new
// issue with its title and text filled in (decision 60).

export const REPO = 'https://github.com/dmitryweiner/hebrew-dictionary';
export const ISSUES = `${REPO}/issues`;

/** The page of a new issue with its title and body filled in. */
export const newIssue = (title: string, body: string): string => `${ISSUES}/new?${new URLSearchParams({ title, body }).toString()}`;
