/**
 * Every interface text. The app is Russian only (no i18n, see AGENTS.md);
 * index.html repeats the few texts shown before the script runs, and a test
 * keeps them equal.
 */
export const texts = {
  title: 'Словарь иврита',
  description: 'Частотный словарь иврита: десять тысяч самых частых слов с формами, примерами и играми.',
  source: 'Исходный код',
  /** The footer's link to the about page. */
  aboutLink: 'Источники и лицензии',
  settingsLink: 'Настройки',
  loading: 'Загрузка…',
  tabs: { dictionary: 'Словарь', cards: 'Карточки', games: 'Игры', menorah: 'Биньяны' },
  /** The dictionary file, downloaded by the user's own click (decision 3). */
  db: {
    missing: 'Словарь ещё не скачан',
    size: '{words}, файл {size}',
    explain: 'Словарь скачивается один раз и потом работает без интернета.',
    download: 'Скачать',
    progress: 'Скачано {done} из {size}',
    failed: 'Не удалось скачать словарь. Проверьте интернет и попробуйте ещё раз.',
    retry: 'Попробовать ещё раз',
    outdated: 'Вышла новая версия словаря · {size}',
    update: 'Обновить',
    readFailed: 'Скачанный словарь не читается. Скачайте его заново.',
  },
  search: {
    label: 'Поиск по словарю',
    placeholder: 'Слово, перевод или корень',
    hint: 'Ищите слово на иврите (в любой форме, без огласовок), по-русски или по корню: כתב, כ־ת־ב.',
  },
  soon: 'Этот раздел появится скоро.',
  settings: {
    title: 'Настройки',
    translit: 'Транслитерация кириллицей под словами на иврите',
    db: 'Словарь',
    dbInfo: '{words} на этом устройстве.',
    dbMissing: 'Словарь не скачан.',
    remove: 'Удалить словарь',
    removeAsk: 'Удалить скачанный словарь? Его можно будет скачать снова.',
    confirm: 'Удалить',
    cancel: 'Отмена',
    about: 'Источники и лицензии',
  },
  about: {
    title: 'О приложении',
    intro:
      'Частотный словарь современного иврита для русскоязычных: самые частые слова субтитров с огласовками, формами, примерами и играми.',
    offline:
      'Скачанный словарь работает без интернета, приложение можно установить на телефон. Карточки и прогресс хранятся только в этом браузере.',
    version: 'Версия {version} от {date}',
    license: 'Код — GPL-3.0-or-later, данные словаря — CC BY-SA 4.0.',
  },
  /** Russian plural forms: one, few, many (1 слово, 2 слова, 5 слов). */
  words: ['слово', 'слова', 'слов'],
  units: { kb: 'КБ', mb: 'МБ' },
};

/** Replaces {name} placeholders; unknown ones stay as they are. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/gu, (whole, name: string) => (name in values ? String(values[name]) : whole));
}

const NUMBER = new Intl.NumberFormat('ru-RU');

/** A count with its noun in the right Russian form: «10 000 слов», «1 слово», «22 слова». */
export function counted(n: number, [one, few, many]: readonly string[]): string {
  const tens = n % 100;
  const units = n % 10;
  const noun = tens >= 11 && tens <= 14 ? many : units === 1 ? one : units >= 2 && units <= 4 ? few : many;
  return `${NUMBER.format(n)} ${noun}`;
}

const DECIMAL = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

/** A file size in КБ or МБ: «840 КБ», «4,8 МБ». */
export function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ${texts.units.kb}`;
  return `${DECIMAL.format(bytes / 1024 / 1024)} ${texts.units.mb}`;
}
