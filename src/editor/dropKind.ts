/** Drag data type for new layers dragged from the toolbar (text, shape, CTA). */
export const ELEMENT_DRAG_TYPE = 'application/x-bannr-element';
/** Same value as COMPONENT_DRAG_TYPE in componentPanel/ComponentsPanel.tsx. */
const COMPONENT_TYPE = 'application/x-bannr-component';

export type DropKind = 'files' | 'component' | 'element';

/** What is being dragged, from the drag's data types (the data itself is only readable on drop). */
export function dragKind(types: ReadonlyArray<string> | null | undefined): DropKind | null {
  if (!types) return null;
  if (types.includes('Files')) return 'files';
  if (types.includes(COMPONENT_TYPE)) return 'component';
  if (types.includes(ELEMENT_DRAG_TYPE)) return 'element';
  return null;
}
