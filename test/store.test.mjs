import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { operate } from '../lib/store.mjs';

test('four fixed columns reject management and preserve tasks from former custom columns', (t) => {
  const root=project(t);
  const task=operate(root,'create',{title:'Bestaand'});
  assert.deepEqual(operate(root,'board').columns.map((column)=>column.id),['backlog','todo','in_progress','done']);
  assert.throws(()=>operate(root,'column',{action:'add',name:'Review'}),/vier vaste kolommen/);
  const file=path.join(root,'.stellar/tasks.json');
  const old=JSON.parse(fs.readFileSync(file,'utf8'));
  old.columns.push({id:'review',name:'Nakijken',done:false});
  old.tasks[0].status='review';
  fs.writeFileSync(file,JSON.stringify(old));
  const restored=operate(root,'board');
  assert.equal(restored.columns.length,4);
  assert.equal(restored.tasks[0].status,'backlog');
  operate(root,'update',{id:task.id,revision:restored.tasks[0].revision,patch:{title:'Bewaard'}});
  const saved=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(saved.tasks[0].title,'Bewaard');
  assert.equal(saved.tasks[0].status,'backlog');
  assert.equal(saved.columns.length,4);
  assert.equal(saved.archivedColumns[0].id,'review');
});

test('creator attribution survives edits; legacy tasks remain unattributed', (t) => {
  const root = project(t);
  const createdBy = { source: 'github', login: 'example', name: 'Example User', avatarUrl: null };
  const task = operate(root, 'create', { title: 'Met maker' }, { createdBy });
  operate(root, 'update', { id: task.id, patch: { type: 'bug' } });
  assert.deepEqual(operate(root, 'get', { id: task.id }).createdBy, createdBy);
  assert.equal(operate(root, 'get', { id: task.id }).createdAt, task.createdAt);
  assert.throws(() => operate(root, 'update', { id: task.id, patch: { createdBy: {login:'other'} } }), /Onbekend veld/);
  assert.equal(operate(root, 'create', { title: 'Zonder maker' }).createdBy, undefined);
});

test('comments preserve their own GitHub authors and leave legacy comments unattributed', (t) => {
  const root = project(t);
  const task = operate(root, 'create', { title: 'Reacties' });
  operate(root, 'comment', { id: task.id, text: 'Oude reactie' });
  const createdBy = { source: 'github', login: 'example', name: 'Example User', avatarUrl: 'https://avatars.githubusercontent.com/u/1' };
  const updated = operate(root, 'comment', { id: task.id, text: ' Nieuwe reactie ', createdBy: {login:'spoofed'} }, { createdBy });
  assert.equal(updated.comments[1].text, 'Nieuwe reactie');
  assert.deepEqual(updated.comments[1].createdBy, createdBy, 'only trusted service metadata supplies the author');
  operate(root, 'update', { id: task.id, patch: { title: 'Gewijzigd' } });
  const saved = operate(root, 'get', { id: task.id });
  assert.equal(saved.comments[0].createdBy, undefined);
  assert.deepEqual(saved.comments[1].createdBy, createdBy);
  assert.equal(saved.createdBy, undefined, 'comment author does not become task creator');
  assert.throws(() => operate(root, 'comment', { id: task.id, text: 'Verouderd', revision: task.revision }, { createdBy }), /intussen gewijzigd/);
  assert.equal(operate(root, 'get', { id: task.id }).comments.length, 2);
});

