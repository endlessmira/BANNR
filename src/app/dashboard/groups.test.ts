import { describe, expect, it } from 'vitest';
import type { Client } from '@/persistence/clients';
import type { ProjectSummary } from '@/persistence/repository';
import { clientNameError, groupByClient, recentProjects, sortClients } from './groups';

const c = (id: string, name: string, createdAt = '2026-01-01T00:00:00.000Z'): Client => ({ id, name, createdAt });
const p = (id: string, createdAt: string, clientId?: string): ProjectSummary => ({
  id, name: id, createdAt, updatedAt: createdAt, platform: 'adform' as ProjectSummary['platform'], sizes: [],
  ...(clientId ? { clientId } : {}),
});

describe('home screen groups', () => {
  it('sorts clients A–Z, ignoring case, with numbers in order', () => {
    const names = sortClients([c('1', 'zeta'), c('2', 'Acme'), c('3', 'client 10'), c('4', 'Client 2')]).map((x) => x.name);
    expect(names).toEqual(['Acme', 'Client 2', 'client 10', 'zeta']);
  });

  it('groups projects by client, newest first; unknown clients go to "No client" last', () => {
    const groups = groupByClient(
      [p('old', '2026-01-01T00:00:00Z', 'b'), p('new', '2026-03-01T00:00:00Z', 'b'), p('a1', '2026-02-01T00:00:00Z', 'a'),
        p('lost', '2026-02-02T00:00:00Z', 'gone'), p('loose', '2026-02-03T00:00:00Z')],
      [c('b', 'Beta'), c('a', 'Alpha'), c('e', 'Empty')],
    );
    expect(groups.map((g) => [g.client?.name ?? null, g.projects.map((x) => x.id)])).toEqual([
      ['Alpha', ['a1']], ['Beta', ['new', 'old']], ['Empty', []], [null, ['loose', 'lost']],
    ]);
  });

  it('checks client names', () => {
    const cs = [c('1', 'Acme')];
    expect(clientNameError('  ', cs)).toBe('Enter a client name.');
    expect(clientNameError('acme', cs)).toBe('A client called "Acme" already exists.');
    expect(clientNameError('ACME', cs, '1')).toBeNull();
    expect(clientNameError('Beta', cs)).toBeNull();
    expect(clientNameError('x'.repeat(61), cs)).toBe('Use 60 characters or fewer.');
  });

  it('lists recent projects that still exist, up to the limit', () => {
    const ps = [p('a', '2026-01-01T00:00:00Z'), p('b', '2026-01-02T00:00:00Z'), p('c', '2026-01-03T00:00:00Z')];
    const rec = [{ id: 'b', at: '3' }, { id: 'deleted', at: '2' }, { id: 'a', at: '1' }, { id: 'c', at: '0' }];
    expect(recentProjects(ps, rec, 2).map((r) => r.p.id)).toEqual(['b', 'a']);
  });
});
