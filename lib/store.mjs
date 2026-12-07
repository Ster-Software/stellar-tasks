import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import { STATUSES, PRIORITIES, TYPES } from './constants.mjs';
export { STATUSES, PRIORITIES, TYPES } from './constants.mjs';
const defaultColumns = () => Object.entries(STATUSES).map(([id,name]) => ({id,name,done:id === 'done'}));
const statusesOf = (board) => Object.fromEntries(board.columns.map((column) => [column.id,column.name]));
const fields = ['title', 'description', 'status', 'priority', 'type', 'labels', 'parentId', 'chatId'];

function text(value, field, max, empty = true) {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) throw new Error(`Ongeldig veld: ${field}.`);
  return value;
}

function validate(input, statuses = STATUSES) {
  for (const [key, value] of Object.entries(input)) {
    if (!fields.includes(key)) throw new Error(`Onbekend veld: ${key}.`);
    if (key === 'title') text(value, key, 240, false);
    else if (key === 'description') text(value, key, 50000);
    else if (key === 'labels') {
      if (!Array.isArray(value) || value.length > 30) throw new Error('Maximaal 30 labels.');
      value.forEach((v) => text(v, 'label', 80, false));
    } else if (['parentId', 'chatId'].includes(key)) {
      if (value !== null) text(value, key, 200, false);
    } else if (!Object.hasOwn({ status: statuses, priority: PRIORITIES, type: TYPES }[key], value)) throw new Error(`Ongeldig veld: ${key}.`);
  }
}

function fileOf(root) {
  if (!root || !path.isAbsolute(root) || !fs.statSync(root).isDirectory()) throw new Error('Open eerst een project in Stellar.');
  return path.join(fs.realpathSync(root), '.stellar', 'tasks.json');
}

function load(file) {
  let board;
  try { board = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return { version: 1, nextId: 1, columns: defaultColumns(), tasks: [] };
    throw new Error(`Takenbestand niet leesbaar; het wordt niet overschreven: ${error.message}`);
  }
  if (board?.version !== 1 || !Number.isSafeInteger(board.nextId) || board.nextId < 1 || !Array.isArray(board.tasks)) throw new Error('Onbekend of beschadigd takenbestand.');
  const former = board.columns;
  if (former !== undefined && (!Array.isArray(former) || former.some((column)=>!column || typeof column.id !== 'string' || typeof column.name !== 'string' || typeof column.done !== 'boolean'))) throw new Error('Ongeldige kolommen.');
  // Earlier versions allowed custom columns. Preserve their tasks when returning to the fixed board.
  const custom = (former || []).filter((column)=>!Object.hasOwn(STATUSES,column.id));
  if (custom.length) {
    board.archivedColumns ??= custom;
    for (const task of board.tasks) {
      const previous = custom.find((column)=>column.id === task.status);
      if (previous) { task.status = previous.done ? 'done' : 'backlog'; task.revision += 1; }
    }
  }
  board.columns = defaultColumns();
  const statuses = statusesOf(board);
  const ids = new Set();
  for (const task of board.tasks) {
    if (!task || !/^TASK-\d+$/.test(task.id) || ids.has(task.id) || !Number.isSafeInteger(task.revision) || !Array.isArray(task.comments)) throw new Error('Beschadigde taak in takenbestand.');
    validate(Object.fromEntries(fields.map((key) => [key, task[key]])), statuses);
    ids.add(task.id);
  }
  return board;
}

