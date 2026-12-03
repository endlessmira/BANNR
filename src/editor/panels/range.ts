/** Result of checking a typed value against a slider's range. */
export type RangeCheck = { ok: true; value: number } | { ok: false; message: string };

/**
 * Typed values outside the range are not applied: the message explains the range,
 * and the preview keeps the last valid value (design manual, Fields & controls).
 */
export function checkRange(n: number, min: number, max: number, suffix = ''): RangeCheck {
  if (!Number.isFinite(n)) return { ok: false, message: `Enter a number from ${min} to ${max}${suffix}.` };
  if (n < min || n > max) return { ok: false, message: `Enter a value from ${min} to ${max}${suffix}.` };
  return { ok: true, value: n };
}
