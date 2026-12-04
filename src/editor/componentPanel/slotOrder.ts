/** Where an item lands when dropped at insertion point `insertAt` (0..n, between items). */
export function finalIndex(from: number, insertAt: number, n: number): number {
  const at = Math.max(0, Math.min(n, insertAt));
  return at > from ? at - 1 : at;
}

/** Moves the item at `from` to insertion point `insertAt`. Returns a new list. */
export function moveTo<T>(list: readonly T[], from: number, insertAt: number): T[] {
  const next = [...list];
  if (from < 0 || from >= list.length) return next;
  const to = finalIndex(from, insertAt, list.length);
  if (to === from) return next;
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x as T);
  return next;
}

/** Insertion point for a pointer at `y`, given each item's vertical midpoint (top to bottom). */
export function insertionIndex(mids: readonly number[], y: number): number {
  const i = mids.findIndex((m) => y < m);
  return i === -1 ? mids.length : i;
}
