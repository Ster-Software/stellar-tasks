import { tools, z } from 'stellar/extension';
import { STATUSES, PRIORITIES, TYPES } from './lib/store.mjs';
import { run } from './lib/service.mjs';

const id = z.string().regex(/^TASK-\d+$/).describe('Taak-id uit tasks_list, bijvoorbeeld TASK-1.');
const revision = z.number().int().positive().optional().describe('Verwachte revisie; voorkomt overschrijven van tussentijdse wijzigingen.');
const fields = {
  title: z.string().trim().min(1).max(240),
  description: z.string().max(50000).optional(),
  status: z.enum(Object.keys(STATUSES)).optional(),
  priority: z.enum(Object.keys(PRIORITIES)).optional(),
  type: z.enum(Object.keys(TYPES)).optional(),
  labels: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  parentId: id.nullable().optional().describe('Bovenliggende taak, of null om los te maken.'),
};
const definitions = [
  ['board', 'Takenbord', 'Het volledige takenbord van het huidige project, met kolommen, taken en reacties.', undefined, true],
  ['list', 'Taken zoeken', 'Zoekt taken en bugs van het huidige project. Opslag: .stellar/tasks.json.', {
    query: z.string().optional(), status: fields.status, priority: fields.priority, type: fields.type, label: z.string().optional(),
  }, true],
  ['get', 'Taak lezen', 'Leest een taak inclusief omschrijving, chatverwijzing, reacties en revisie.', { id }, true],
  ['create', 'Taak aanmaken', 'Maakt een taak, bug, idee of subtaak in het huidige project. Standaard in backlog.', fields, false],
  ['update', 'Taak wijzigen', 'Wijzigt alleen de opgegeven velden, zoals status, prioriteit, labels of omschrijving. Gebruik revision bij wijzigingen op basis van eerder gelezen gegevens.', {
    id, revision, patch: z.object({ ...fields, title: fields.title.optional() }).strict(),
  }, false],
  ['comment', 'Reactie toevoegen', 'Voegt een reactie toe aan een taak.', { id, revision, text: z.string().trim().min(1).max(10000) }, false],
  ['move', 'Taak verplaatsen', 'Verplaatst een taak of bug naar een kolom en bewaart de volgorde. beforeId plaatst de taak vóór die taak in dezelfde doelkolom; null of weglaten plaatst hem onderaan.', {
    id, revision, status: z.enum(Object.keys(STATUSES)), beforeId: id.nullable().optional(),
  }, false],
  ['delete', 'Taak verwijderen', 'Verwijdert een taak en zijn reacties. Een taak met subtaken kan pas weg nadat deze zijn verplaatst of verwijderd.', { id, revision }, false],
];
for (const [operation, title, description, input, readOnly] of definitions) {
  tools.register(operation, { title, description, input, readOnly, run: (args, context) => run(operation, args, context) });
}
