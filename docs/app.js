'use strict';
/* Indian Mythology - frontend (no framework). All user text is inserted with textContent (XSS safe). */

const STATIC = !!window.STATIC_MODE; // GitHub Pages version: no server, data comes from data/*.json
const state = { owner: false, sections: [], lang: localStorage.getItem('im-lang') || 'hi', limits: { maxImageMb: 10, maxVideoMb: 90 } };
const tr = (obj, field) => { const v = obj && (state.lang === 'en' ? obj[field + '_en'] : state.lang === 'gu' ? obj[field + '_gu'] : obj[field]); return (v && String(v).trim()) || (obj && obj[field]) || ''; };
const langLabel = () => state.lang === 'en' ? 'English' : state.lang === 'gu' ? 'ગુજરાતી' : 'हिन्दी';
const itemCount = w => Number(w.folder_count || 0) + Number(w.entry_count || 0);
const NOUN = { granth: 'Granth', puran: 'Puran', ved: 'Ved', articles: 'Category' };

// ---------- helpers ----------
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => { if (c != null && c !== false) el.append(c); });
  return el;
}
const $ = (s, r = document) => r.querySelector(s);

async function api(path, opts = {}) {
  if (STATIC) return staticApi(path);
  const init = { method: opts.method || 'GET', headers: {} };
  if (init.method !== 'GET' && init.method !== 'HEAD') {
  }
  if (opts.json) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
  const res = await fetch(path, init);
  let data = null;
  try { data = await res.json(); } catch (_) { /* ignore */ }
  if (!res.ok) throw new Error((data && data.error) || 'Kuch galat ho gaya.');
  return data;
}


// ---------- static (GitHub Pages) data layer ----------
let _idx = null, _search = null;
async function getJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('Ye page nahi mila.');
  return r.json();
}
async function loadIndex() { return _idx || (_idx = await getJson('data/index.json')); }

// GitHub Pages data freshness: quietly check the exported index every minute.
let _lastGenerated = null;
async function checkStaticUpdates() {
  if (!STATIC) return;
  try {
    const r = await fetch('data/index.json?check=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const latest = await r.json();
    if (_lastGenerated && latest.generated && latest.generated !== _lastGenerated) {
      const y = window.scrollY;
      _idx = latest; _search = null; _lastGenerated = latest.generated;
      await route(); window.scrollTo(0, y);
    } else if (latest.generated) { _lastGenerated = latest.generated; }
  } catch (_) { /* keep the currently loaded content if temporarily offline */ }
}
function startStaticAutoRefresh() {
  if (!STATIC) return;
  setInterval(checkStaticUpdates, 60000);
  window.addEventListener('focus', checkStaticUpdates);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkStaticUpdates(); });
}

async function staticApi(path) {
  const u = new URL(path, 'http://static.local');
  const p = u.pathname;
  const idx = await loadIndex();
  let m;
  if (p === '/api/me') return { owner: false };
  if (p === '/api/sections') return idx.sections;
  if (p === '/api/recent') return idx.recent;
  if (p === '/api/works') { const parentId = u.searchParams.get('parent_id'); return idx.works.filter(w => w.section === u.searchParams.get('section') && (parentId ? String(w.parent_id) === parentId : w.parent_id == null)); }
  if ((m = p.match(/^\/api\/works\/(\d+)$/))) {
    const work = idx.works.find(w => String(w.id) === m[1]);
    if (!work) throw new Error('Ye granth/category nahi mili.');
    return { work, entries: idx.entries.filter(e => e.work_id === work.id), folders: idx.works.filter(w => String(w.parent_id) === String(work.id)) };
  }
  if ((m = p.match(/^\/api\/entries\/(\d+)$/))) return getJson('data/entries/' + m[1] + '.json');
  if (p === '/api/search') return staticSearch(u.searchParams.get('q') || '');
  throw new Error('Is website me ye kaam allowed nahi hai.');
}

