import type { SettingsSchema } from './types';

/**
 * ON FINISH (pages): what happens when a component is finished (last card swiped, cover scratched off,
 * sticker peeled, lens revealed, cards revealed). The runtime calls bannr.finish(p); the page script switches
 * to the chosen page ('' = the next page) after the wait. With one page it does nothing.
 */
const PAGE = { key: 'onFinish', is: ['page'] } as const;

export const FINISH_FIELDS: SettingsSchema = {
  onFinish: {
    type: 'select', label: 'On finish', default: 'none', row: 'interaction',
    options: [['none', 'None'], ['page', 'Switch to page']],
    help: 'What happens when it is finished. Switching needs 2 or more pages on this size.',
  },
  finishPage: { type: 'page', label: 'Switch to', default: '', when: PAGE, row: 'interaction' },
  finishDelay: { type: 'number', label: 'Wait before switching', default: 1, min: 0, max: 10, step: 0.5, suffix: 's', when: PAGE, row: 'interaction' },
};
