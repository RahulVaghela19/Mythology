'use strict';
/* Indian Mythology - frontend (no framework). All user text is inserted with textContent (XSS safe). */

const STATIC = !!window.STATIC_MODE; // GitHub Pages version: no server, data comes from data/*.json
const state = { owner: false, sections: [], lang: localStorage.getItem('im-lang') || 'hi', limits: { maxImageMb: 10, maxVideoMb: 90 } };
const tr = (obj, field) => { const v = obj && (state.lang === 'en' ? obj[field + '_en'] : state.lang === 'gu' ? obj[field + '_gu'] : obj[field]); return (v && String(v).trim()) || (obj && obj[field]) || ''; };
const langLabel = () => state.lang === 'en' ? 'English' : state.lang === 'gu' ? 'ગુજરાતી' : 'हिन्दी';
const itemCount = w => Number(w.entry_count || 0) + ' ' + t('items');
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
  if (!res.ok) throw new Error((data && data.error) || t('Kuch galat ho gaya.'));
  return data;
}


// ---------- static (GitHub Pages) data layer ----------
let _idx = null, _search = null;
async function getJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(t('Ye page nahi mila.'));
  return r.json();
}
async function loadIndex() { return _idx || (_idx = await getJson('data/index.json')); }

// GitHub Pages data freshness: quietly check the exported index every minute.
let _lastGenerated = null;
async function checkStaticUpdates() {
  if (!STATIC || document.hidden) return;
  try {
    const r = await fetch('data/index.json?check=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const latest = await r.json();
    if (_lastGenerated && latest.generated && latest.generated !== _lastGenerated) {
      const y = window.scrollY;
      _idx = latest; _search = null; _lastGenerated = latest.generated;
      await route(true); window.scrollTo(0, y);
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
    if (!work) throw new Error(t('Ye granth/category nahi mili.'));
    const tree = idx.entries.filter(e => e.work_id === work.id);
    return { work, tree, entries: tree.filter(e => !e.parent_id) };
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
    ;
  if (!_search) _search = await getJson('data/search.json');
  const entries = [];
  for (const e of _search) {
    const searchable = [e.title,e.body,e.title_en,e.body_en,e.title_gu,e.body_gu].join(' ').toLowerCase();
    const i = searchable.indexOf(needle);
    if (i < 0) continue;
    entries.push({ id: e.id, title: e.title, title_en: e.title_en, title_gu: e.title_gu, work_title: e.work_title, work_title_en: e.work_title_en, work_title_gu: e.work_title_gu, section: e.section,
      snippet: i >= 0 ? searchable.slice(Math.max(0, i - 40), i + 100) : '' });
    if (entries.length >= 40) break;
  }
  return { works, entries };
}

function downloadTextEl(entry) {
  if (!STATIC) return h('a', { class: 'btn', href: `/api/entries/${entry.id}/download`, text: t('Text download karein') });
  return h('button', { class: 'btn', text: t('Text download karein'), onclick: () => {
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
    if (f.type === 'select') input = h('select', { id: 'f-' + f.name }, f.options.map(([value, text]) => h('option', { value, text })));
    else if (f.type === 'textarea') input = h('textarea', { id: 'f-' + f.name, rows: f.rows || 6 });
    else if (f.type === 'file') input = h('input', { id: 'f-' + f.name, type: 'file', accept: f.accept || '' });
    else input = h('input', { id: 'f-' + f.name, type: f.type || 'text' });
    if (f.value != null && f.type !== 'file') input.value = f.value;
    if (f.maxlength) input.maxLength = f.maxlength;
    inputs[f.name] = input;
    return h('div', { class: 'field' },
      h('label', { for: 'f-' + f.name, text: f.label }), input,
      f.hint ? h('div', { class: 'hint', text: f.hint }) : null);
  });
  const cancel = h('button', { type: 'button', class: 'btn', text: t('Raddh karein') });
  const submit = h('button', { type: 'submit', class: 'btn primary', text: submitLabel || t('Save karein') });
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
async function route(keep) {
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
    app.append(h('div', { class: 'panel' }, h('h1', { text: t('Page nahi khul paya') }), h('p', { class: 'lede', text: err.message }),
      h('a', { class: 'btn', href: '#/', text: t('Home par jayein') })));
  }
  if (keep === true) return;
  window.scrollTo(0, 0);
  if (view === 'entry' && reader && reader.bodyEl && reader.media.length && reader.panel.isConnected && window.matchMedia('(max-width: 760px)').matches)
    setTimeout(() => reader.panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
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
      h('h1', { text: t('Bharatiya pauranik gyan, ek jagah') }),
      h('p', { class: 'lede', text: t('Granth, Puran, Ved aur lekh*') })),
    h('div', { class: 'grid' }, state.sections.map(s =>
      h('a', { class: 'card', href: '#/section/' + s.key },
        h('div', { class: 'hi', text: t(s.key) }),
        h('div', { class: 'en', text: '' }),
        h('p', { text: t(s.key + '_d') }),
        h('div', { class: 'cnt', text: s.count + ' ' + t('items') })))),
    h('h2', { text: t('Haal hi me jude ya badle pages') }),
    recent.length
      ? h('div', { class: 'panel' }, h('ul', { class: 'list' }, recent.map(r =>
          h('li', {}, h('a', { class: 'row', href: '#/entry/' + r.id },
            h('span', {}, h('span', { class: 't', text: tr(r, 'title') }), h('span', { class: 's', text: tr(r, 'work_title') })),
            h('span', { class: 'm', text: dateOnly(r.updated_at) }))))))
      : h('div', { class: t('empty'), text: (state.owner ? t('Abhi koi page nahi hai.*') : t('Abhi koi page nahi hai.*')) }));
}

async function viewSection(key) {
  const sec = sectionByKey(key);
  if (!sec) throw new Error(t('Ye section maujood nahi hai.'));
  setTitle(t(sec.key));
  const works = await api('/api/works?section=' + encodeURIComponent(key));
  const noun = t(key);
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: t('Home'), href: '#/' }, { text: t(sec.key) }]),
    h('h1', { text: t(sec.key) }),
    h('p', { class: 'lede', text: t(sec.key + '_d') }),
    state.owner ? h('div', { class: 'actions' },
      h('button', { class: 'btn primary', text: '+ ' + t('Jodein') + ': ' + noun, onclick: () => workForm(key) })) : null,
    h('hr', { class: 'rule' }),
    works.length
      ? h('ul', { class: 'list' }, works.map(w =>
          h('li', {}, h('a', { class: 'row', href: '#/work/' + w.id },
            h('span', {}, h('span', { class: 't', text: tr(w, 'title') }), tr(w, 'summary') ? h('span', { class: 's', text: tr(w, 'summary').slice(0, 160) }) : null),
            h('span', { class: 'm', text: itemCount(w) })))))
      : h('div', { class: t('empty'), text: t('empty') })));
}