async function staticSearch(q) {
  q = q.trim();
  if (q.length < 2) return { works: [], entries: [] };
  const needle = q.toLowerCase();
  const idx = await loadIndex();
  const works = idx.works.filter(w => [w.title,w.summary,w.title_en,w.summary_en,w.title_gu,w.summary_gu].join(' ').toLowerCase().includes(needle)).slice(0, 20)
    .map(w => ({ id: w.id, section: w.section, title: w.title, summary: w.summary }));
  if (!_search) _search = await getJson('data/search.json');
  const entries = [];
  for (const e of _search) {
    const searchable = [e.title,e.body,e.title_en,e.body_en,e.title_gu,e.body_gu].join(' ').toLowerCase();
    const i = searchable.indexOf(needle);
    if (i < 0) continue;
    entries.push({ id: e.id, title: e.title, title_en: e.title_en, title_gu: e.title_gu, work_title: e.work_title, section: e.section,
      snippet: i >= 0 ? searchable.slice(Math.max(0, i - 40), i + 100) : '' });
    if (entries.length >= 40) break;
  }
  return { works, entries };
}

function downloadTextEl(entry) {
  if (!STATIC) return h('a', { class: 'btn', href: `/api/entries/${entry.id}/download`, text: 'Text download karein' });
  return h('button', { class: 'btn', text: 'Text download karein', onclick: () => {
    const blob = new Blob(['\uFEFF' + entry.title + '\n\n' + entry.body + '\n'], { type: 'text/plain;charset=utf-8' });
    const link = h('a', { href: URL.createObjectURL(blob), download: (entry.title.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'text') + '.txt' });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  } });
}

function sectionByKey(k) { return state.sections.find(s => s.key === k); }
function dateOnly(s) { return String(s || '').slice(0, 10); }
function crumbs(parts) {
  const out = [];
  parts.forEach((p, i) => {
    if (i) out.push(h('span', { text: '›' }));
    out.push(p.href ? h('a', { href: p.href, text: p.text }) : document.createTextNode(p.text));
  });
  return h('div', { class: 'crumbs' }, out);
}
function setTitle(t) { document.title = t ? t + ' - Indian Mythology' : 'Indian Mythology'; }

// ---------- modal / forms ----------
function openForm({ title, fields, submitLabel, quote, onSubmit }) {
  const root = $('#modal-root');
  const errEl = h('p', { class: 'err', hidden: true });
  const barFill = h('i');
  const bar = h('div', { class: 'bar', hidden: true }, barFill);
  const inputs = {};
  const fieldEls = fields.map(f => {
    let input;
    if (f.type === 'textarea') input = h('textarea', { id: 'f-' + f.name, rows: f.rows || 6 });
    else if (f.type === 'file') input = h('input', { id: 'f-' + f.name, type: 'file', accept: f.accept || '' });
    else input = h('input', { id: 'f-' + f.name, type: f.type || 'text' });
    if (f.value != null && f.type !== 'file') input.value = f.value;
    if (f.maxlength) input.maxLength = f.maxlength;
    inputs[f.name] = input;
    return h('div', { class: 'field' },
      h('label', { for: 'f-' + f.name, text: f.label }), input,
      f.hint ? h('div', { class: 'hint', text: f.hint }) : null);
  });
  const cancel = h('button', { type: 'button', class: 'btn', text: 'Raddh karein' });
  const submit = h('button', { type: 'submit', class: 'btn primary', text: submitLabel || 'Save karein' });
  const form = h('form', {}, quote ? h('blockquote', { class: 'quote', text: quote }) : null,
    fieldEls, errEl, bar, h('div', { class: 'modal-actions' }, cancel, submit));
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('h2', { text: title }), form);
  const overlay = h('div', { class: 'overlay' }, box);

  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  cancel.addEventListener('click', close);
  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });

  const ui = {
    close,
    error(msg) { errEl.textContent = msg; errEl.hidden = !msg; },
    progress(p) { bar.hidden = false; barFill.style.width = Math.round(p * 100) + '%'; }
  };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    ui.error('');
    const data = {};
    for (const f of fields) data[f.name] = f.type === 'file' ? inputs[f.name].files[0] : inputs[f.name].value;
    submit.disabled = true;
    try { await onSubmit(data, ui); }
    catch (err) { ui.error(err.message); submit.disabled = false; bar.hidden = true; }
  });
  root.append(overlay);
  const first = Object.values(inputs)[0];
  if (first) first.focus();
  return ui;
}

