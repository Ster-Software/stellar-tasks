import { useLayoutEffect, useRef } from 'react';

// FLIP: animate only the cards displaced by a changed preview, never the pointer-following card.
export default function useTaskAnimation(root, layoutKey, draggingId) {
  const previous = useRef(new Map());
  useLayoutEffect(() => {
    const nodes = [...(root.current?.querySelectorAll('[data-task-id]') || [])];
    const next = new Map();
    const area = root.current?.querySelector('[data-task-scroll]');
    const horizontal = root.current?.querySelector('[data-task-horizontal-scroll]') || area;
    const scrollLeft = horizontal?.scrollLeft || 0; const scrollTop = area?.scrollTop || 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const node of nodes) {
      const id = node.dataset.taskId;
      const before = previous.current.get(id);
      let x = 0; let y = 0;
      if (before?.node === node) {
        const transform = getComputedStyle(node).transform;
        if (transform && transform !== 'none') { const matrix = new DOMMatrixReadOnly(transform); x = matrix.m41; y = matrix.m42; }
      }
      for (const animation of node.getAnimations()) if (animation.id === 'task-position') animation.cancel();
      const rect = node.getBoundingClientRect();
      next.set(id, { left:rect.left, top:rect.top, node, scrollLeft, scrollTop });
      if (!reduced && id !== draggingId && before && node.animate) {
        const dx = before.left + x - rect.left - (scrollLeft - before.scrollLeft);
        const dy = before.top + y - rect.top - (scrollTop - before.scrollTop);
        if (Math.abs(dx) + Math.abs(dy) > 1) node.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}], {id:'task-position',duration:180,easing:'cubic-bezier(0.2,0.8,0.2,1)'});
      }
    }
    previous.current = next;
  }, [root,layoutKey,draggingId]);
}
