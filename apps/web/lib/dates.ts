import { format } from "date-fns";

/**
 * Parses a date or `YYYY-MM-DD` string in local calendar space without UTC midnight day-shift.
 */
export function parseCalendarDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }
  // If ISO string at midnight UTC (e.g. "2026-12-07T00:00:00.000Z"), anchor to calendar YYYY-MM-DD when time is 00:00:00Z
  const utcMidnightMatch = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.000)?Z$/.exec(value.trim());
  if (utcMidnightMatch) {
    const [, y, m, d] = utcMidnightMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toDateInputValue(value?: string | Date | null): string {
  const parsed = parseCalendarDate(value ?? new Date());
  if (!parsed) return format(new Date(), "yyyy-MM-dd");
  return format(parsed, "yyyy-MM-dd");
}

export function fromDateInputToIso(yyyyMmDd: string): string {
  const parsed = parseCalendarDate(yyyyMmDd);
  return (parsed ?? new Date()).toISOString();
}

export function formatCalendarDate(
  value: string | Date | null | undefined,
  pattern = "MMM d, yyyy",
  fallback = "-",
): string {
  const parsed = parseCalendarDate(value);
  if (!parsed) return fallback;
  return format(parsed, pattern);
}

export function getInitials(
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null,
): string {
  const first = firstName?.trim()?.[0] ?? "";
  const last = lastName?.trim()?.[0] ?? "";
  const combined = `${first}${last}`.toUpperCase();
  if (combined.length > 0) return combined;
  return (email?.trim()?.[0] ?? "U").toUpperCase();
}

export function formatPersonName(
  person?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null,
  fallback = "Unknown",
): string {
  if (!person) return fallback;
  const full = [person.firstName?.trim(), person.lastName?.trim()].filter(Boolean).join(" ");
  return full || person.email || fallback;
}
