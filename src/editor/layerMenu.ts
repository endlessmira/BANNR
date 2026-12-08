import type { MouseEvent as ReactMouseEvent } from 'react';
import type { BannerElement } from '@/model/types';
import { MOD, openMenu } from '@/ui/menu';
import { copySelection, cutSelection, duplicateSelection, paste } from './actions';
import { arrange, groupSelection, toggleLayer, ungroupSelection } from './layers';
import { useEditorStore } from './store/editorStore';
import { pageCopyItems } from './pages';

/** Right-click on a layer (canvas or Layers panel). Selects it first if it is not part of the selection. */
export function openLayerMenu(e: ReactMouseEvent, el: BannerElement, opts: { rename?: () => void } = {}): void {
  e.preventDefault();
  e.stopPropagation();
  const s = useEditorStore.getState();
  if (!s.selection.includes(el.id)) s.select([el.id]);
  const n = useEditorStore.getState().selection.length;
  openMenu(e.clientX, e.clientY, [
    { label: 'Copy', shortcut: `${MOD}C`, onSelect: () => { void copySelection(); } },
    { label: 'Cut', shortcut: `${MOD}X`, onSelect: () => { cutSelection(); } },
    { label: 'Paste', shortcut: `${MOD}V`, onSelect: () => { paste(); } },
    { label: 'Duplicate', shortcut: `${MOD}D`, onSelect: () => { duplicateSelection(); } },
    ...pageCopyItems(),
    'sep',
    ...(opts.rename && n === 1 ? [{ label: 'Rename', onSelect: opts.rename }] : []),
    { label: el.hidden ? 'Show' : 'Hide', onSelect: () => toggleLayer(el.id, 'hidden') },
    { label: el.locked ? 'Unlock' : 'Lock', onSelect: () => toggleLayer(el.id, 'locked') },
    'sep',
    { label: 'Bring to front', shortcut: `${MOD}⇧]`, onSelect: () => arrange('front') },
    { label: 'Bring forward', shortcut: `${MOD}]`, onSelect: () => arrange('forward') },
    { label: 'Send backward', shortcut: `${MOD}[`, onSelect: () => arrange('backward') },
    { label: 'Send to back', shortcut: `${MOD}⇧[`, onSelect: () => arrange('back') },
    'sep',
    { label: 'Group', shortcut: `${MOD}G`, disabled: n < 2, onSelect: () => { groupSelection(); } },
    { label: 'Ungroup', shortcut: `${MOD}⇧G`, disabled: el.type !== 'group', onSelect: () => { ungroupSelection(); } },
    'sep',
    {
      label: n > 1 ? `Delete ${n} layers` : 'Delete layer', shortcut: 'Del', danger: true,
      onSelect: () => useEditorStore.getState().deleteSelection(),
    },
  ], { label: `Actions for ${el.name}` });
}