function save(file, board) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(board, null, 2)}\n`, { flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, { force: true }); }
}

function find(board, id) {
  const task = board.tasks.find((t) => t.id === id);
  if (!task) throw new Error(`Taak ${id} bestaat niet.`);
  return task;
}

// Every operation reads the latest file. No await between read and atomic replace: all windows/chats
// share this extension process, so their read-modify-write operations cannot interleave.
export function operate(root, operation, args = {}, metadata = {}) {
  const file = fileOf(root);
  const board = load(file);
  const statuses = statusesOf(board);
  if (operation === 'board') return { ...board, statuses, priorities: PRIORITIES, types: TYPES };
  if (operation === 'list') {
    const query = (args.query || '').toLocaleLowerCase();
    return board.tasks.filter((t) => (!args.status || t.status === args.status)
      && (!args.type || t.type === args.type) && (!args.priority || t.priority === args.priority)
      && (!args.label || t.labels.includes(args.label))
      && (!query || `${t.id} ${t.title} ${t.description} ${t.labels.join(' ')}`.toLocaleLowerCase().includes(query)));
  }
  if (operation === 'get') return find(board, args.id);
  const now = new Date().toISOString();
  let result;
  if (operation === 'column') throw new Error('Het bord heeft vier vaste kolommen.');
  if (operation === 'create') {
    validate(args, statuses);
    text(args.title, 'title', 240, false);
    if (args.parentId) find(board, args.parentId);
    const maxId = Math.max(0, ...board.tasks.map((t) => Number(t.id.slice(5))));
    const number = Math.max(board.nextId, maxId + 1);
    board.nextId = number + 1;
    result = { id: `TASK-${number}`, title: args.title.trim(), description: '', status: board.columns.find((column)=>column.id==='backlog')?.id || board.columns[0].id, priority: 'none', type: 'task', labels: [], parentId: null, chatId: null, ...args, createdAt: now, updatedAt: now, revision: 1, comments: [] };
    if (metadata.createdBy) result.createdBy = metadata.createdBy;
    board.tasks.push(result);
  } else {
    const task = find(board, args.id);
    if (args.revision !== undefined && args.revision !== task.revision) throw new Error('Deze taak is intussen gewijzigd. Herlaad de taak en probeer opnieuw.');
    if (operation === 'update') {
      const patch = args.patch || {};
      validate(patch, statuses);
      if (patch.parentId) {
        let parent = find(board, patch.parentId);
        const seen = new Set([task.id]);
        while (parent) {
          if (seen.has(parent.id)) throw new Error('Een subtaak kan niet zijn eigen bovenliggende taak zijn.');
          seen.add(parent.id);
          parent = parent.parentId ? find(board, parent.parentId) : null;
        }
      }
      Object.assign(task, patch);
      if (patch.title) task.title = patch.title.trim();
      result = task;
    } else if (operation === 'move') {
      if (!Object.hasOwn(statuses, args.status)) throw new Error('Ongeldige status.');
      if (args.beforeId === task.id) return task;
      const before = args.beforeId ? find(board, args.beforeId) : null;
      if (before && before.status !== args.status) throw new Error('De invoegpositie hoort niet bij deze kolom.');
      const remaining = board.tasks.filter((t) => t.id !== task.id);
      let index = before ? remaining.findIndex((t) => t.id === before.id) : -1;
      if (!before) {
        for (let i = 0; i < remaining.length; i += 1) if (remaining[i].status === args.status) index = i + 1;
        if (index < 0) index = remaining.length;
      }
      task.status = args.status;
      remaining.splice(index, 0, task);
      board.tasks = remaining;
      result = task;
    } else if (operation === 'comment') {
      text(args.text, 'reactie', 10000, false);
      const comment = { id: randomUUID(), text: args.text.trim(), createdAt: now };
      if (metadata.createdBy) comment.createdBy = metadata.createdBy;
      task.comments.push(comment);
      result = task;
    } else if (operation === 'delete') {
      if (board.tasks.some((t) => t.parentId === task.id)) throw new Error('Verplaats of verwijder eerst de subtaken.');
      board.tasks = board.tasks.filter((t) => t.id !== task.id);
      result = { deleted: task.id };
    } else throw new Error(`Onbekende actie: ${operation}.`);
    task.updatedAt = now;
    task.revision += 1;
  }
  save(file, board);
  return result;
}
