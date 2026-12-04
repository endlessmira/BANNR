import { createContext } from 'react';
import type { ID } from '@/model/types';

/** Preview URLs of the project's images (for thumbnails in the settings panel). */
export const AssetUrlsContext = createContext<Record<ID, string>>({});