function workForm(sectionKey, work, parentId = null) {
  const editing = !!work;
  openForm({
    title: editing ? t('Badlav karein') : (parentId ? 'Naya Subfolder jodein' : 'Naya ' + NOUN[sectionKey] + ' jodein'),
    submitLabel: editing ? t('Badlav save karein') : t('Jodein'),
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

const nodeList = list => h('ul', { class: 'list' }, list.map(e => h('li', {}, h('a', { class: 'row', href: '#/entry/' + e.id },
  h('span', { class: 'n', text: e.position }), h('span', { class: 't', text: (e.is_folder || e.child_count ? '📁 ' : '') + tr(e, 'title') }),
  h('span', { class: 'm', text: e.is_folder || e.child_count ? (e.child_count || 0) + ' ' + t('items') : e.media_count ? e.media_count + ' media' : '' })))));
const addButtons = (work, parent) => !state.owner ? [] : [
  h('button', { class: 'btn primary', text: '+ ' + t('New Folder'), onclick: () => entryForm(work, null, parent, true) }),
  h('button', { class: 'btn', text: '+ ' + t('New Page'), onclick: () => entryForm(work, null, parent) })];

async function viewWork(id) {
  const { work, entries } = await api('/api/works/' + encodeURIComponent(id));
  const sec = sectionByKey(work.section);
  setTitle(tr(work, 'title'));
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: t('Home'), href: '#/' }, { text: t(sec.key), href: '#/section/' + sec.key }, { text: tr(work, 'title') }]),
    h('h1', { text: tr(work, 'title') }),
    tr(work, 'summary') ? h('p', { class: 'lede', text: tr(work, 'summary') }) : null,
    !state.owner ? null : h('div', { class: 'actions' },
      addButtons(work, null),
      state.owner ? h('button', { class: 'btn', text: t('Badlav karein'), onclick: () => workForm(work.section, work) }) : null,
      state.owner ? h('button', { class: 'btn danger', text: t('Delete karein'), onclick: async () => {
        if (!confirm('Is poore "' + work.title + '" ko uske sabhi pages aur media ke saath delete karein?')) return;
        await api('/api/works/' + work.id, { method: 'DELETE' }); location.hash = '#/section/' + work.section;
      } }) : null),
    h('hr', { class: 'rule' }),
    entries.length ? nodeList(entries) : h('div', { class: t('empty'), text: t('empty') })));
}

