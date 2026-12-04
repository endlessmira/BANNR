import type { ID } from '@/model/types';

/** Recently opened projects (this browser profile), newest first. */
export interface RecentEntry { id: ID; at: string }
const KEY = 'bannr:recentProjects';
const MAX = 12;

export function pushRecent(list: readonly RecentEntry[], id: ID, at: string, max = MAX): RecentEntry[] {
  return [{ id, at }, ...list.filter((r) => r.id !== id)].slice(0, max);
}

const has = (): boolean => typeof localStorage !== 'undefined';
function read(): RecentEntry[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v)
      ? v.filter((x): x is RecentEntry => typeof x === 'object' && x !== null
        && typeof (x as RecentEntry).id === 'string' && typeof (x as RecentEntry).at === 'string')
      : [];
  } catch {
    return [];
  }
}
function write(list: RecentEntry[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage blocked */ }
}

export const recentList = (): RecentEntry[] => (has() ? read() : []);
export function markOpened(id: ID, at = new Date().toISOString()): void { if (has()) write(pushRecent(read(), id, at)); }
export function forgetRecent(id: ID): void { if (has()) write(read().filter((r) => r.id !== id)); }
