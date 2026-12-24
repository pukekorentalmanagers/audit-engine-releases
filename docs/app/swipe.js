// Audit Engine phone apps: swipe left on a row to show a red Delete button, as on an iPhone.
// A long swipe deletes straight away. Every delete offers Undo for a few seconds.
// Used by the one phone app's Follow-ups and by Inspections (also when opened on its own).
//   AESwipe.add(rowElement, { label: 'Delete', onDelete: async () => {...} })
//   AESwipe.undo('Deleted from this phone', async () => {...put it back...})
(function () {
  if (window.AESwipe) return;
  const W = 92; // width of the red button
  const st = document.createElement('style');
  st.textContent = `.sw{position:relative;overflow:hidden}
.sw>.sw-row{position:relative;z-index:1;background:#fff;touch-action:pan-y;transition:transform .2s ease;will-change:transform}
.sw.drag>.sw-row{transition:none}
.sw>.sw-del{position:absolute;top:0;bottom:0;right:0;width:${W}px;border:0;margin:0;background:#EA1B2B;color:#fff;font:600 16px -apple-system,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;padding:0 6px;transition:width .15s}
.sw.gone{transition:max-height .2s ease,opacity .2s;opacity:0}
.sw-undo{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 84px);background:#222;color:#fff;padding:8px 8px 8px 14px;border-radius:10px;z-index:60;max-width:92vw;width:max-content;font:15px -apple-system,system-ui,sans-serif;display:flex;align-items:center;gap:12px;box-shadow:0 4px 18px rgba(0,0,0,.25)}
.sw-undo button{background:#fff;color:#0A2F41;border:0;border-radius:8px;padding:8px 14px;font:600 15px -apple-system,system-ui,sans-serif}`;
  document.head.appendChild(st);
  let open = null;
  const shut = w => { if (!w) return; w.querySelector('.sw-row').style.transform = ''; if (open === w) open = null; };
  document.addEventListener('pointerdown', e => { if (open && !open.contains(e.target)) shut(open); }, true);
  document.addEventListener('scroll', () => shut(open), true);

  function add(row, o) {
    if (!row || row.closest('.sw')) return;
    const bt = getComputedStyle(row).borderTop;
    const w = document.createElement('div'); w.className = 'sw'; w.style.borderTop = bt;
    row.parentNode.insertBefore(w, row); w.appendChild(row);
    row.classList.add('sw-row'); row.style.borderTop = '0';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sw-del'; b.textContent = o.label || 'Delete';
    w.appendChild(b);
    let x0 = 0, y0 = 0, base = 0, dx = 0, mode = '', id = null, moved = false;
    const set = v => { row.style.transform = v ? `translateX(${v}px)` : ''; b.style.width = Math.max(W, -v) + 'px'; };
    const go = async () => {
      w.style.maxHeight = w.offsetHeight + 'px'; set(-w.offsetWidth); w.classList.add('gone');
      requestAnimationFrame(() => { w.style.maxHeight = '0'; });
      open = null;
      try { await o.onDelete(); } catch (e) { w.classList.remove('gone'); w.style.maxHeight = ''; set(0); }
    };
    row.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button) return;
      if (e.target.closest('input,textarea,select')) return; // let people select text
      x0 = e.clientX; y0 = e.clientY; base = open === w ? -W : 0; dx = 0; mode = ''; id = e.pointerId; moved = false;
      if (open && open !== w) shut(open);
    });
    row.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!mode) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; mode = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (mode === 'x') { w.classList.add('drag'); try { row.setPointerCapture(id); } catch (er) {} } }
      if (mode !== 'x') return;
      moved = true; dx = Math.min(0, base + mx); set(dx);
    });
    const end = e => {
      if (e.pointerId !== id) return; id = null; w.classList.remove('drag');
      if (mode !== 'x') return;
      if (dx < -Math.max(W * 2.2, w.offsetWidth * 0.6)) return go();
      if (dx < -W / 2) { set(-W); open = w; } else { set(0); if (open === w) open = null; }
    };
    row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
    // a swipe is not a tap: stop the row opening
    w.addEventListener('click', e => { if (moved && w.contains(e.target) && e.target !== b) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    b.addEventListener('click', e => { e.stopPropagation(); go(); });
  }

  let undoEl = null, undoT = null;
  function undo(msg, fn, ms) {
    if (undoEl) undoEl.remove(); clearTimeout(undoT);
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'sw-undo'; t.setAttribute('role', 'status');
    const s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
    if (fn) { const u = document.createElement('button'); u.type = 'button'; u.textContent = 'Undo'; u.onclick = async () => { t.remove(); undoEl = null; clearTimeout(undoT); await fn(); }; t.appendChild(u); }
    document.body.appendChild(t); undoEl = t;
    undoT = setTimeout(() => { t.remove(); if (undoEl === t) undoEl = null; }, ms || 7000);
  }
  window.AESwipe = { add, undo, shut: () => shut(open) };
})();
