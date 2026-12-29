// Pricing and codes for the reservation flow. Pure functions, so they can be tested on their own.

// Refundable deposit per speaker, taken off the price when it ships.
export const DEPOSIT_PER_UNIT = 50;
// Discount for each stereo pair (two speakers per order).
export const STEREO_PAIR_DISCOUNT = 40;
export const MIN_QTY = 1;
export const MAX_QTY = 4;

// Letters and digits that can't be misread (no I, O, 0 or 1).
export const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeCode(random: () => number = Math.random) {
  let s = "HALO-";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(random() * CODE_CHARS.length)];
  return s;
}

export function clampQty(qty: number) {
  return Math.min(MAX_QTY, Math.max(MIN_QTY, qty));
}

// Speakers in the order: a stereo pair doubles each unit.
export function unitsFor(qty: number, stereo: boolean) {
  return stereo ? qty * 2 : qty;
}

export function totalFor(qty: number, stereo: boolean, price: number) {
  return unitsFor(qty, stereo) * price - (stereo ? qty * STEREO_PAIR_DISCOUNT : 0);
}

export function depositFor(units: number) {
  return units * DEPOSIT_PER_UNIT;
}

// A plain email check, the same in the page and on the server.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(s: string) {
  const t = s.trim();
  return t.length <= 200 && EMAIL_PATTERN.test(t);
}
