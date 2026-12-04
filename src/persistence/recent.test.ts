import { describe, expect, it } from 'vitest';
import { pushRecent } from './recent';

describe('pushRecent', () => {
  it('puts the opened project first, once, and keeps the list short', () => {
    const list = [{ id: 'a', at: '1' }, { id: 'b', at: '2' }];
    expect(pushRecent(list, 'b', '3')).toEqual([{ id: 'b', at: '3' }, { id: 'a', at: '1' }]);
    expect(pushRecent(list, 'c', '4', 2)).toEqual([{ id: 'c', at: '4' }, { id: 'a', at: '1' }]);
  });
});
