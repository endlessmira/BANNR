import type { Client } from '@/persistence/clients';
import type { RecentEntry } from '@/persistence/recent';
import type { ProjectSummary } from '@/persistence/repository';

// A–Z, ignoring case and accents; numbers in order (Client 2 before Client 10).
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export const sortClients = (clients: readonly Client[]): Client[] =>
  [...clients].sort((a, b) => collator.compare(a.name, b.name) || a.createdAt.localeCompare(b.createdAt));

/** Newest first, by date added. */
export const byDateAdded = (a: ProjectSummary, b: ProjectSummary): number => b.createdAt.localeCompare(a.createdAt);

export interface ClientGroup { client: Client | null; projects: ProjectSummary[] }

/** Every client (A–Z) with its projects (newest first); projects without a known client last, under "No client". */
export function groupByClient(projects: readonly ProjectSummary[], clients: readonly Client[]): ClientGroup[] {
  const sorted = sortClients(clients);
  const known = new Set(sorted.map((c) => c.id));
  const out: ClientGroup[] = sorted.map((c) => ({ client: c, projects: projects.filter((p) => p.clientId === c.id).sort(byDateAdded) }));
  const loose = projects.filter((p) => !p.clientId || !known.has(p.clientId)).sort(byDateAdded);
  if (loose.length > 0) out.push({ client: null, projects: loose });
  return out;
}

/** Null when the name is usable. `exceptId` allows a client to keep its own name. */
export function clientNameError(name: string, clients: readonly Client[], exceptId?: string): string | null {
  const n = name.trim();
  if (!n) return 'Enter a client name.';
  if (n.length > 60) return 'Use 60 characters or fewer.';
  const dupe = clients.find((c) => c.id !== exceptId && collator.compare(c.name, n) === 0);
  return dupe ? `A client called "${dupe.name}" already exists.` : null;
}

/** The last opened projects that still exist, newest first. */
export function recentProjects(
  projects: readonly ProjectSummary[], recent: readonly RecentEntry[], max: number,
): Array<{ p: ProjectSummary; at: string }> {
  const byId = new Map(projects.map((p) => [p.id, p] as const));
  const out: Array<{ p: ProjectSummary; at: string }> = [];
  for (const r of recent) {
    const p = byId.get(r.id);
    if (p) out.push({ p, at: r.at });
    if (out.length >= max) break;
  }
  return out;
}
