import { pagesOf } from '@/model/pages';
import { findSize } from '../ops';
import { SelectField } from '../panels/fields';
import { useEditorStore } from '../store/editorStore';

/** A "page" setting: Next page, or one of the active size's pages (by name). The value is the page id. */
export function PageField({ label, ariaLabel, value, onChange }: { label: string; ariaLabel?: string; value: string; onChange: (v: string) => void }) {
  const size = useEditorStore((s) => (s.project ? findSize(s.project, s.activeSizeId) : undefined));
  const pages = size ? pagesOf(size).filter((p) => p.id !== '') : [];
  const options: ReadonlyArray<readonly [string, string]> = [['', 'Next page'], ...pages.map((p): readonly [string, string] => [p.id, p.name])];
  return <SelectField label={label} ariaLabel={ariaLabel} value={value} options={options} onChange={onChange} />;
}
