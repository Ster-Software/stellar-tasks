// A local preview only. The persisted move still runs through the store's revision check on release.
export function projectMove(tasks, id, target) {
  const task = tasks.find((item) => item.id === id);
  if (!task || !target || target.beforeId === id) return tasks;
  const remaining = tasks.filter((item) => item.id !== id);
  let index = target.beforeId ? remaining.findIndex((item) => item.id === target.beforeId) : -1;
  if (index < 0) {
    for (let i = 0; i < remaining.length; i += 1) if (remaining[i].status === target.status) index = i + 1;
    if (index < 0) index = remaining.length;
  }
  remaining.splice(index, 0, { ...task, status: target.status });
  return remaining;
}
