/**
 * Pure date-only (UTC midnight) helpers for hotel booking ranges.
 * Uses half-open intervals [checkInDate, checkOutDate) so a guest checking out
 * on day X does not conflict with another guest checking in on day X.
 */

export const parseDateOnly = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const match = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
};

export const calculateNights = (checkInDate, checkOutDate) => {
  const start = parseDateOnly(checkInDate);
  const end = parseDateOnly(checkOutDate);
  if (!start || !end) return 0;
  const diffMs = end.getTime() - start.getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
};

export const dateRangesOverlap = (startA, endA, startB, endB) => {
  const a1 = parseDateOnly(startA);
  const a2 = parseDateOnly(endA);
  const b1 = parseDateOnly(startB);
  const b2 = parseDateOnly(endB);
  if (!a1 || !a2 || !b1 || !b2) return false;
  return a1.getTime() < b2.getTime() && a2.getTime() > b1.getTime();
};

export const maskIdProof = (value) => {
  const raw = String(value || '').trim();
  if (raw.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, raw.length - 4))}${raw.slice(-4)}`;
};
