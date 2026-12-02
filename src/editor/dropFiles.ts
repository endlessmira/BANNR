import { type DragEvent, useState } from 'react';

const hasFiles = (e: DragEvent<HTMLElement>): boolean => e.dataTransfer.types.includes('Files');

/** Lets an element accept dropped image files; data-drop="over" while files are dragged over it. */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    'data-drop': over ? 'over' : undefined,
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      if (!over) setOver(true);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      const next = e.relatedTarget;
      if (!(next instanceof Node) || !e.currentTarget.contains(next)) setOver(false);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      setOver(false);
      const files = [...e.dataTransfer.files];
      if (files.length > 0) onFiles(files);
    },
  };
}
