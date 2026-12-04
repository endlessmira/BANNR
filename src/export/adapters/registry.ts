import { withLinks } from '../links';
import type { PlatformId } from '@/model/types';
import { adform } from './adform';
import { cm360 } from './cm360';
import { defaultAdapter } from './default';
import { dv360 } from './dv360';
import { flashtalking } from './flashtalking';
import { ttd } from './ttd';
import type { PlatformAdapter } from './types';

/** Banner weight target: over this is a warning, not an error. Becomes a project setting in Phase 5c. */
export const DEFAULT_TARGET_KB = 300;

const BASE: Readonly<Record<PlatformId, PlatformAdapter>> = {
  default: defaultAdapter, adform, cm360, dv360, flashtalking, ttd,
};

/** Every adapter, also writing numbered click tags for items with their own URL (see ../links.ts). */
export const ADAPTERS: Readonly<Record<PlatformId, PlatformAdapter>> = Object.fromEntries(
  Object.entries(BASE).map(([k, a]) => [k, withLinks(a)]),
) as unknown as Record<PlatformId, PlatformAdapter>;

export const getAdapter = (id: PlatformId): PlatformAdapter => ADAPTERS[id];