async function entryForm(work, entry, parent = null, folder = false) {
  const editing = !!entry;
  const { tree } = await api('/api/works/' + work.id);
  const by = Object.fromEntries(tree.map(x => [x.id, x]));
  const trail = x => x ? [...trail(by[x.parent_id]), x] : [];
  const places = [['', tr(work, 'title')], ...tree.filter(x => !editing || !trail(x).some(a => a.id === entry.id)).map(x => [x.id, trail(x).map(a => tr(a, 'title')).join(' › ')])];
  openForm({
    title: editing ? t('Badlav karein') : t(folder ? t('New Folder') : t('New Page')),
    submitLabel: editing ? t('Badlav save karein') : t('Jodein'),
    fields: [
      { name: 'title', label: 'Title (Hindi)', value: entry ? entry.title : '', maxlength: 200 },
      { name: 'title_en', label: 'Title (English)', value: entry ? entry.title_en : '', maxlength: 200 },
      { name: 'title_gu', label: 'શીર્ષક (ગુજરાતી)', value: entry ? entry.title_gu : '', maxlength: 200 },
      { name: 'parent_id', label: t('Folder'), type: 'select', options: places, value: (editing ? entry.parent_id : parent) || '' },
      { name: 'position', label: 'Kram sankhya (optional)', type: 'number', value: entry ? entry.position : '', hint: 'Khali chhodne par ye sabse aakhir me judega.' },
      { name: 'body', label: 'Text (Hindi)', type: 'textarea', rows: 10, value: entry ? entry.body : '' },
      { name: 'body_en', label: 'Text (English)', type: 'textarea', rows: 10, value: entry ? entry.body_en : '' },
      { name: 'body_gu', label: 'લખાણ (ગુજરાતી)', type: 'textarea', rows: 10, value: entry ? entry.body_gu : '', hint: 'Teeno languages ka translation yahan manually add karein. Khali translation par Hindi content fallback hoga.' }
    ],
    onSubmit: async (d, ui) => {
      if (editing) { await api('/api/entries/' + entry.id, { method: 'PUT', json: d }); ui.close(); route(); }
      else { const r = await api('/api/entries', { method: 'POST', json: { ...d, work_id: work.id, is_folder: folder } }); ui.close(); location.hash = '#/entry/' + r.id; }
    }
  });
}

// ----- Reader with text-linked media -----
let reader = null; // { entry, media, anchored, general, bodyEl, panel }

