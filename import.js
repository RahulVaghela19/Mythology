'use strict';
/**
 * npm run import
 * docs/ folder (GitHub se download kiya hua) se poora content wapas local database me laata hai.
 * Naye computer par ya data kho jaane par kaam aata hai.
 */
const fs = require('fs');
const path = require('path');
const { db, UPLOAD_DIR } = require('./db');

const DOCS = path.join(__dirname, 'docs');
const indexFile = path.join(DOCS, 'data', 'index.json');
if (!fs.existsSync(indexFile)) { console.error('docs/data/index.json nahi mili. Pehle GitHub se poora folder download karein.'); process.exit(1); }

const existing = db.prepare('SELECT COUNT(*) c FROM works').get().c;
if (existing > 0 && !process.argv.includes('--force')) {
  console.error('Local database me pehle se content hai. Use mitakar docs/ se laane ke liye: npm run import -- --force');
  process.exit(1);
}

const idx = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
const tx = db.transaction(() => {
  if (existing > 0) { db.prepare('DELETE FROM media').run(); db.prepare('DELETE FROM entries').run(); db.prepare('DELETE FROM works').run(); }
  const insWork = db.prepare('INSERT INTO works (id,section,title,summary,created_at) VALUES (?,?,?,?,?)');
  const insEntry = db.prepare('INSERT INTO entries (id,work_id,title,body,position,created_at,updated_at) VALUES (?,?,?,?,?,?,?)');
  const insMedia = db.prepare(`INSERT INTO media (id,entry_id,kind,filename,original_name,caption,anchor_start,anchor_end,anchor_text,created_at)
                               VALUES (?,?,?,?,?,?,?,?,?,?)`);
  idx.works.forEach(w => insWork.run(w.id, w.section, w.title, w.summary, w.created_at));
  let entries = 0, media = 0;
  for (const e of idx.entries) {
    const d = JSON.parse(fs.readFileSync(path.join(DOCS, 'data', 'entries', e.id + '.json'), 'utf8'));
    const x = d.entry;
    insEntry.run(x.id, x.work_id, x.title, x.body, x.position, x.created_at, x.updated_at); entries++;
    for (const m of d.media) {
      insMedia.run(m.id, m.entry_id, m.kind, m.filename, m.original_name, m.caption, m.anchor_start, m.anchor_end, m.anchor_text, m.created_at);
      const src = path.join(DOCS, 'media', path.basename(m.filename));
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(UPLOAD_DIR, path.basename(m.filename)));
      media++;
    }
  }
  return { entries, media };
});
const r = tx();
console.log(`Import ho gaya: ${idx.works.length} granth/category, ${r.entries} page, ${r.media} image/video.`);