test('moving across columns and ordering within a column persists without changing other tasks', (t) => {
  const root = project(t);
  const a = operate(root, 'create', { title: 'A', status: 'todo' });
  const b = operate(root, 'create', { title: 'B', status: 'todo' });
  const c = operate(root, 'create', { title: 'C', status: 'done' });
  operate(root, 'move', { id: b.id, revision: b.revision, status: 'todo', beforeId: a.id });
  assert.deepEqual(operate(root, 'list', { status: 'todo' }).map((task) => task.id), [b.id, a.id]);
  const moved = operate(root, 'move', { id: a.id, revision: a.revision, status: 'done', beforeId: c.id });
  assert.deepEqual(operate(root, 'list', { status: 'done' }).map((task) => task.id), [a.id, c.id]);
  assert.equal(operate(root, 'get', { id: c.id }).revision, c.revision);
  operate(root, 'move', { id: a.id, revision: moved.revision, status: 'done' });
  assert.deepEqual(operate(root, 'list', { status: 'done' }).map((task) => task.id), [c.id, a.id]);
  const file = path.join(root, '.stellar/tasks.json');
  const before = fs.readFileSync(file, 'utf8');
  assert.throws(() => operate(root, 'move', { id: b.id, status: 'done', beforeId: b.id, revision: b.revision }), /intussen gewijzigd/);
  assert.throws(() => operate(root, 'move', { id: c.id, status: 'todo', beforeId: a.id }), /invoegpositie/);
  assert.throws(() => operate(root, 'move', { id: c.id, status: 'invalid' }), /status/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

const project = (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stellar-tasks-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
};

test('empty boards do not write; tasks persist with updates, comments and filters', (t) => {
  const root = project(t);
  assert.deepEqual(operate(root, 'board').tasks, []);
  assert.equal(fs.existsSync(path.join(root, '.stellar')), false);
  const a = operate(root, 'create', { title: 'Bug oplossen', type: 'bug', labels: ['ui'] });
  assert.equal(a.id, 'TASK-1');
  const b = operate(root, 'update', { id: a.id, revision: a.revision, patch: { status: 'in_progress', priority: 'high' } });
  assert.equal(b.revision, 2);
  assert.equal(b.title, a.title);
  operate(root, 'comment', { id: a.id, text: 'Onderzocht.' });
  assert.equal(operate(root, 'get', { id: a.id }).comments.length, 1);
  assert.equal(operate(root, 'list', { query: 'BUG', label: 'ui', status: 'in_progress' }).length, 1);
  assert.equal(operate(root, 'list', { status: 'done' }).length, 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, '.stellar/tasks.json'))).tasks[0].priority, 'high');
});

test('independent calls preserve updates and reject stale edits and deletes', async (t) => {
  const root = project(t);
  const [a, b] = await Promise.all(['A', 'B'].map((title) => Promise.resolve().then(() => operate(root, 'create', { title }))));
  assert.notEqual(a.id, b.id);
  operate(root, 'update', { id: a.id, patch: { status: 'done' }, revision: a.revision });
  assert.throws(() => operate(root, 'update', { id: a.id, patch: { title: 'Oud' }, revision: a.revision }), /intussen gewijzigd/);
  assert.throws(() => operate(root, 'delete', { id: a.id, revision: a.revision }), /intussen gewijzigd/);
  assert.equal(operate(root, 'get', { id: a.id }).status, 'done');
  assert.equal(operate(root, 'board').tasks.length, 2);
});

test('projects are isolated and deleting never reuses ids', (t) => {
  const a = project(t); const b = project(t);
  const task = operate(a, 'create', { title: 'A' });
  assert.equal(operate(b, 'board').tasks.length, 0);
  operate(a, 'delete', { id: task.id });
  assert.equal(operate(a, 'create', { title: 'B' }).id, 'TASK-2');
  assert.throws(() => operate(null, 'board'), /Open eerst/);
});

test('subtasks cannot form cycles or become orphaned', (t) => {
  const root = project(t);
  const a = operate(root, 'create', { title: 'Parent' });
  const b = operate(root, 'create', { title: 'Child', parentId: a.id });
  assert.throws(() => operate(root, 'update', { id: a.id, patch: { parentId: b.id } }), /eigen bovenliggende/);
  assert.throws(() => operate(root, 'delete', { id: a.id }), /subtaken/);
  assert.throws(() => operate(root, 'create', { title: 'Missing', parentId: 'TASK-99' }), /bestaat niet/);
  operate(root, 'update', { id: b.id, patch: { parentId: null } });
  operate(root, 'delete', { id: a.id });
  assert.equal(operate(root, 'get', { id: b.id }).parentId, null);
});

test('invalid input and corrupted files are never silently overwritten', (t) => {
  const root = project(t);
  const task = operate(root, 'create', { title: 'Keep' });
  const file = path.join(root, '.stellar/tasks.json');
  const before = fs.readFileSync(file, 'utf8');
  for (const patch of [{ status: 'bad' }, { title: ' ' }, { labels: [1] }, { id: 'TASK-2' }]) {
    assert.throws(() => operate(root, 'update', { id: task.id, patch }));
    assert.equal(fs.readFileSync(file, 'utf8'), before);
  }
  fs.writeFileSync(file, '{broken');
  assert.throws(() => operate(root, 'create', { title: 'New' }), /niet overschreven/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{broken');
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['tasks.json']);
});
