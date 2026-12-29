import { DEFAULT_LOCALE, isLocale } from "@kidlearn/i18n";

export function formatRelative(date: Date, locale: string, now: Date): string {
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" });

  const diffMs = date.getTime() - now.getTime();
  const absMs = Math.abs(diffMs);

  if (absMs < MINUTE_MS) return relative.format(0, "second");
  if (absMs < HOUR_MS) {
    return relative.format(Math.trunc(diffMs / MINUTE_MS), "minute");
  }
  if (absMs < DAY_MS) {
    return relative.format(Math.trunc(diffMs / HOUR_MS), "hour");
  }

  return relative.format(calendarDaysBetween(now, date), "day");
}

export function formatAbsolute(date: Date, locale: string): string {
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  return new Intl.DateTimeFormat(language, {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

/** "today", "yesterday", then the date: past that, "5 days ago" makes a parent count. */
export function formatDay(date: Date, locale: string, now: Date): string {
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const days = calendarDaysBetween(now, date);

  if (days >= -1) {
    return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(
      days,
      "day",
    );
  }
  return new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function formatClock(date: Date, locale: string): string {
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  return new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(date);
}

export function isSameDay(a: Date, b: Date): boolean {
  return localMidnight(a) === localMidnight(b);
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Whole days between two local midnights — never a count of 24-hour blocks. */
function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round((localMidnight(to) - localMidnight(from)) / DAY_MS);
}

function localMidnight(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}