async function viewEntry(id) {
  const data = await api('/api/entries/' + encodeURIComponent(id));
  const { entry, work, prev, next, ancestors = [], children = [] } = data;
  const sec = sectionByKey(work.section);
  setTitle(tr(entry, 'title'));

  // Resolve where each media anchor sits inside the (possibly edited) body
  const body = tr(entry, 'body');
  const anchored = [], general = [];
  if (body !== entry.body) {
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
    crumbs([{ text: t('Home'), href: '#/' }, { text: t(sec.key), href: '#/section/' + sec.key },
      { text: tr(work, 'title'), href: '#/work/' + work.id }, ...ancestors.map(a => ({ text: tr(a, 'title'), href: '#/entry/' + a.id })), { text: tr(entry, 'title') }]),
    h('div', { class: 'reader' },
      h('article', { class: 'article' },
        h('h1', { text: tr(entry, 'title') }),
        h('div', { class: 'meta', text: t('Aakhri badlav: ') + dateOnly(entry.updated_at) }),
        h('div', { class: 'actions' },
          downloadTextEl({ ...entry, title: tr(entry, 'title'), body }),
          addButtons(work, entry.id),
          state.owner ? h('button', { class: 'btn', text: t('Poore page ke liye media jodein'), onclick: () => mediaForm(null) }) : null,
          state.owner ? h('button', { class: 'btn', text: t('Badlav karein'), onclick: () => entryForm(work, entry) }) : null,
          state.owner ? h('button', { class: 'btn danger', text: t('Delete karein'), onclick: async () => {
            if (!confirm(t('Is page ko uske media ke saath delete karein?'))) return;
            await api('/api/entries/' + entry.id, { method: 'DELETE' }); location.hash = entry.parent_id ? '#/entry/' + entry.parent_id : '#/work/' + work.id;
          } }) : null),
        children.length ? nodeList(children) : null,
        body
          ? [h('p', { class: 'tip', text: state.owner
            ? t('Kisi bhi text ko mouse*')
            : t('Peele rang ke text par click karein,*') }), bodyEl]
          : children.length ? null : h('div', { class: t('empty'), text: entry.is_folder ? t('empty') : t('Is page par abhi text nahi hai.') }),
        h('div', { class: 'pager' },
          prev ? h('a', { class: 'btn', href: '#/entry/' + prev.id, text: '← ' + tr(prev, 'title') }) : h('span'),
          next ? h('a', { class: 'btn', href: '#/entry/' + next.id, text: tr(next, 'title') + ' →' }) : h('span'))),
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
    if (ids.length) {
      // Give each separately attached text selection its own stable highlight color.
      const palette = ['hl-red', 'hl-blue', 'hl-yellow'];
      const colorIndex = Math.abs(Number(ids[0]) || 0) % palette.length;
      span.className = 'hl ' + palette[colorIndex];
      span.dataset.ids = ids.join(' ');
    }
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
  panel.append(h('h3', { text: active ? t('Chune hue text ki media') : t('Media') }));
  if (active) {
    panel.append(h('p', { class: 'sub' }, h('button', { class: 'linkbtn', text: t('Poore page ki sab media dekhein'), onclick: () => setActive(null) })));
  } else {
    panel.append(h('p', { class: 'sub', text: media.length ? media.length + t(' image/video is page par') : t('Is page par abhi koi image ya video nahi hai.') }));
  }
  list.forEach(m => panel.append(mediaCard(m)));
}

function mediaCard(m) {
  const url = m.url;
  const quote = m.anchor_text
    ? h('blockquote', { class: 'mquote', title: t('Text par jaayein'), text: m.anchor_text.length > 140 ? m.anchor_text.slice(0, 140) + '…' : m.anchor_text,
        onclick: () => { if (m._s != null) { setActive([m.id]); const t = reader.bodyEl.querySelector(`.hl[data-ids~="${m.id}"]`); if (t) t.scrollIntoView({ block: 'center' }); } } })
    : null;
  let viewer;
  if (m.kind === 'image') viewer = h('a', { href: url, target: '_blank', rel: 'noopener' }, h('img', { src: url, alt: m.caption || 'Image', loading: 'lazy' }));
  else if (m.kind === 'video') viewer = h('video', { src: url, controls: true, preload: 'metadata' });
  else if (m.kind === 'youtube') {
    const id = youtubeId(m.link_url);
    const preview = id ? h('img', { class: 'link-preview', src: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, alt: m.link_title || 'YouTube video preview', loading: 'lazy' }) : null;
    viewer = h('a', { class: 'external-preview', href: m.link_url, target: '_blank', rel: 'noopener noreferrer' }, preview,
      h('strong', { text: m.link_title || 'YouTube Video' }), h('span', { class: 'preview-cta', text: 'YouTube par video dekhein ↗' }));
  } else if (m.kind === 'link') viewer = h('a', { class: 'external-link-card', href: m.link_url, target: '_blank', rel: 'noopener noreferrer' },
    h('strong', { text: m.link_title || m.link_url }), h('span', { text: m.link_url }), m.link_description ? h('p', { text: m.link_description }) : null);
  else if (m.kind === 'text') viewer = h('div', { class: 'attached-text' }, h('strong', { text: m.link_title || 'Extra note' }), h('p', { text: m.content_text || '' }));
  return h('div', { class: 'mcard' }, quote, viewer,
    m.caption ? h('p', { class: 'mcap', text: m.caption }) : null,
    h('div', { class: 'mact' },
      ['image','video'].includes(m.kind) ? h('a', { href: STATIC ? m.url : `/api/media/${m.id}/download`, download: STATIC ? (m.original_name || true) : null, text: t('Download') }) : null,
      state.owner ? h('button', { text: t('Delete'), onclick: async () => {
        if (!confirm('Ye attachment delete karein?')) return;
        await api('/api/media/' + m.id, { method: 'DELETE' }); route();
      } }) : null));
}

function youtubeId(value) {
  try { const u = new URL(value); if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0];
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v') || (u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/) || [])[1] || ''; } catch (_) {} return '';
}

function mediaForm(anchor) {
  openForm({
    title: anchor ? t('Is text ke liye attachment jodein') : t('Text, Image, Video ya Link jodein'),
    submitLabel: t('Attach karein'), quote: anchor ? anchor.text : null,
    fields: [
      { name: 'kind', label: 'Attachment type', type: 'select', options: [['image','Image file'],['video','Video file'],['youtube','YouTube video link'],['link','Website / Article link'],['text','Extra text / Note']] },
      { name: 'file', label: 'Image / Video file (sirf file type ke liye)', type: 'file', accept: 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg', hint: `JPG, PNG, GIF, WEBP (${state.limits.maxImageMb} MB) ya MP4, WEBM, OGG (${state.limits.maxVideoMb} MB).` },
      { name: 'url', label: 'YouTube / Website URL', hint: 'YouTube video ka link ya kisi article/page ka URL paste karein.' },
      { name: 'title', label: 'Video / Link / Text ka title', maxlength: 200 },
      { name: 'description', label: 'Short description (optional)', type: 'textarea', rows: 3, maxlength: 2000 },
      { name: 'content', label: 'Extra text / Note (Text type ke liye)', type: 'textarea', rows: 5, maxlength: 12000 },
      { name: 'caption', label: 'Image / Video caption (optional)', maxlength: 500 }
    ],
    onSubmit: async (d, ui) => {
      if (d.kind === 'image' || d.kind === 'video') {
        if (!d.file) throw new Error('Image ya video file chuniye.');
        if (d.kind === 'image' && !d.file.type.startsWith('image/')) throw new Error('Image file chuniye.');
        if (d.kind === 'video' && !d.file.type.startsWith('video/')) throw new Error('Video file chuniye.');
        await uploadMedia(reader.entry.id, d.file, d.caption || d.title, anchor, ui);
      } else {
        await api('/api/entries/' + reader.entry.id + '/attachments', { method: 'POST', json: { kind: d.kind, url: d.url, title: d.title, description: d.description, content: d.content, start: anchor?.start, end: anchor?.end } });
      }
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
  setTitle(t('Khoj') + ': ' + q);
  $('#search-input').value = q;
  const r = await api('/api/search?q=' + encodeURIComponent(q));
  app.append(h('div', { class: 'panel' },
    crumbs([{ text: t('Home'), href: '#/' }, { text: t('Khoj') }]),
    h('h1', { text: t('Khoj') + ': ' + q }),
    h('hr', { class: 'rule' }),
    r.works.length ? h('h2', { text: t('Granth / Category') }) : null,
    r.works.length ? h('ul', { class: 'list' }, r.works.map(w =>
      h('li', {}, h('a', { class: 'row', href: '#/work/' + w.id },
        h('span', {}, h('span', { class: 't', text: tr(w, 'title') }), h('span', { class: 's', text: t(w.section) })))))) : null,
    r.entries.length ? h('h2', { text: 'Pages' }) : null,
    r.entries.length ? h('ul', { class: 'list' }, r.entries.map(e =>
      h('li', {}, h('a', { class: 'row', href: '#/entry/' + e.id },
        h('span', {}, h('span', { class: 't', text: tr(e, 'title') }), h('span', { class: 's', text: tr(e, 'work_title') }),
          e.snippet ? h('span', { class: 'snip', text: '…' + e.snippet.replace(/\s+/g, ' ') + '…' }) : null))))) : null,
    !r.works.length && !r.entries.length ? h('div', { class: t('empty'), text: t('Kuch nahi mila.*') }) : null));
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
  if (langSelect) { langSelect.value = state.lang; document.documentElement.lang = state.lang; langSelect.addEventListener('change', () => { state.lang = langSelect.value; document.documentElement.lang = state.lang; localStorage.setItem('im-lang', state.lang); applyStatic(); route(); }); }
  $('#side-nav').append(...state.sections.map(s =>
    h('a', { href: '#/section/' + s.key, 'data-key': s.key }, h('span', { text: t(s.key) }), h('small', { text: s.count }))));
  applyStatic();
  route();
  if (STATIC) { try { const idx = await loadIndex(); _lastGenerated = idx.generated || null; } catch (_) {} startStaticAutoRefresh(); }
})();
