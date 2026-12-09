export const number = (n: number | null | undefined, digits = 0, locale = 'en-IN') =>
  n === null || n === undefined
    ? 'Unknown'
    : new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n);
export const money = (minor: number, locale = 'en-IN') =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(minor / 100);
export const date = (value: string | null | undefined, locale = 'en-IN') =>
  value
    ? new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(value))
    : 'None within horizon';
