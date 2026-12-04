import { openMenu } from '@/ui/menu';
import { confirmAction } from '@/ui/confirm';
import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useState } from 'react';
import logoUrl from '@/assets/bannr-logo.svg';
import { saveQueue } from '@/editor/hooks/useAutosave';
import { cloneProject, createProject } from '@/model/factories';
import { PLATFORM_LABELS } from '@/model/platforms';
import type { ID, PlatformId, Project } from '@/model/types';
import { clientRepo, projectRepo } from '@/persistence';
import { type Client, newClient } from '@/persistence/clients';
import { forgetRecent, recentList } from '@/persistence/recent';
import type { ProjectSummary } from '@/persistence/repository';
import { type NewProjectInput, NewProjectDialog } from '../components/NewProjectDialog';
import { clientNameError, groupByClient, recentProjects, sortClients } from './groups';

const PLATFORM_IDS = Object.keys(PLATFORM_LABELS) as PlatformId[];
const when = (iso: string): string => new Date(iso).toLocaleString();
const plural = (n: number, w: string): string => `${n} ${w}${n === 1 ? '' : 's'}`;

export function Dashboard({ onOpen }: { onOpen: (id: ID) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ clientId: ID | null } | null>(null);
  const [renaming, setRenaming] = useState<{ id: ID; name: string } | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [editingClient, setEditingClient] = useState<{ id: ID; name: string } | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      await saveQueue.current.catch(() => undefined); // wait for any pending autosave
      const [ps, cs] = await Promise.all([projectRepo.list(), clientRepo.list()]);
      setProjects(ps);
      setClients(cs);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const withProject = async (id: ID, fn: (p: Project) => Promise<void>) => {
    const p = await projectRepo.get(id);
    if (p) await fn(p);
    await refresh();
  };

  // New projects start empty: just the 480×480 master. They always belong to a client.
  const create = async ({ name, platform, client }: NewProjectInput) => {
    let clientId: ID;
    if (client.kind === 'new') {
      const c = newClient(client.name);
      await clientRepo.save(c);
      clientId = c.id;
    } else clientId = client.id;
    const p: Project = { ...createProject(name, { platform }), clientId };
    await projectRepo.save(p);
    onOpen(p.id);
  };

  const duplicate = (id: ID) => withProject(id, (p) => projectRepo.save(cloneProject(p)));

  const commitRename = async () => {
    if (!renaming) return;
    const { id, name } = renaming;
    setRenaming(null);
    const trimmed = name.trim();
    if (!trimmed) return;
    await withProject(id, (p) =>
      p.name === trimmed ? Promise.resolve() : projectRepo.save({ ...p, name: trimmed, updatedAt: new Date().toISOString() }),
    );
  };

  const remove = async (s: ProjectSummary) => {
    const ok = await confirmAction({
      title: `Delete "${s.name}"?`,
      message: 'The project and its banners are deleted from this browser. This cannot be undone.',
      confirmLabel: 'Delete project', danger: true,
    });
    if (!ok) return;
    await projectRepo.delete(s.id);
    forgetRecent(s.id);
    await refresh();
  };

  // Moving a project is not an edit: its "Edited" date stays.
  const moveProject = (id: ID, clientId: string) => withProject(id, (p) => {
    const next: Project = { ...p };
    if (clientId) next.clientId = clientId;
    else delete next.clientId;
    return projectRepo.save(next);
  });

  // Changes the click code of every export, so it counts as an edit.
  const changePlatform = (id: ID, platform: PlatformId) => withProject(id, (p) =>
    p.selectedPlatform === platform ? Promise.resolve() : projectRepo.save({ ...p, selectedPlatform: platform, updatedAt: new Date().toISOString() }));

  const addClient = async () => {
    if (adding === null) return;
    const err = clientNameError(adding, clients);
    if (err) { setClientError(err); return; }
    await clientRepo.save(newClient(adding));
    setAdding(null);
    setClientError(null);
    await refresh();
  };

  const commitClientRename = async () => {
    if (!editingClient) return;
    const { id, name } = editingClient;
    const c = clients.find((x) => x.id === id);
    const err = clientNameError(name, clients, id);
    if (err) { setClientError(err); return; }
    setEditingClient(null);
    setClientError(null);
    if (!c || c.name === name.trim()) return;
    await clientRepo.save({ ...c, name: name.trim() });
    await refresh();
  };

  // Deleting a client never deletes projects: they move to "No client".
  const removeClient = async (c: Client, items: ProjectSummary[]) => {
    const ok = await confirmAction({
      title: `Delete client "${c.name}"?`,
      message: items.length > 0
        ? `Its ${plural(items.length, 'project')} will move to "No client". No projects are deleted.`
        : 'This client has no projects.',
      confirmLabel: 'Delete client', danger: true,
    });
    if (!ok) return;
    for (const s of items) {
      const p = await projectRepo.get(s.id);
      if (p) {
        const next: Project = { ...p };
        delete next.clientId;
        await projectRepo.save(next);
      }
    }
    await clientRepo.delete(c.id);
    await refresh();
  };

  const sorted = useMemo(() => sortClients(clients), [clients]);
  const groups = useMemo(() => groupByClient(projects ?? [], clients), [projects, clients]);
  const recent = useMemo(() => recentProjects(projects ?? [], recentList(), 4), [projects]);
  const clientOf = (id?: ID): string => clients.find((c) => c.id === id)?.name ?? 'No client';

  const openCardMenu = (e: ReactMouseEvent<HTMLElement>, p: ProjectSummary) => {
    e.preventDefault();
    openMenu(e.clientX, e.clientY, [
      { label: 'Open', onSelect: () => onOpen(p.id) },
      { label: 'Duplicate', onSelect: () => { void duplicate(p.id); } },
      { label: 'Rename', onSelect: () => setRenaming({ id: p.id, name: p.name }) },
      'sep',
      { label: 'Delete project', danger: true, onSelect: () => { void remove(p); } },
    ], { label: `Actions for ${p.name}` });
  };

  const card = (p: ProjectSummary) => (
    <article key={p.id} className="card" data-project={p.id} onContextMenu={(e) => openCardMenu(e, p)}>
      {renaming?.id === p.id ? (
        <input
          className="text-input"
          autoFocus
          value={renaming.name}
          onChange={(e) => setRenaming({ id: p.id, name: e.target.value })}
          onBlur={() => void commitRename()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void commitRename();
            if (e.key === 'Escape') setRenaming(null);
          }}
        />
      ) : (
        <button className="card-name" onClick={() => onOpen(p.id)}>{p.name}</button>
      )}
      <div className="card-meta">
        <span className="chip chip-platform">{PLATFORM_LABELS[p.platform]}</span>
        {p.sizes.map((s, i) => <span key={`${s}-${i}`} className="chip">{s}</span>)}
      </div>
      <div className="card-meta">Added {when(p.createdAt)} · Edited {when(p.updatedAt)}</div>
      <label className="card-client">
        <span>Client</span>
        <select aria-label={`Client for ${p.name}`}
          value={p.clientId && clients.some((c) => c.id === p.clientId) ? p.clientId : ''}
          onChange={(e) => void moveProject(p.id, e.target.value)}>
          {sorted.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="">No client</option>
        </select>
      </label>
      <label className="card-client">
        <span>Platform</span>
        <select aria-label={`Platform for ${p.name}`} value={p.platform}
          onChange={(e) => void changePlatform(p.id, e.target.value as PlatformId)}>
          {PLATFORM_IDS.map((id) => <option key={id} value={id}>{PLATFORM_LABELS[id]}</option>)}
        </select>
      </label>
      <div className="card-actions">
        <button className="primary" onClick={() => onOpen(p.id)}>Open</button>
        <button className="secondary" onClick={() => void duplicate(p.id)}>Duplicate</button>
        <button className="secondary" onClick={() => setRenaming({ id: p.id, name: p.name })}>Rename</button>
        <button className="secondary danger" onClick={() => void remove(p)}>Delete</button>
      </div>
    </article>
  );

  return (
    <>
      <header className="app-header">
        <img src={logoUrl} alt="BANNR" className="app-logo" />
      </header>
      <main className="dash">
        <div className="dash-top">
          <h1>Projects</h1>
          <div className="dash-actions">
            <button className="secondary" onClick={() => { setAdding(''); setClientError(null); }}>+ New client</button>
            <button className="primary" onClick={() => setCreating({ clientId: null })}>+ New project</button>
          </div>
        </div>

        {adding !== null && (
          <form className="client-add" onSubmit={(e) => { e.preventDefault(); void addClient(); }}>
            <label className="field">
              <span>New client name</span>
              <input autoFocus value={adding} placeholder="e.g. Acme" aria-invalid={clientError ? true : undefined}
                onChange={(e) => { setAdding(e.target.value); setClientError(null); }}
                onKeyDown={(e) => { if (e.key === 'Escape') { setAdding(null); setClientError(null); } }} />
            </label>
            <button type="submit" className="primary">Add client</button>
            <button type="button" className="secondary" onClick={() => { setAdding(null); setClientError(null); }}>Cancel</button>
            {clientError && <p className="field-error" role="alert">{clientError}</p>}
          </form>
        )}

        {error && <p className="save-error">Could not load projects: {error}</p>}

        {projects === null ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            {recent.length > 0 && (
              <section className="dash-recent" aria-labelledby="dash-recent-h">
                <h2 id="dash-recent-h" className="dash-label">Recent</h2>
                <div className="recent-grid">
                  {recent.map(({ p, at }) => (
                    <button key={p.id} type="button" className="recent-card" onClick={() => onOpen(p.id)}>
                      <b>{p.name}</b>
                      <span className="recent-meta">{clientOf(p.clientId)} · {PLATFORM_LABELS[p.platform]}</span>
                      <span className="recent-meta">Opened {when(at)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {groups.length === 0 ? (
              <div className="empty muted">No clients or projects yet. Add a client, or click “New project” to create your first banner.</div>
            ) : groups.map((g) => {
              const c = g.client;
              const name = c?.name ?? 'No client';
              const editing = !!c && editingClient?.id === c.id;
              return (
                <section key={c?.id ?? 'none'} className="client-sec" data-client={c?.id ?? 'none'} aria-label={name}>
                  <div className="client-head">
                    {c && editing && editingClient ? (
                      <input className="text-input" autoFocus aria-label={`New name for ${c.name}`} value={editingClient.name}
                        onChange={(e) => { setEditingClient({ id: c.id, name: e.target.value }); setClientError(null); }}
                        onBlur={() => void commitClientRename()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void commitClientRename();
                          if (e.key === 'Escape') { setEditingClient(null); setClientError(null); }
                        }} />
                    ) : <h2>{name}</h2>}
                    <span className="client-count">{plural(g.projects.length, 'project')}</span>
                    {c && (
                      <div className="client-actions">
                        <button className="secondary small-btn" aria-label={`New project for ${c.name}`}
                          onClick={() => setCreating({ clientId: c.id })}>+ Project</button>
                        <button className="secondary small-btn" aria-label={`Rename client ${c.name}`}
                          onClick={() => { setEditingClient({ id: c.id, name: c.name }); setClientError(null); }}>Rename</button>
                        <button className="secondary danger small-btn" aria-label={`Delete client ${c.name}`}
                          onClick={() => void removeClient(c, g.projects)}>Delete</button>
                      </div>
                    )}
                    {editing && clientError ? <p className="field-error" role="alert">{clientError}</p> : null}
                  </div>
                  {g.projects.length === 0
                    ? <p className="muted client-empty">No projects for this client yet.</p>
                    : <div className="dash-grid">{g.projects.map(card)}</div>}
                </section>
              );
            })}
          </>
        )}
      </main>
      {creating && (
        <NewProjectDialog clients={clients} initialClientId={creating.clientId}
          onCreate={(input) => void create(input)} onCancel={() => setCreating(null)} />
      )}
    </>
  );
}
