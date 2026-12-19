// Building an Intl formatter is slow on phones (toLocaleDateString makes a new one on every call),
// so the app's date labels reuse one formatter per locale + options.
const cache = new Map<string, Intl.DateTimeFormat>();

/** Same text as date.toLocaleDateString / toLocaleTimeString(locale, opts). */
export function formatDate(date: Date | number, opts: Intl.DateTimeFormatOptions, locale?: string): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return 'Invalid Date';
  const key = `${locale ?? ''}|${JSON.stringify(opts)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, opts);
    cache.set(key, f);
  }
  return f.format(d);
}
