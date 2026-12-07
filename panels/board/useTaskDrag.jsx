import { useEffect, useRef, useState } from 'react';

export default function useTaskDrag({ root, tasks, onMove }) {
  const latest = useRef({ tasks, onMove });
  latest.current = { tasks, onMove };
  const pending = useRef(null);
  const suppressUntil = useRef(0);
  const [drag, setDrag] = useState(null);

  const start = (event, task) => {
    if (event.button !== 0 || !event.isPrimary || pending.current?.active) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const column = latest.current.tasks.filter((item) => item.status === task.status);
    const beforeId = column[column.findIndex((item) => item.id === task.id) + 1]?.id || null;
    pending.current = { task, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: event.clientX, y: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top,
      width: rect.width, height: rect.height, active: false, inside: true,
      original: { status: task.status, beforeId }, target: { status: task.status, beforeId } };
  };

  useEffect(() => {
    let frame = 0;
    const paint = () => {
      const current = pending.current;
      if (current?.active) setDrag({ ...current, target: { ...current.target } });
    };
    const locate = () => {
      const current = pending.current;
      if (!current?.active || !root.current) return;
      const hit = document.elementFromPoint(current.x, current.y);
      const section = hit?.closest?.('[data-task-status]');
      current.inside = Boolean(section && root.current.contains(section));
      if (!current.inside) return;
      const status = section.dataset.taskStatus;
      // Staying in the existing gap must not oscillate between two neighbouring positions.
      const gap = section.querySelector('[data-task-placeholder]')?.getBoundingClientRect();
      if (gap && current.y >= gap.top && current.y <= gap.bottom) return;
      const cards = [...section.querySelectorAll('[data-task-id]')].filter((card) => card.dataset.taskId !== current.task.id);
      const before = cards.find((card) => {
        const rect = card.getBoundingClientRect();
        return current.y < rect.top + rect.height / 2;
      });
      current.target = { status, beforeId: before?.dataset.taskId || null };
    };
    const scroll = () => {
      const current = pending.current;
      const area = root.current?.querySelector('[data-task-scroll]');
      const horizontal = root.current?.querySelector('[data-task-horizontal-scroll]') || area;
      if (!current?.active || !area) return;
      const rect = area.getBoundingClientRect();
      const viewport = horizontal.getBoundingClientRect();
      if (current.x >= viewport.left && current.x <= viewport.right && current.y >= rect.top && current.y <= rect.bottom) {
        const edge = 36;
        const dy = current.y < rect.top + edge ? -8 : current.y > rect.bottom - edge ? 8 : 0;
        const dx = current.x < viewport.left + edge ? -8 : current.x > viewport.right - edge ? 8 : 0;
        if (dx || dy) { area.scrollBy(0, dy); horizontal.scrollBy(dx, 0); locate(); paint(); }
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (event) => {
      const current = pending.current;
      if (!current || event.pointerId !== current.pointerId) return;
      if (!(event.buttons & 1)) { finish(event, true); return; }
      current.x = event.clientX; current.y = event.clientY;
      if (!current.active) {
        if (Math.hypot(current.x - current.startX, current.y - current.startY) < 6) return;
        current.active = true;
        // Capture on the stable board, because the card itself can move to another column.
        try { root.current?.setPointerCapture(current.pointerId); } catch { /* detached pointer */ }
        frame = requestAnimationFrame(scroll);
      }
      event.preventDefault();
      locate(); paint();
    };
    const finish = (event, cancel = false) => {
      const current = pending.current;
      if (!current || (event?.pointerId !== undefined && event.pointerId !== current.pointerId)) return;
      pending.current = null;
      cancelAnimationFrame(frame);
      setDrag(null);
      try { if (root.current?.hasPointerCapture(current.pointerId)) root.current.releasePointerCapture(current.pointerId); } catch { /* pointer ended */ }
      if (!current.active) return;
      suppressUntil.current = Date.now() + 250;
      if (!cancel && current.inside && (current.target.status !== current.original.status || current.target.beforeId !== current.original.beforeId)) {
        latest.current.onMove(current.task, current.target);
      }
    };
    const up = (event) => finish(event);
    const cancel = (event) => finish(event, true);
    const key = (event) => { if (event.key === 'Escape' && pending.current?.active) { event.preventDefault(); finish(null, true); } };
    const blur = () => finish(null, true);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    window.addEventListener('blur', blur);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('blur', blur);
    };
  }, [root]);

  return { drag, start, canOpen: () => !pending.current?.active && Date.now() >= suppressUntil.current };
}
