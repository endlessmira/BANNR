import { type KeyboardEvent, type MouseEvent, useRef, useState } from 'react';
import { pagesOf } from '@/model/pages';
import type { ID, Page, Size } from '@/model/types';
import { confirmAction } from '@/ui/confirm';
import { openMenu } from '@/ui/menu';
import { addPage, deletePage, movePage, renamePage } from '../pages';
import { useEditorStore } from '../store/editorStore';

/** The pages of the active size: tabs, + Add (an empty page or a copy of this one), right-click for page actions. */
export function PagesBar({ size, pageId }: { size: Size; pageId: ID | null }) {
  const setActivePage = useEditorStore((s) => s.setActivePage);
  const [renaming, setRenaming] = useState<ID | null>(null);
  const cancelled = useRef(false);
  const pages = pagesOf(size);
  const current = pageId ?? pages[0]?.id ?? '';

  const addMenu = (e: MouseEvent<HTMLButtonElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    openMenu(r.left, r.bottom + 4, [
      { label: 'New empty page', onSelect: () => { addPage('empty'); } },
      { label: 'Duplicate this page', onSelect: () => { addPage('duplicate'); } },
    ], { label: 'Add a page', returnFocus: e.currentTarget });
  };

  const pageMenu = (e: MouseEvent<HTMLButtonElement>, pg: Page, i: number): void => {
    e.preventDefault();
    e.stopPropagation();
    openMenu(e.clientX, e.clientY, [
      { label: 'Rename', onSelect: () => setRenaming(pg.id) },
      { label: 'Duplicate', onSelect: () => { addPage('duplicate', pg.id); } },
      'sep',
      { label: 'Move left', disabled: i === 0, onSelect: () => movePage(pg.id, -1) },
      { label: 'Move right', disabled: i === pages.length - 1, onSelect: () => movePage(pg.id, 1) },
      'sep',
      {
        label: 'Delete page', danger: true, disabled: pages.length < 2,
        onSelect: () => {
          void confirmAction({
            title: `Delete ${pg.name}?`,
            message: 'Its layers are deleted with it. You can undo this with Ctrl/Cmd+Z.',
            confirmLabel: 'Delete page', danger: true,
          }).then((ok) => { if (ok) deletePage(pg.id); });
        },
      },
    ], { label: `Actions for ${pg.name}` });
  };

  const commit = (id: ID, value: string): void => {
    setRenaming(null);
    if (cancelled.current) { cancelled.current = false; return; }
    if (value.trim()) renamePage(id, value);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); cancelled.current = true; e.currentTarget.blur(); }
  };

  return (
    <div className="pages">
      <div className="layers-head">
        <h2>Pages</h2>
        <button className="mini" aria-label="Add a page" title="Add an empty page, or duplicate this one" onClick={addMenu}>+ Add</button>
      </div>
      <div className="page-tabs" role="tablist" aria-label="Pages">
        {pages.map((pg, i) => (renaming === pg.id ? (
          <input key={`r${pg.id}`} className="page-tab-input" aria-label="Page name" defaultValue={pg.name} maxLength={40} autoFocus
            onKeyDown={onKey} onBlur={(e) => commit(pg.id, e.currentTarget.value)} />
        ) : (
          <button key={`t${pg.id}`} type="button" role="tab" className="page-tab" data-page={i + 1} aria-selected={pg.id === current}
            title="Right-click for page actions · double-click to rename"
            onClick={() => setActivePage(pg.id || null)} onDoubleClick={() => setRenaming(pg.id)}
            onContextMenu={(e) => pageMenu(e, pg, i)}>
            {pg.name}
          </button>
        )))}
      </div>
    </div>
  );
}
