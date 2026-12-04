import { type FormEvent, useState } from 'react';
import { PLATFORM_LABELS } from '@/model/platforms';
import type { ID, PlatformId } from '@/model/types';
import type { Client } from '@/persistence/clients';
import { clientNameError, sortClients } from '../dashboard/groups';

export type ClientChoice = { kind: 'existing'; id: ID } | { kind: 'new'; name: string };
export interface NewProjectInput { name: string; platform: PlatformId; client: ClientChoice }

const PLATFORM_IDS = Object.keys(PLATFORM_LABELS) as PlatformId[];
const NEW = '__new__';

interface Props {
  clients?: readonly Client[];
  /** Preselects a client (e.g. "+ Project" on a client section). */
  initialClientId?: ID | null;
  onCreate: (input: NewProjectInput) => void;
  onCancel?: () => void;
}

export function NewProjectDialog({ clients = [], initialClientId = null, onCreate, onCancel }: Props) {
  const sorted = sortClients(clients);
  const [name, setName] = useState('Untitled banner');
  const [platform, setPlatform] = useState<PlatformId | null>(null); // nothing preselected
  // With no clients yet, start with a new one; otherwise the user chooses (or it is preselected).
  const [client, setClient] = useState<string>(
    initialClientId && clients.some((c) => c.id === initialClientId) ? initialClientId : clients.length === 0 ? NEW : '',
  );
  const [clientName, setClientName] = useState('');
  const newError = client === NEW ? clientNameError(clientName, clients) : null;
  const clientOk = client === NEW ? newError === null : client !== '';
  const canCreate = platform !== null && name.trim() !== '' && clientOk;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canCreate || !platform) return;
    onCreate({
      name: name.trim(),
      platform,
      client: client === NEW ? { kind: 'new', name: clientName.trim() } : { kind: 'existing', id: client },
    });
  };

  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit} aria-labelledby="np-title">
        <h1 id="np-title">New project</h1>

        <label className="field">
          <span>Project name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>

        <label className="field">
          <span>Client <em>(required)</em></span>
          <select aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="" disabled>Choose a client…</option>
            {sorted.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value={NEW}>+ New client…</option>
          </select>
        </label>
        {client === NEW && (
          <label className="field">
            <span>Client name</span>
            <input value={clientName} placeholder="e.g. Acme" aria-invalid={clientName.trim() !== '' && newError ? true : undefined}
              onChange={(e) => setClientName(e.target.value)} />
            {clientName.trim() !== '' && newError ? <span className="field-error" role="alert">{newError}</span> : null}
          </label>
        )}

        <fieldset className="field">
          <legend>Ad platform <em>(required)</em></legend>
          <div className="platform-grid">
            {PLATFORM_IDS.map((id) => (
              <label key={id} className="platform-option" data-selected={platform === id}>
                <input type="radio" name="platform" value={id} checked={platform === id} onChange={() => setPlatform(id)} />
                {PLATFORM_LABELS[id]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="modal-actions">
          {onCancel && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
          <button type="submit" className="primary" disabled={!canCreate}>
            {!clientOk ? 'Choose a client to continue' : !platform ? 'Choose a platform to continue' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  );
}
