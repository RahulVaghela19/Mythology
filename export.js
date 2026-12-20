'use strict';
/**
 * npm run export
 * Poori website ko static files me badalta hai -> docs/ folder
 * (GitHub Pages isi docs/ folder ko live karta hai)
 */
const fs = require('fs');
const path = require('path');
const { db, UPLOAD_DIR } = require('./db');
const { SECTIONS } = require('./sections');

const OUT = path.join(__dirname, 'docs');
const PUB = path.join(__dirname, 'public');

// Fresh start (deleted content docs/ se bhi hat jaye)
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'data', 'entries'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'media'), { recursive: true });

const writeJson = (file, obj) => fs.writeFileSync(path.join(OUT, file), JSON.stringify(obj));

// ---- site files
for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(PUB, f), path.join(OUT, f));
let html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
html = html.replace('<!--STATIC_FLAG-->', '<script>window.STATIC_MODE = true;</script>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// ---- data
const works = db.prepare('SELECT * FROM works ORDER BY title COLLATE NOCASE').all().map(w => ({
  ...w,
  entry_count: db.prepare('SELECT COUNT(*) c FROM entries WHERE work_id=?').get(w.id).c
}));
const entryRows = db.prepare('SELECT * FROM entries ORDER BY work_id, position, id').all();
const mediaRows = db.prepare('SELECT * FROM media ORDER BY id').all();
const mediaByEntry = {};
mediaRows.forEach(m => (mediaByEntry[m.entry_id] ||= []).push({ ...m, url: 'media/' + m.filename }));

const counts = {};
works.forEach(w => { counts[w.section] = (counts[w.section] || 0) + 1; });
const sections = SECTIONS.map(s => ({ ...s, count: counts[s.key] || 0 }));

const workById = Object.fromEntries(works.map(w => [w.id, w]));
const byWork = {};
entryRows.forEach(e => (byWork[e.work_id] ||= []).push(e));

const recent = [...entryRows]
  .sort((a, b) => (b.updated_at + String(b.id).padStart(9, '0')).localeCompare(a.updated_at + String(a.id).padStart(9, '0')))
  .slice(0, 8)
  .map(e => ({ id: e.id, title: e.title, updated_at: e.updated_at, work_title: workById[e.work_id].title, section: workById[e.work_id].section }));

writeJson('data/index.json', {
  generated: new Date().toISOString(),
  sections, works, recent,
  entries: entryRows.map(e => ({ id: e.id, work_id: e.work_id, title: e.title, position: e.position, media_count: (mediaByEntry[e.id] || []).length }))
});

for (const [workId, list] of Object.entries(byWork)) {
  list.forEach((e, i) => {
    writeJson(`data/entries/${e.id}.json`, {
      entry: e,
      work: workById[workId],
      media: mediaByEntry[e.id] || [],
      prev: i > 0 ? { id: list[i - 1].id, title: list[i - 1].title } : null,
      next: i < list.length - 1 ? { id: list[i + 1].id, title: list[i + 1].title } : null
    });
  });
}

writeJson('data/search.json', entryRows.map(e => ({
  id: e.id, title: e.title, body: e.body, work_title: workById[e.work_id].title, section: workById[e.work_id].section
})));

// ---- media files (original, untouched)
let totalBytes = 0; const big = []; const missing = [];
for (const m of mediaRows) {
  const src = path.join(UPLOAD_DIR, path.basename(m.filename));
  if (!fs.existsSync(src)) { missing.push(m.filename); continue; }
  fs.copyFileSync(src, path.join(OUT, 'media', path.basename(m.filename)));
  const size = fs.statSync(src).size;
  totalBytes += size;
  if (size > 95 * 1024 * 1024) big.push(`${m.original_name} (${(size / 1048576).toFixed(0)} MB)`);
}

console.log(`Export taiyar: docs/ folder`);
console.log(`  ${works.length} granth/category, ${entryRows.length} page, ${mediaRows.length} image/video (${(totalBytes / 1048576).toFixed(1)} MB)`);
if (missing.length) console.log(`  CHETAVNI: ye media files data/uploads me nahi mili: ${missing.join(', ')}`);
if (big.length) console.log(`  CHETAVNI: GitHub 100 MB se badi file allow nahi karta. Chhoti karein: ${big.join(', ')}`);
if (totalBytes > 900 * 1048576) console.log('  CHETAVNI: media 900 MB se zyada hai. GitHub Pages site ki limit 1 GB hai, badi videos kam karein.');
console.log('Ab GitHub par daalne ke liye: git add . && git commit -m "update" && git push');
