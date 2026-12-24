// Audit Engine Inspections 1.16 (Audit Engine 3.67), Liam: "If a work order can be sent now then do so."
// WO on a feature now offers Send it now (choose the supplier, check the message and photos, the phone opens an
// email ready to go and you tap Send) or Park it (can't be sorted on the spot: it waits, with a day to come back
// to it). Finish & save asks about any WO that is neither. Work orders sent from the phone get their own numbers,
// WO-P0001, WO-P0002…, so they never clash with the computer's WO-0001 run. When the inspection is saved and
// Audit Engine files it, each one sent here is recorded on the property (with a copy of the email and its
// photos) and never asked about again; each parked one gets a follow-up on the day chosen.
// Uses the page's own helpers: CUR, PACK, save, esc, $, toast, setTitle, bar, room, overview, photoGet, isoDay.
(function () {
  'use strict';
  const st = document.createElement('style');
  st.textContent = `.wost{margin-top:8px;font-size:14px;border-radius:8px;padding:7px 9px}.wost.sent{background:#e3f3ea;color:#145c33}.wost.park{background:#eaf1fa;color:#24486f}
.worow{display:flex;gap:8px;margin-top:8px}.worow .btn{flex:1;text-align:center;margin:0;padding:9px 8px;font-size:15px}
.wopics{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px}.wopics label{position:relative;margin:0}.wopics img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block;border:3px solid transparent}
.wopics input{position:absolute;top:4px;left:4px;width:22px;height:22px;margin:0}.wopics input:checked+img{border-color:var(--blue)}
.woprev{white-space:pre-wrap;font-size:13px;background:#f7f9fa;border:1px solid var(--line);border-radius:8px;padding:8px;max-height:220px;overflow:auto}
.wochk{display:flex;gap:8px;align-items:flex-start;color:var(--ink);font-size:15px;margin:10px 0 0}.wochk input{width:22px;height:22px;flex:none;margin:0}
.woask{border:2px solid var(--ok)}`;
  document.head.appendChild(st);

  const pad = n => String(n).padStart(2, '0');
  const dayName = iso => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
  const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return isoDay(d); };
  const hm = iso => new Date(iso).toLocaleString('en-NZ', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const prop = () => ((PACK && PACK.properties) || []).find(x => x.id === CUR.propertyId) || {};
  const sups = () => (PACK && PACK.supplierList) || ((PACK && PACK.suppliers) || []).map(n => ({ name: n }));
  const supBy = n => sups().find(x => x.name.toLowerCase() === String(n || '').trim().toLowerCase());
  const jobOf = (r, it) => `${it.feature} (${r.name})`;

  // a supplier for the job: the one named, else by trade (plumber for a tap, electrician for a light…)
  const HINTS = [[/tap|shower|toilet|wc|leak|drip|drain|water|cylinder|basin|sink|plumb|pipe|spout/i, /plumb/i], [/light|power|switch|socket|smoke|alarm|heat ?pump|fan|oven|stove|hob|electr|wiring/i, /electr/i],
    [/lawn|hedge|tree|garden|weed|mow|section/i, /garden|lawn|landscap/i], [/gutter|roof|spout/i, /roof|gutter/i], [/glass|window|pane/i, /glaz|glass/i], [/lock|key|door|handle|hinge|fence|gate|deck|wall|floor|cupboard|drawer|clothes ?line/i, /handy|build|carpent|maint/i]];
  function guess(r, it) {
    if (it.woSupplier && supBy(it.woSupplier)) return supBy(it.woSupplier);
    const txt = `${it.feature} ${it.comment || ''} ${it.woMessage || ''}`;
    for (const [w, t] of HINTS) if (w.test(txt)) { const s = sups().find(x => t.test(x.trade || '') && x.email); if (s) return s; }
    return null;
  }

  // the phone's own work order numbers: WO-P0001… (highest of this phone's, Audit Engine's, and every inspection here)
  async function nextNumber() {
    let hi = Math.max(+localStorage.getItem('ae.woP') || 0, (PACK && PACK.woPhoneLast) || 0);
    for (const i of await inspAll()) for (const r of i.rooms) for (const it of r.items) { const m = /^WO-P(\d+)$/.exec(it.woNumber || ''); if (m) hi = Math.max(hi, +m[1]); }
    hi++; localStorage.setItem('ae.woP', String(hi));
    return 'WO-P' + String(hi).padStart(4, '0');
  }

  // the email, in the office's own wording from Settings > Emails (the same as the computer's work order email)
  function compose(o) {
    const w = prop().wo || {};
    const subj = o.urgent ? (w.urgSubject || w.subject) : o.quote && w.quoteSubject ? w.quoteSubject : w.subject;
    const body = o.urgent ? (w.urgBody || w.body) : o.quote && w.quoteBody ? w.quoteBody : w.body;
    const first = String(o.supplier || '').trim().split(/\s+/)[0] || '';
    const fill = t => String(t || '').split('{wo_number}').join(o.number).split('{supplier_name}').join(first).split('{wo_job}').join(o.job).split('{wo_details}').join(o.details || '-').split('{wo_date}').join(new Date().toLocaleDateString('en-NZ'));
    let s = subj ? fill(subj) : `Work order ${o.number}: ${o.job} at ${CUR.address}`;
    if (o.urgent && !/^URGENT/i.test(s)) s = 'URGENT: ' + s;
    const b = body ? fill(body) : `Hi ${first},\n\nPlease attend to the following at ${CUR.address}.\n\nWork order number: ${o.number}\nJob: ${o.job}\n${o.details || ''}\n\nPlease put the work order number on your invoice.\n\nKind regards,`;
    return { subject: s, body: b };
  }

  // ---------- inside the WO box on a feature ----------
  function box(r, it, k) {
    if (it.woState === 'sent') return `<div class="wost sent">✓ <b>Sent ${esc(it.woNumber)}</b> to ${esc(it.woSupplier || it.woEmail)} · ${esc(hm(it.woSentAt))}${it.woPhotoIds && it.woPhotoIds.length ? ' · ' + it.woPhotoIds.length + ' photo(s)' : ''}<div class="small">Audit Engine records it when you save this inspection. <a href="#" data-wagain="${k}">Open the email again</a></div></div>`;
    if (it.woState === 'parked') return `<div class="wost park">⏸ <b>Parked</b>: come back to it ${esc(dayName(it.woPark))}${it.woWhy ? ' · ' + esc(it.woWhy) : ''}</div><div class="worow"><button class="btn primary" data-wsend="${k}">Send it now</button><button class="btn" data-wpark="${k}">Change the day</button></div>`;
    return `<div class="worow"><button class="btn primary" data-wsend="${k}">Send it now</button><button class="btn" data-wpark="${k}">Park it</button></div><div class="small muted" style="margin-top:4px">Send it now if you can. Park it only if it can\u2019t be sorted on the spot.</div>`;
  }
  function bind(r, ri) {
    // a work order already sent stays on record: WO can't be taken off it
    document.querySelectorAll('[data-wo]').forEach(b => { const it = r.items[+b.dataset.wo]; if (it && it.woState === 'sent') b.onclick = () => toast(`Already sent as ${it.woNumber}: it stays on record.`, 4000); });
    document.querySelectorAll('[data-wsend]').forEach(b => b.onclick = () => sendScreen(ri, +b.dataset.wsend, () => room(ri)));
    document.querySelectorAll('[data-wpark]').forEach(b => b.onclick = () => parkSheet(ri, +b.dataset.wpark, () => { const y = window.scrollY; room(ri); window.scrollTo(0, y); }));
    document.querySelectorAll('[data-wagain]').forEach(a => a.onclick = e => { e.preventDefault(); sendScreen(ri, +a.dataset.wagain, () => room(ri)); });
  }

  // ---------- Park it ----------
  function parkSheet(ri, k, after) {
    const r = CUR.rooms[ri], it = r.items[k];
    const ov = document.createElement('div'); ov.className = 'cam'; ov.style.background = 'rgba(0,0,0,.45)'; ov.style.justifyContent = 'flex-end';
    const days = [['Tomorrow', addDays(1)], ['In 3 days', addDays(3)], ['Next Monday', nextMonday()], ['In a week', addDays(7)]];
    let pick = it.woPark || addDays(1);
    ov.innerHTML = `<div class="card" style="margin:0;border-radius:14px 14px 0 0;color:var(--ink);padding-bottom:calc(env(safe-area-inset-bottom) + 14px)"><b>Park: ${esc(jobOf(r, it))}</b>
      <div class="small muted">It waits for you, and Audit Engine reminds you on the day. Send it now instead if you can.</div>
      <label>Come back to it</label><div class="chips">${days.map(([n, d]) => `<button class="chip" data-d="${d}">${n}</button>`).join('')}</div><input type="date" id="woPD" value="${pick}">
      <label>Why can\u2019t it go now? (optional)</label><input id="woPW" value="${esc(it.woWhy || '')}" placeholder="e.g. Need to ask the owner first, or no supplier yet">
      <div class="row" style="margin-top:12px"><button class="btn" id="woPX" style="flex:1">Cancel</button><button class="btn primary" id="woPS" style="flex:1">Park it</button></div></div>`;
    document.body.appendChild(ov);
    const mark = () => ov.querySelectorAll('[data-d]').forEach(c => c.classList.toggle('on', c.dataset.d === $('woPD').value));
    ov.querySelectorAll('[data-d]').forEach(c => c.onclick = () => { $('woPD').value = c.dataset.d; mark(); }); mark();
    $('woPD').onchange = mark;
    $('woPX').onclick = () => ov.remove();
    ov.onclick = e => { if (e.target === ov) ov.remove(); };
    $('woPS').onclick = async () => {
      const d = $('woPD').value || addDays(1);
      Object.assign(it, { woState: 'parked', woPark: d, woWhy: $('woPW').value.trim() }); await save(); ov.remove();
      toast('Parked until ' + dayName(d)); after && after();
    };
  }

  // ---------- Send it now ----------
  let FILES = []; // the photos, ready before the tap (the iPhone only opens the email straight from a tap)
  const urls = [];
  async function sendScreen(ri, k, back) {
    const r = CUR.rooms[ri], it = r.items[k], pp = prop();
    if (!it.woNumber) { it.woNumber = await nextNumber(); await save(); }
    while (urls.length) URL.revokeObjectURL(urls.pop());
    window.scrollTo(0, 0);
    setTitle('Send ' + it.woNumber, back);
    const g = guess(r, it);
    const sup = it.woSupplier || (g && g.name) || '';
    const email = it.woEmail || (supBy(sup) && supBy(sup).email) || (g && g.email) || '';
    const lim = pp.spendLimit ? '$' + Math.round(pp.spendLimit) : '';
    const mine = r.photos.filter(p => p.item && p.item === it.id), pics = mine.length ? mine.concat(r.photos.filter(p => !mine.includes(p))) : r.photos.slice();
    const on = new Set(it.woPhotoIds || (mine.length ? mine.map(p => p.id) : r.photos.slice(-3).map(p => p.id)));
    $('main').innerHTML = `<div class="card"><b>${esc(jobOf(r, it))}</b><div class="small muted">${esc(CUR.address)}${pp.tenants ? ' · ' + esc(pp.tenants) : ''}</div>
      <label>Supplier</label><input id="woS" list="suplist" value="${esc(sup)}" placeholder="Start typing a name">
      <label>Their email</label><input id="woE" type="email" value="${esc(email)}" placeholder="name@example.co.nz" autocapitalize="off">
      ${g && !it.woSupplier ? `<div class="small muted" style="margin-top:3px">Suggested from their trade (${esc(g.trade || '')}). Change it if it\u2019s someone else.</div>` : ''}
      <label>Message for the supplier</label><textarea id="woM" rows="3">${esc(it.woMessage || it.comment || '')}</textarea>
      <label class="wochk"><input type="checkbox" id="woU" ${it.woUrgent ? 'checked' : ''}> <span>Urgent (an emergency: no notice to the tenant needed)</span></label>
      ${lim ? `<label class="wochk"><input type="checkbox" id="woQ" ${it.woQuote !== false ? 'checked' : ''}> <span>Ask for a quote first if it will cost more than ${lim} (the owner\u2019s limit without asking)</span></label>` : ''}</div>
      <div class="card"><b>Photos to send</b> <span class="small muted" id="woPN"></span>${pics.length ? `<div class="wopics" id="woPics"></div>` : '<div class="small muted">No photos in this room yet. Take some on the room page first, or send it without.</div>'}</div>
      <div class="card"><b>The email</b><div class="small muted" id="woSubj" style="margin:4px 0"></div><div class="woprev" id="woB"></div></div>
      <div id="woAsk"></div>
      <button class="btn full" id="woNo">Open the email without photos</button>
      <p class="small muted" style="margin:4px 2px">An iPhone won\u2019t let a web app put photos into an email by itself, or fill in who it goes to when there are photos. So <b>Open the email with photos</b> copies the supplier\u2019s address first: choose <b>Mail</b>, tap <b>To</b>, then <b>Paste</b>, check it and tap <b>Send</b>. Without photos, everything is filled in.</p>`;
    const opts = () => ({ number: it.woNumber, supplier: $('woS').value.trim(), job: jobOf(r, it), details: $('woM').value.trim(), urgent: $('woU').checked, quote: $('woQ') ? $('woQ').checked : false });
    const draw = () => { const m = compose(opts()); $('woSubj').textContent = 'Subject: ' + m.subject; $('woB').textContent = m.body; return m; };
    const keep = async () => { Object.assign(it, { woSupplier: $('woS').value.trim(), woEmail: $('woE').value.trim(), woMessage: $('woM').value, woUrgent: $('woU').checked, woQuote: $('woQ') ? $('woQ').checked : false, woPhotoIds: [...on] }); await save(); };
    const ready = async () => { // the photos as files, made before the tap
      const list = [];
      for (const p of pics) if (on.has(p.id)) { const x = await photoGet(p.id); if (x) list.push(new File([x.blob], `${it.woNumber} photo ${list.length + 1}.jpg`, { type: 'image/jpeg' })); }
      FILES = list; if ($('woPN')) $('woPN').textContent = list.length ? `· ${list.length} ticked` : '· none ticked';
      bar(`<button class="btn" id="woBk">Back</button><button class="btn primary" id="woGo">${list.length ? 'Open the email with ' + list.length + ' photo' + (list.length > 1 ? 's' : '') : 'Open the email'}</button>`);
      $('woBk').onclick = async () => { await keep(); back(); };
      $('woGo').onclick = () => open(list.length > 0);
    };
    if (pics.length) {
      let h = '';
      for (const p of pics) { const x = await photoGet(p.id); if (!x) continue; const u = URL.createObjectURL(x.blob); urls.push(u); h += `<label><input type="checkbox" data-pid="${p.id}" ${on.has(p.id) ? 'checked' : ''}><img src="${u}" alt=""></label>`; }
      $('woPics').innerHTML = h;
      $('woPics').querySelectorAll('[data-pid]').forEach(c => c.onchange = async () => { if (c.checked) on.add(c.dataset.pid); else on.delete(c.dataset.pid); await keep(); ready(); });
    }
    $('woS').oninput = () => { const s = supBy($('woS').value); if (s && s.email) $('woE').value = s.email; draw(); };
    ['woM', 'woU', 'woQ'].forEach(id => { if ($(id)) $(id).oninput = $(id).onchange = draw; });
    ['woS', 'woE', 'woM', 'woU', 'woQ'].forEach(id => { if ($(id)) $(id).addEventListener('change', keep); });
    draw(); await ready();
    $('woNo').onclick = () => open(false);

    // opens the email: straight from the tap (no waiting first), then asks whether it went
    function open(withPhotos) {
      const to = $('woE').value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { toast('Type the supplier\u2019s email address first', 4000); $('woE').focus(); return; }
      if (!$('woS').value.trim()) { toast('Who is it for? Type the supplier\u2019s name', 4000); $('woS').focus(); return; }
      const m = draw();
      it.woSubject = m.subject; it.woBody = m.body; keep();
      const mailto = () => { location.href = `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`; asked(withPhotos ? 'mailto-photos' : 'mailto'); };
      if (!withPhotos || !FILES.length) return mailto();
      const data = { files: FILES, title: m.subject, text: m.body };
      if (!(navigator.canShare && navigator.canShare({ files: FILES }))) { toast('This phone can\u2019t attach photos here: the email opens without them', 5000); return mailto(); }
      try { if (navigator.clipboard) navigator.clipboard.writeText(to).catch(() => {}); } catch (e) {}
      navigator.share(data).then(() => asked('share')).catch(e => { if (e && e.name === 'AbortError') toast('Not sent. Tap it again when you\u2019re ready.'); else { toast('The photos couldn\u2019t be attached: the email opens without them', 5000); mailto(); } });
    }
    // after the email opened: did it go? (only you know: the phone can't see your Mail app)
    function asked(how) {
      $('woAsk').innerHTML = `<div class="card woask"><b>Did you send it?</b><div class="small muted">${how === 'share' ? 'The supplier\u2019s address was copied: in Mail, tap To, then Paste.' : 'Check it in Mail and tap Send.'}</div>
        <div class="row" style="margin-top:8px"><button class="btn" id="woNot" style="flex:1">Not yet</button><button class="btn primary" id="woYes" style="flex:1">Yes, I sent it</button></div></div>`;
      $('woAsk').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('woNot').onclick = () => { $('woAsk').innerHTML = ''; toast('Still to send. Tap it again when you\u2019re ready.'); };
      $('woYes').onclick = async () => {
        await keep();
        Object.assign(it, { woState: 'sent', woSentAt: new Date().toISOString(), woHow: how === 'share' ? 'photos' : 'email', woPhotoIds: how === 'share' ? [...on] : [] });
        delete it.woPark; delete it.woWhy; await save();
        if (navigator.vibrate) navigator.vibrate(20);
        toast(`${it.woNumber} sent. Audit Engine records it when you save this inspection.`, 4000); back();
      };
    }
  }

  // ---------- Finish & save: every WO sent or parked first ----------
  const unsent = () => { const o = []; (CUR.rooms || []).forEach((r, ri) => r.items.forEach((it, k) => { if (it.wo && !it.woState) o.push([ri, k]); })); return o; };
  function stop() {
    const u = unsent(); if (!u.length) return false;
    window.scrollTo(0, 0); setTitle('Work orders', overview);
    const again = () => { if (unsent().length) stop(); else finish(true); };
    $('main').innerHTML = `<div class="card"><b>${u.length} work order${u.length > 1 ? 's' : ''} not sent or parked yet</b><div class="small muted">Send each one now if you can, while you\u2019re here. Park it only if it can\u2019t be sorted on the spot.</div>
      ${u.map(([ri, k]) => { const r = CUR.rooms[ri], it = r.items[k]; return `<div class="item" style="display:block"><b>${esc(jobOf(r, it))}</b><div class="small muted">${esc(it.woMessage || it.comment || '')}</div><div class="worow"><button class="btn primary" data-s="${ri}:${k}">Send it now</button><button class="btn" data-p="${ri}:${k}">Park it</button></div></div>`; }).join('')}</div>
      <button class="btn full" id="woAllP">Park ${u.length > 1 ? 'them all' : 'it'} until tomorrow</button>`;
    document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const [ri, k] = b.dataset.s.split(':').map(Number); sendScreen(ri, k, again); });
    document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const [ri, k] = b.dataset.p.split(':').map(Number); parkSheet(ri, k, again); });
    $('woAllP').onclick = async () => { const d = addDays(1); unsent().forEach(([ri, k]) => Object.assign(CUR.rooms[ri].items[k], { woState: 'parked', woPark: d })); await save(); toast('Parked until ' + dayName(d)); finish(true); };
    bar('<button class="btn" id="woRb">Back to the rooms</button>'); $('woRb').onclick = overview;
    return true;
  }

  // ---------- into the saved inspection (Audit Engine reads these) ----------
  function toZip(cur, out) {
    cur.rooms.forEach((r, ri) => {
      const name = {}; r.photos.forEach((p, i) => { const o = out.rooms[ri].photos[i]; if (o && o.file) name[p.id] = o.file; });
      r.items.forEach((it, k) => {
        const o = out.rooms[ri].items[k]; if (!o || !it.wo || !it.woState) return;
        if (it.woState === 'sent') Object.assign(o, { woState: 'sent', woNumber: it.woNumber, woSentAt: it.woSentAt, woEmail: it.woEmail || '', woSupplier: it.woSupplier || '', woUrgent: !!it.woUrgent, woQuote: !!it.woQuote,
          woSubject: it.woSubject || '', woBody: it.woBody || '', woPhotos: (it.woPhotoIds || []).map(id => name[id]).filter(Boolean) });
        else Object.assign(o, { woState: 'parked', woPark: it.woPark || '', woMessage: [o.woMessage, it.woWhy ? '(Parked: ' + it.woWhy + ')' : ''].filter(Boolean).join(' ') });
      });
    });
  }

  // ---------- the inspections list: one clear list of parked and sent work orders ----------
  function homeCard(list) {
    const park = [], sent = [];
    for (const i of list) i.rooms.forEach((r, ri) => r.items.forEach((it, k) => { if (!it.wo) return; if (it.woState === 'parked') park.push({ i, r, ri, it, k }); else if (it.woState === 'sent') sent.push({ i, r, it }); }));
    if (!park.length && !sent.length) return '';
    park.sort((a, b) => (a.it.woPark || '').localeCompare(b.it.woPark || ''));
    sent.sort((a, b) => (b.it.woSentAt || '').localeCompare(a.it.woSentAt || ''));
    const got = new Set((PACK && PACK.woPhoneGot) || []), td = isoDay(new Date());
    let h = '';
    if (park.length) h += `<h3>Parked work orders</h3><div class="card">${park.map(x => `<div class="item" data-wpk="${x.i.id}|${x.ri}|${x.k}"><div><b>${esc(jobOf(x.r, x.it))}</b><div class="small muted">${esc(x.i.address)} · ${x.i.savedAt ? 'with Audit Engine to finish' : 'tap to send it now'}</div></div><span class="badge" style="${x.it.woPark && x.it.woPark <= td ? 'background:#eaf1fa;color:#24486f;font-weight:700' : ''}">${x.it.woPark ? esc(dayName(x.it.woPark)) : ''}</span></div>`).join('')}
      <p class="small muted">Once the inspection is saved, a parked work order goes to Audit Engine, which reminds you on its day. Swipe one to the left if it isn\u2019t needed (before the inspection is saved).</p></div>`;
    if (sent.length) h += `<h3>Sent from this phone</h3><div class="card">${sent.slice(0, 8).map(x => `<div class="item"><div><b>${esc(x.it.woNumber)}</b> ${esc(jobOf(x.r, x.it))}<div class="small muted">${esc(x.i.address)} · ${esc(x.it.woSupplier || '')} · ${esc(hm(x.it.woSentAt))}</div></div><span class="badge ${got.has(x.it.woNumber) ? 'done' : ''}">${got.has(x.it.woNumber) ? 'Audit Engine has it ✓' : x.i.savedAt ? 'Saved' : 'Save the inspection'}</span></div>`).join('')}</div>`;
    return h;
  }
  function bindHome() {
    document.querySelectorAll('[data-wpk]').forEach(el => {
      const [id, ri, k] = el.dataset.wpk.split('|');
      el.onclick = async () => { CUR = await inspGet(id); if (!CUR) return home(); if (CUR.savedAt) return overview(); sendScreen(+ri, +k, () => room(+ri)); };
      if (window.AESwipe && !el.textContent.includes('with Audit Engine')) AESwipe.add(el, { label: 'Not needed', onDelete: async () => {
        const i = await inspGet(id); if (!i) return; const it = i.rooms[+ri].items[+k], was = JSON.parse(JSON.stringify(it));
        Object.assign(it, { wo: false }); delete it.woState; delete it.woPark; delete it.woWhy;
        i.updated = new Date().toISOString(); await inspPut(i); await home();
        AESwipe.undo('Work order taken off.', async () => { const j = await inspGet(id); if (!j) return; j.rooms[+ri].items[+k] = was; j.updated = new Date().toISOString(); await inspPut(j); home(); });
      } });
    });
  }

  // 1.17 (Audit Engine 3.73): guess is also used by the phone app's Work orders app (docs/app/workorders), which shares
  // compose and nextNumber, so every work order sent from a phone is in the one WO-P run.
  window.WO = { box, bind, stop, toZip, homeCard, bindHome, sendScreen, parkSheet, unsent, compose, nextNumber, guess };
})();
