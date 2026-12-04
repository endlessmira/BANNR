import type { ReactNode } from 'react';
import type { SettingField } from '../../components/types';
import { groupFields } from './fieldGroups';

type Entry = [string, SettingField];
interface Props {
  entries: Entry[];
  /** Every setting, including hidden ones. Decides which on/off settings get a card. */
  all?: Entry[];
  /** Whether an on/off setting is on (its switch card shows this). */
  isOn: (key: string) => boolean;
  renderField: (entry: Entry) => ReactNode;
}

/** Component settings in headed sections: rows of paired fields, and switch cards for on/off settings. */
export function GroupedFields({ entries, all, isOn, renderField }: Props) {
  return (
    <>
      {groupFields(entries, all).map((g) => (
        <div key={g.id} className="cs-group" data-cs-group={g.id}>
          {g.title ? <h4 className="cs-head">{g.title}</h4> : null}
          {g.clusters.map((c) => {
            if (c.kind === 'row') {
              return (
                <div key={c.id} className="cs-row" data-cs-row={c.name}>
                  {c.fields.map((e) => renderField(e))}
                </div>
              );
            }
            const [head, ...rest] = c.fields;
            return (
              <div key={c.id} className="cs-switch" data-cs-switch={c.name} data-on={isOn(c.name)}>
                <div className="cs-switch-head">{head ? renderField(head) : null}</div>
                {rest.length > 0 ? <div className="cs-row cs-switch-body">{rest.map((e) => renderField(e))}</div> : null}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
