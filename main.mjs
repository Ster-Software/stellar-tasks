import { commands, panels, sidebar } from 'stellar/extension';
import { handlers } from './lib/service.mjs';

export function activate(context) {
  context.subscriptions.push(
    panels.handle('board', handlers),
    sidebar.handle({ ...handlers, open: () => panels.open('board') }),
    commands.register('tasks.open', () => panels.open('board')),
  );
}
