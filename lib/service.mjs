import { panels, sidebar, notify } from 'stellar/extension';
import { operate } from './store.mjs';
import { taskAuthor } from './author.mjs';

export async function run(operation, args, context) {
  const createdBy = ['create', 'comment'].includes(operation) ? await taskAuthor() : null;
  const result = operate(context.project?.root, operation, args, { createdBy });
  if (!['board', 'list', 'get'].includes(operation)) {
    panels.emit('board', 'changed', {});
    sidebar.emit('changed', {});
  }
  return result;
}

export const handlers = Object.fromEntries(['board', 'list', 'get', 'create', 'update', 'move', 'comment', 'delete'].map((operation) => [operation, (args, context) => run(operation, args, context)]));

handlers.refresh = async (args,context) => { const data = await run('board',args,context); await notify.success('Bord vernieuwd.'); return data; };

handlers.reportError = ({message}) => notify.error(String(message || 'Wijzigen mislukt.').slice(0,1000));
