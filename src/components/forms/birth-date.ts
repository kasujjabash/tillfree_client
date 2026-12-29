/** A date of birth is "YYYY-MM-DD", or "YYYY" when only the age is known. */
const pad = (n: number) => String(n).padStart(2, "0");

export const OLDEST = 120;
export const toIso = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;
export const todayIso = () => toIso(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
export const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

/** Full years today; from a year alone it can be one too many. */
export function ageFrom(value: string): number {
  const [year, month = 1, day = 1] = value.split("-").map(Number);
  const now = new Date();
  const before = now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  return now.getFullYear() - year - (before ? 1 : 0);
}

/** What is wrong with it, or undefined. */
export function checkBirthDate(value: string): string | undefined {
  const [year, month, day] = value.split("-").map(Number);
  const thisYear = new Date().getFullYear();
  if (/^\d{4}$/.test(value)) return year > thisYear || year < thisYear - OLDEST ? `Enter an age from 0 to ${OLDEST}.` : undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter the day, month and full year, e.g. 4 March 1990.";
  if (month < 1 || month > 12 || day < 1 || day > daysIn(year, month)) return "That day doesn't exist. Check the day and month.";
  if (value > todayIso()) return "The date of birth can't be in the future.";
  if (year < thisYear - OLDEST) return "Check the year of birth.";
}