// Upload with progress (XHR so big videos show progress)
function uploadMedia(entryId, file, caption, anchor, ui) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Image ya video file chuniye.'));
    const fd = new FormData();
    fd.append('caption', caption || '');
    if (anchor) { fd.append('start', anchor.start); fd.append('end', anchor.end); }
    fd.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/entries/${entryId}/media`);
    xhr.upload.onprogress = e => { if (e.lengthComputable) ui.progress(e.loaded / e.total); };
    xhr.onerror = () => reject(new Error('Upload fail hua. Internet check karein.'));
    xhr.onload = () => {
      let d = {}; try { d = JSON.parse(xhr.responseText); } catch (_) { /* ignore */ }
      xhr.status >= 200 && xhr.status < 300 ? resolve(d) : reject(new Error(d.error || 'Upload fail hua.'));
    };
    xhr.send(fd);
  });
}

// ---------- router ----------
const app = $('#app');
async function route() {
  hideSelBtn();
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  const [view, arg] = [parts[0], decodeURIComponent(parts.slice(1).join('/') || '')];
  app.innerHTML = '';
  markNav(view === 'section' ? arg : null);
  try {
    if (view === 'section') await viewSection(arg);
    else if (view === 'work') await viewWork(arg);
    else if (view === 'entry') await viewEntry(arg);
    else if (view === 'search') await viewSearch(arg);
    else await viewHome();
  } catch (err) {
    app.append(h('div', { class: 'panel' }, h('h1', { text: 'Page nahi khul paya' }), h('p', { class: 'lede', text: err.message }),
      h('a', { class: 'btn', href: '#/', text: 'Home par jayein' })));
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

function markNav(key) {
  document.querySelectorAll('#side-nav a').forEach(a => {
    if (a.dataset.key === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// ---------- views ----------
async function viewHome() {
  setTitle('');
  const recent = await api('/api/recent');
  app.append(
    h('div', { class: 'hero' },
      h('h1', { text: 'Bharatiya pauranik gyan, ek jagah' }),
      h('p', { class: 'lede', text: 'Granth, Puran, Ved aur lekh. Har text ke saath uski image aur video, taaki aapko kahin aur khojna na pade. Koi bhi padh sakta hai aur text, image, video download kar sakta hai.' })),
    h('div', { class: 'grid' }, state.sections.map(s =>
      h('a', { class: 'card', href: '#/section/' + s.key },
        h('div', { class: 'hi', text: s.hi }),
        h('div', { class: 'en', text: s.name }),
        h('p', { text: s.desc }),
        h('div', { class: 'cnt', text: s.count + (s.key === 'articles' ? ' category' : ' ' + NOUN[s.key].toLowerCase()) })))),
    h('h2', { text: 'Haal hi me jude ya badle pages' }),
    recent.length
      ? h('div', { class: 'panel' }, h('ul', { class: 'list' }, recent.map(r =>
          h('li', {}, h('a', { class: 'row', href: '#/entry/' + r.id },
            h('span', {}, h('span', { class: 't', text: tr(r, 'title') }), h('span', { class: 's', text: r.work_title })),
            h('span', { class: 'm', text: dateOnly(r.updated_at) }))))))
      : h('div', { class: 'empty', text: (state.owner ? 'Abhi koi page nahi hai. Kisi section me jaakar pehla page jodein.' : 'Abhi koi page nahi hai. Jaldi hi content jud jayega.') }));
}

async function viewSection(key) {
  const sec = sectionByKey(key);
  if (!sec) throw new Error('Ye section maujood nahi hai.');
  setTitle(sec.name);
  const works = await api('/api/works?section=' + encodeURIComponent(key));
  const noun = NOUN[key];
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: 'Home', href: '#/' }, { text: sec.name }]),
    h('h1', { text: sec.hi + ' · ' + sec.name }),
    h('p', { class: 'lede', text: sec.desc }),
    state.owner ? h('div', { class: 'actions' },
      h('button', { class: 'btn primary', text: '+ Naya ' + noun + ' jodein', onclick: () => workForm(key) })) : null,
    h('hr', { class: 'rule' }),
    works.length
      ? h('ul', { class: 'list' }, works.map(w =>
          h('li', {}, h('a', { class: 'row', href: '#/work/' + w.id },
            h('span', {}, h('span', { class: 't', text: tr(w, 'title') }), tr(w, 'summary') ? h('span', { class: 's', text: tr(w, 'summary').slice(0, 160) }) : null),
            h('span', { class: 'm', text: itemCount(w) + ' items' })))))
      : h('div', { class: 'empty', text: (state.owner ? 'Is section me abhi kuch nahi hai. Upar se pehla ' + noun + ' jodein.' : 'Is section me abhi kuch nahi hai. Jaldi hi content jud jayega.') })));
}

function workForm(sectionKey, work, parentId = null) {
  const editing = !!work;
  openForm({
    title: editing ? 'Badlav karein' : (parentId ? 'Naya Subfolder jodein' : 'Naya ' + NOUN[sectionKey] + ' jodein'),
    submitLabel: editing ? 'Badlav save karein' : 'Jodein',
    fields: [
      { name: 'title', label: 'Naam (Hindi)', value: work ? work.title : '', maxlength: 200 },
      { name: 'title_en', label: 'Name (English)', value: work ? work.title_en : '', maxlength: 200 },
      { name: 'title_gu', label: 'નામ (ગુજરાતી)', value: work ? work.title_gu : '', maxlength: 200 },
      { name: 'summary', label: 'Vivaran (Hindi)', type: 'textarea', rows: 3, value: work ? work.summary : '' },
      { name: 'summary_en', label: 'Description (English)', type: 'textarea', rows: 3, value: work ? work.summary_en : '' },
      { name: 'summary_gu', label: 'વર્ણન (ગુજરાતી)', type: 'textarea', rows: 3, value: work ? work.summary_gu : '' }
    ],
    onSubmit: async (d, ui) => {
      if (editing) { await api('/api/works/' + work.id, { method: 'PUT', json: d }); ui.close(); route(); }
      else { const r = await api('/api/works', { method: 'POST', json: { ...d, section: sectionKey, parent_id: parentId } }); ui.close(); location.hash = '#/work/' + r.id; }
    }
  });
}

async function viewWork(id) {
  const { work, entries, folders = [] } = await api('/api/works/' + encodeURIComponent(id));
  const sec = sectionByKey(work.section);
  setTitle(tr(work, 'title'));
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: 'Home', href: '#/' }, { text: sec.name, href: '#/section/' + sec.key }, { text: work.title }]),
    h('h1', { text: tr(work, 'title') }),
    tr(work, 'summary') ? h('p', { class: 'lede', text: tr(work, 'summary') }) : null,
    !state.owner ? null : h('div', { class: 'actions' },
      state.owner ? h('button', { class: 'btn primary', text: '+ Naya Folder jodein', onclick: () => workForm(work.section, null, work.id) }) : null,
      state.owner ? h('button', { class: 'btn', text: '+ Naya ' + sec.child + ' jodein', onclick: () => entryForm(work) }) : null,
      state.owner ? h('button', { class: 'btn', text: 'Badlav karein', onclick: () => workForm(work.section, work) }) : null,
      state.owner ? h('button', { class: 'btn danger', text: 'Delete karein', onclick: async () => {
        if (!confirm('Is poore "' + work.title + '" ko uske sabhi pages aur media ke saath delete karein?')) return;
        await api('/api/works/' + work.id, { method: 'DELETE' }); location.hash = '#/section/' + work.section;
      } }) : null),
    h('hr', { class: 'rule' }),
    folders.length ? h('h2', { text: 'Folders' }) : null,
    folders.length ? h('ul', { class: 'list' }, folders.map(f => h('li', {}, h('a', { class: 'row', href: '#/work/' + f.id }, h('span', { class: 't', text: tr(f, 'title') }), h('span', { class: 'm', text: itemCount(f) + ' items' }))))) : null,
    entries.length ? h('h2', { text: 'Pages / Adhyay' }) : null,
    entries.length
      ? h('ul', { class: 'list' }, entries.map(e =>
          h('li', {}, h('a', { class: 'row', href: '#/entry/' + e.id },
            h('span', { class: 'n', text: e.position }),
            h('span', { class: 't', text: tr(e, 'title') }),
            e.media_count ? h('span', { class: 'm', text: e.media_count + ' media' }) : null))))
      : (!folders.length ? h('div', { class: 'empty', text: 'Abhi koi ' + sec.child.toLowerCase() + ' nahi hai.' + (state.owner ? ' Upar se pehla ' + sec.child.toLowerCase() + ' jodein.' : '') }) : null)));
}

function entryForm(work, entry) {
  const editing = !!entry;
  const sec = sectionByKey(work.section);
  openForm({
    title: editing ? 'Page me badlav karein' : 'Naya ' + sec.child + ' jodein',
    submitLabel: editing ? 'Badlav save karein' : 'Jodein',
    fields: [
      { name: 'title', label: 'Title (Hindi)', value: entry ? entry.title : '', maxlength: 200 },
      { name: 'title_en', label: 'Title (English)', value: entry ? entry.title_en : '', maxlength: 200 },
      { name: 'title_gu', label: 'શીર્ષક (ગુજરાતી)', value: entry ? entry.title_gu : '', maxlength: 200 },
      { name: 'position', label: 'Kram sankhya (optional)', type: 'number', value: entry ? entry.position : '', hint: 'Khali chhodne par ye sabse aakhir me judega.' },
      { name: 'body', label: 'Text (Hindi)', type: 'textarea', rows: 10, value: entry ? entry.body : '' },
      { name: 'body_en', label: 'Text (English)', type: 'textarea', rows: 10, value: entry ? entry.body_en : '' },
      { name: 'body_gu', label: 'લખાણ (ગુજરાતી)', type: 'textarea', rows: 10, value: entry ? entry.body_gu : '', hint: 'Teeno languages ka translation yahan manually add karein. Khali translation par Hindi content fallback hoga.' }
    ],
    onSubmit: async (d, ui) => {
      if (editing) { await api('/api/entries/' + entry.id, { method: 'PUT', json: d }); ui.close(); route(); }
      else { const r = await api('/api/entries', { method: 'POST', json: { ...d, work_id: work.id } }); ui.close(); location.hash = '#/entry/' + r.id; }
    }
  });
}

// ----- Reader with text-linked media -----
let reader = null; // { entry, media, anchored, general, bodyEl, panel }

async function viewEntry(id) {
  const data = await api('/api/entries/' + encodeURIComponent(id));
  const { entry, work, prev, next } = data;
  const sec = sectionByKey(work.section);
  setTitle(tr(entry, 'title'));

  // Resolve where each media anchor sits inside the (possibly edited) body
  const body = tr(entry, 'body');
  const anchored = [], general = [];
  if (state.lang !== 'hi') {
    general.push(...data.media);
  } else data.media.forEach(m => {
    if (m.anchor_text) {
      let s = m.anchor_start, e = m.anchor_end;
      if (body.slice(s, e) !== m.anchor_text) {
        const i = body.indexOf(m.anchor_text);
        if (i >= 0) { s = i; e = i + m.anchor_text.length; } else { s = null; }
      }
      if (s != null) { m._s = s; m._e = e; anchored.push(m); return; }
    }
    general.push(m);
  });
  anchored.sort((a, b) => a._s - b._s);

  const bodyEl = h('div', { class: 'body', id: 'body' });
  buildBody(bodyEl, body, anchored);

  const panel = h('aside', { class: 'margin', 'aria-label': 'Is page ki media' });
  reader = { entry, work, media: data.media, anchored, general, bodyEl, panel, active: null };
  renderPanel();

  bodyEl.addEventListener('click', e => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const hl = e.target.closest('.hl');
    if (!hl) { setActive(null); return; }
    setActive(hl.dataset.ids.split(' ').map(Number));
  });

  app.append(
    crumbs([{ text: 'Home', href: '#/' }, { text: sec.name, href: '#/section/' + sec.key },
      { text: work.title, href: '#/work/' + work.id }, { text: entry.title }]),
    h('div', { class: 'reader' },
      h('article', { class: 'article' },
        h('h1', { text: tr(entry, 'title') }),
        h('div', { class: 'meta', text: 'Aakhri badlav: ' + dateOnly(entry.updated_at) }),
        h('div', { class: 'actions' },
          downloadTextEl(entry),
          state.owner ? h('button', { class: 'btn', text: 'Poore page ke liye media jodein', onclick: () => mediaForm(null) }) : null,
          state.owner ? h('button', { class: 'btn', text: 'Badlav karein', onclick: () => entryForm(work, entry) }) : null,
          state.owner ? h('button', { class: 'btn danger', text: 'Delete karein', onclick: async () => {
            if (!confirm('Is page ko uske media ke saath delete karein?')) return;
            await api('/api/entries/' + entry.id, { method: 'DELETE' }); location.hash = '#/work/' + work.id;
          } }) : null),
        body
          ? [h('p', { class: 'tip', text: state.owner
            ? 'Kisi bhi text ko mouse ya ungli se select karein aur us text ke liye image/video jodein. Peele rang ke text par click karke uski media dekhein.'
            : 'Peele rang ke text par click karein, us text ki image/video side me dikhegi.' }), bodyEl]
          : h('div', { class: 'empty', text: 'Is page par abhi text nahi hai.' }),
        h('div', { class: 'pager' },
          prev ? h('a', { class: 'btn', href: '#/entry/' + prev.id, text: '← ' + prev.title }) : h('span'),
          next ? h('a', { class: 'btn', href: '#/entry/' + next.id, text: next.title + ' →' }) : h('span'))),
      panel));
}

function buildBody(el, body, anchored) {
  const cuts = new Set([0, body.length]);
  anchored.forEach(m => { cuts.add(m._s); cuts.add(m._e); });
  const pts = [...cuts].sort((a, b) => a - b);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (a === b) continue;
    const ids = anchored.filter(m => m._s <= a && m._e >= b).map(m => m.id);
    const span = h('span', { text: body.slice(a, b) });
    span.dataset.off = a;
    if (ids.length) { span.className = 'hl'; span.dataset.ids = ids.join(' '); }
    el.append(span);
  }
}

function setActive(ids) {
  reader.active = ids && ids.length ? ids : null;
  reader.bodyEl.querySelectorAll('.hl').forEach(s => {
    const mine = s.dataset.ids.split(' ').map(Number);
    s.classList.toggle('on', !!reader.active && mine.some(x => reader.active.includes(x)));
  });
  renderPanel();
  // On mobile, attached media is below the article. Scroll it into view
  // after a visitor taps highlighted text so the related image/video is visible.
  if (reader.active && window.matchMedia('(max-width: 760px)').matches) {
    requestAnimationFrame(() => reader.panel.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}

function renderPanel() {
  const { panel, media, anchored, general, active } = reader;
  panel.innerHTML = '';
  const list = active ? anchored.filter(m => active.includes(m.id)) : [...anchored, ...general];
  panel.append(h('h3', { text: active ? 'Chune hue text ki media' : 'Media' }));
  if (active) {
    panel.append(h('p', { class: 'sub' }, h('button', { class: 'linkbtn', text: 'Poore page ki sab media dekhein', onclick: () => setActive(null) })));
  } else {
    panel.append(h('p', { class: 'sub', text: media.length ? media.length + ' image/video is page par' : 'Is page par abhi koi image ya video nahi hai.' }));
  }
  list.forEach(m => panel.append(mediaCard(m)));
}

function mediaCard(m) {
  const url = m.url;
  const quote = m.anchor_text
    ? h('blockquote', { class: 'mquote', title: 'Text par jaayein', text: m.anchor_text.length > 140 ? m.anchor_text.slice(0, 140) + '…' : m.anchor_text,
        onclick: () => { if (m._s != null) { setActive([m.id]); const t = reader.bodyEl.querySelector(`.hl[data-ids~="${m.id}"]`); if (t) t.scrollIntoView({ block: 'center' }); } } })
    : null;
  const viewer = m.kind === 'image'
    ? h('a', { href: url, target: '_blank', rel: 'noopener' }, h('img', { src: url, alt: m.caption || 'Image', loading: 'lazy' }))
    : h('video', { src: url, controls: true, preload: 'metadata' });
  return h('div', { class: 'mcard' }, quote, viewer,
    m.caption ? h('p', { class: 'mcap', text: m.caption }) : null,
    h('div', { class: 'mact' },
      h('a', { href: STATIC ? m.url : `/api/media/${m.id}/download`, download: STATIC ? (m.original_name || true) : null, text: 'Download' }),
      state.owner ? h('button', { text: 'Delete', onclick: async () => {
        if (!confirm('Ye ' + (m.kind === 'image' ? 'image' : 'video') + ' delete karein?')) return;
        await api('/api/media/' + m.id, { method: 'DELETE' }); route();
      } }) : null));
}

function mediaForm(anchor) {
  openForm({
    title: anchor ? 'Is text ke liye Image/Video jodein' : 'Poore page ke liye Image/Video jodein',
    submitLabel: 'Upload karein',
    quote: anchor ? anchor.text : null,
    fields: [
      { name: 'file', label: 'Image ya video', type: 'file', accept: 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg',
        hint: `JPG, PNG, GIF, WEBP (${state.limits.maxImageMb} MB tak) ya MP4, WEBM, OGG (${state.limits.maxVideoMb} MB tak). File bilkul original rahegi.` },
      { name: 'caption', label: 'Vivaran (optional)', maxlength: 500 }
    ],
    onSubmit: async (d, ui) => {
      await uploadMedia(reader.entry.id, d.file, d.caption, anchor, ui);
      ui.close(); route();
    }
  });
}

// ----- selecting text -> floating button -----
const selBtn = $('#sel-btn');
let pendingAnchor = null;
function hideSelBtn() { selBtn.hidden = true; pendingAnchor = null; }

function offsetOf(container, node, off) {
  const total = container.textContent.length;
  if (node.nodeType === 3) {
    const span = node.parentNode.closest('[data-off]');
    return span && container.contains(span) ? Number(span.dataset.off) + off : null;
  }
  if (node === container) {
    const kids = container.children;
    return off >= kids.length ? total : Number(kids[off].dataset.off);
  }
  const span = node.closest && node.closest('[data-off]');
  if (span && container.contains(span)) return Number(span.dataset.off) + (off > 0 ? span.textContent.length : 0);
  return null;
}

let selTimer = null;
document.addEventListener('selectionchange', () => {
  clearTimeout(selTimer);
  selTimer = setTimeout(() => {
    if (!state.owner || state.lang !== 'hi' || !reader || !reader.bodyEl.isConnected) return hideSelBtn();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return hideSelBtn();
    const range = sel.getRangeAt(0);
    const c = reader.bodyEl;
    if (!c.contains(range.startContainer) && range.startContainer !== c) return hideSelBtn();
    if (!c.contains(range.endContainer) && range.endContainer !== c) return hideSelBtn();
    let s = offsetOf(c, range.startContainer, range.startOffset);
    let e = offsetOf(c, range.endContainer, range.endOffset);
    if (s == null || e == null) return hideSelBtn();
    const text = tr(reader.entry, 'body');
    while (s < e && /\s/.test(text[s])) s++;
    while (e > s && /\s/.test(text[e - 1])) e--;
    if (e - s < 1) return hideSelBtn();
    if (e - s > 3000) e = s + 3000;
    pendingAnchor = { start: s, end: e, text: text.slice(s, e) };
    const r = range.getBoundingClientRect();
    selBtn.hidden = false;
    const top = r.top > 60 ? r.top - 46 : r.bottom + 10;
    selBtn.style.top = Math.max(8, top) + 'px';
    selBtn.style.left = Math.max(8, Math.min(r.left, window.innerWidth - selBtn.offsetWidth - 8)) + 'px';
  }, 150);
});
selBtn.addEventListener('mousedown', e => e.preventDefault()); // keep selection alive
selBtn.addEventListener('click', () => {
  const a = pendingAnchor;
  hideSelBtn();
  if (a) mediaForm(a);
});

// ----- search -----
async function viewSearch(q) {
  setTitle('Khoj: ' + q);
  $('#search-input').value = q;
  const r = await api('/api/search?q=' + encodeURIComponent(q));
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: 'Home', href: '#/' }, { text: 'Khoj' }]),
    h('h1', { text: '“' + q + '” ke nateeje' }),
    h('hr', { class: 'rule' }),
    r.works.length ? h('h2', { text: 'Granth / Category' }) : null,
    r.works.length ? h('ul', { class: 'list' }, r.works.map(w =>
      h('li', {}, h('a', { class: 'row', href: '#/work/' + w.id },
        h('span', {}, h('span', { class: 't', text: tr(w, 'title') }), h('span', { class: 's', text: (sectionByKey(w.section) || {}).name || '' })))))) : null,
    r.entries.length ? h('h2', { text: 'Pages' }) : null,
    r.entries.length ? h('ul', { class: 'list' }, r.entries.map(e =>
      h('li', {}, h('a', { class: 'row', href: '#/entry/' + e.id },
        h('span', {}, h('span', { class: 't', text: tr(e, 'title') }), h('span', { class: 's', text: e.work_title }),
          e.snippet ? h('span', { class: 'snip', text: '…' + e.snippet.replace(/\s+/g, ' ') + '…' }) : null))))) : null,
    !r.works.length && !r.entries.length ? h('div', { class: 'empty', text: 'Kuch nahi mila. Doosra shabd try karein.' }) : null));
}
$('#search-form').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#search-input').value.trim();
  if (q.length >= 2) location.hash = '#/search/' + encodeURIComponent(q);
});

// ---------- boot ----------
(async function init() {
  if (location.protocol === 'file:') return; // server ke bina nahi chalta (message index.html me hai)
  try {
    const [me, sections] = await Promise.all([api('/api/me'), api('/api/sections')]);
    state.owner = me.owner; state.sections = sections;
    if (me.maxImageMb) state.limits = { maxImageMb: me.maxImageMb, maxVideoMb: me.maxVideoMb };
  } catch (_) { /* server down: show empty shell */ }
  $('#owner-badge').hidden = !state.owner;
  const langSelect = $('#language-select');
  if (langSelect) { langSelect.value = state.lang; document.documentElement.lang = state.lang; langSelect.addEventListener('change', () => { state.lang = langSelect.value; document.documentElement.lang = state.lang; localStorage.setItem('im-lang', state.lang); route(); }); }
  $('#side-nav').append(...state.sections.map(s =>
    h('a', { href: '#/section/' + s.key, 'data-key': s.key }, h('span', { text: s.hi + ' · ' + s.name }), h('small', { text: s.count }))));
  route();
  if (STATIC) { try { const idx = await loadIndex(); _lastGenerated = idx.generated || null; } catch (_) {} startStaticAutoRefresh(); }
})();
