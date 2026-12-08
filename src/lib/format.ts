export const number = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined
    ? 'Unknown'
    : new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n);
export const money = (minor: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(minor / 100);
export const date = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(value))
    : 'None within horizon';
