import { createStore, del, set, values, type UseStore } from 'idb-keyval';
import type { ID } from '@/model/types';

/** A client: the category projects are sorted into on the home screen. */
export interface Client { id: ID; name: string; createdAt: string }

/** Storage-agnostic, like ProjectRepository. */
export interface ClientRepository {
  list(): Promise<Client[]>;
  save(client: Client): Promise<void>;
  delete(id: ID): Promise<void>;
}

const isClient = (v: unknown): v is Client =>
  typeof v === 'object' && v !== null && typeof (v as Client).id === 'string'
  && typeof (v as Client).name === 'string' && typeof (v as Client).createdAt === 'string';

// Its own database: idb-keyval opens each database with a single object store.
export class IndexedDbClientRepository implements ClientRepository {
  private readonly db: UseStore = createStore('bannr-clients', 'clients');
  async list(): Promise<Client[]> { return (await values<unknown>(this.db)).filter(isClient); }
  async save(client: Client): Promise<void> { await set(client.id, client, this.db); }
  async delete(id: ID): Promise<void> { await del(id, this.db); }
}

export function newClient(name: string, at = new Date().toISOString()): Client {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return { id: `c_${rnd}`, name: name.trim(), createdAt: at };
}
