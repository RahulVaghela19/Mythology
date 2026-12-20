'use strict';
/**
 * Indian Mythology - server
 * - Owner (admin) detection by network/IP (no login system)
 * - Public can only read and download (no upload, no edit, no delete)
 * - Only the owner (by IP) can add, edit, delete text, images and videos
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');

// ---------- Config (override with environment variables) ----------
const PORT = parseInt(process.env.PORT || '3000', 10);
// Authoring mode: only this computer can open the site (set HOST=0.0.0.0 to allow others on your network)
const HOST = process.env.HOST || '127.0.0.1';
// Comma separated. Exact IPs or prefix with * e.g. "192.168.1.*,203.0.113.5"
const ADMIN_IPS = (process.env.ADMIN_IPS || '127.0.0.1,::1,localhost')
  .split(',').map(s => s.trim()).filter(Boolean);
// Set TRUST_PROXY=1 only if you run behind nginx / Cloudflare tunnel etc.
const TRUST_PROXY = process.env.TRUST_PROXY || '';
const MAX_IMAGE_MB = parseFloat(process.env.MAX_IMAGE_MB || '10');
const MAX_VIDEO_MB = parseFloat(process.env.MAX_VIDEO_MB || '90');
// Pre-installed owner password. It stays on the server and is never sent to visitors.
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || 'G@nesha.19';

const { SECTIONS } = require('./sections');
const SECTION_KEYS = SECTIONS.map(s => s.key);

// ---------- Database ----------
const { db, DATA_DIR, UPLOAD_DIR } = require('./db');

// First-run sample content
if (db.prepare('SELECT COUNT(*) c FROM works').get().c === 0) {
  const w = db.prepare('INSERT INTO works (section,title,summary) VALUES (?,?,?)')
    .run('granth', 'Shrimad Bhagavad Gita', 'Mahabharat ke Bhishma Parv me Shri Krishna aur Arjun ka divya samvad. 18 adhyay, 700 shlok.');
  db.prepare('INSERT INTO entries (work_id,title,body,position) VALUES (?,?,?,?)').run(
    w.lastInsertRowid, 'Adhyay 2 - Sankhya Yog (namuna)',
    'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥ 2.47 ॥\n\n' +
    'अर्थ: तुम्हारा अधिकार केवल कर्म करने में है, उसके फलों में कभी नहीं। इसलिए तुम कर्म के फल का कारण मत बनो और अकर्म में भी तुम्हारी आसक्ति न हो।\n\n' +
    'Ye ek namuna page hai. Owner is text ko select karke image ya video jod sakta hai, jo isi text ke saath dikhegi.',
    2);
}

// ---------- Helpers ----------
function normIp(ip) {
  ip = String(ip || '');
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}
function isOwnerReq(req) {
  const ip = normIp(req.ip);
  return ADMIN_IPS.some(rule => {
    if (rule === 'localhost') return ip === '127.0.0.1' || ip === '::1';
    if (rule.endsWith('*')) return ip.startsWith(rule.slice(0, -1));
    return ip === rule;
  });
}
function clean(s, max) { return String(s == null ? '' : s).replace(/\r\n/g, '\n').slice(0, max); }
function bad(res, msg, code = 400) { return res.status(code).json({ error: msg }); }
function removeFile(name) {
  if (!name) return;
  fs.unlink(path.join(UPLOAD_DIR, path.basename(name)), () => {});
}

const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' };
const VIDEO_TYPES = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/ogg': '.ogv' };

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = IMAGE_TYPES[file.mimetype] || VIDEO_TYPES[file.mimetype] || '';
      cb(null, crypto.randomBytes(12).toString('hex') + ext);
    }
  }),
  limits: { fileSize: MAX_VIDEO_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES[file.mimetype] || VIDEO_TYPES[file.mimetype]) return cb(null, true);
    cb(new Error('Sirf JPG, PNG, GIF, WEBP images aur MP4, WEBM, OGG videos allowed hain.'));
  }
});

// ---------- App ----------
const app = express();
if (TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(TRUST_PROXY) ? parseInt(TRUST_PROXY, 10) : TRUST_PROXY);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.use((req, res, next) => { req.owner = isOwnerReq(req); next(); });
function safePasswordMatch(candidate) {
  const a = Buffer.from(String(candidate || ''), 'utf8');
  const b = Buffer.from(OWNER_PASSWORD, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const requireOwner = (req, res, next) => {
  if (!req.owner) return bad(res, 'Ye action sirf owner ke network se allowed hai.', 403);
  if (!safePasswordMatch(req.get('x-owner-password'))) return bad(res, 'Owner password galat hai ya nahi diya gaya.', 401);
  next();
};

// Static
app.use('/uploads', express.static(UPLOAD_DIR, {
  maxAge: '7d',
  setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff')
}));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- API ----------
app.get('/api/me', (req, res) => res.json({ owner: req.owner, maxImageMb: MAX_IMAGE_MB, maxVideoMb: MAX_VIDEO_MB }));

app.get('/api/sections', (req, res) => {
  const counts = db.prepare('SELECT section, COUNT(*) c FROM works GROUP BY section').all();
  const map = Object.fromEntries(counts.map(r => [r.section, r.c]));
  res.json(SECTIONS.map(s => ({ ...s, count: map[s.key] || 0 })));
});

// Works
app.get('/api/works', (req, res) => {
  const section = req.query.section;
  if (!SECTION_KEYS.includes(section)) return bad(res, 'Galat section.');
  const rows = db.prepare(`SELECT w.*, (SELECT COUNT(*) FROM entries e WHERE e.work_id=w.id) AS entry_count
                           FROM works w WHERE section=? ORDER BY title COLLATE NOCASE`).all(section);
  res.json(rows);
});

app.post('/api/works', requireOwner, (req, res) => {
  const section = req.body.section;
  const title = clean(req.body.title, 200).trim();
  const summary = clean(req.body.summary, 4000).trim();
  if (!SECTION_KEYS.includes(section)) return bad(res, 'Galat section.');
  if (!title) return bad(res, 'Naam likhna zaroori hai.');
  const r = db.prepare('INSERT INTO works (section,title,summary) VALUES (?,?,?)').run(section, title, summary);
  res.json({ id: r.lastInsertRowid });
});

app.get('/api/works/:id', (req, res) => {
  const w = db.prepare('SELECT * FROM works WHERE id=?').get(req.params.id);
  if (!w) return bad(res, 'Nahi mila.', 404);
  const entries = db.prepare(`SELECT e.id, e.title, e.position,
      (SELECT COUNT(*) FROM media m WHERE m.entry_id=e.id) AS media_count
      FROM entries e WHERE work_id=? ORDER BY position, id`).all(w.id);
  res.json({ work: w, entries });
});

app.put('/api/works/:id', requireOwner, (req, res) => {
  const title = clean(req.body.title, 200).trim();
  const summary = clean(req.body.summary, 4000).trim();
  if (!title) return bad(res, 'Naam likhna zaroori hai.');
  db.prepare('UPDATE works SET title=?, summary=? WHERE id=?').run(title, summary, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/works/:id', requireOwner, (req, res) => {
  const files = db.prepare(`SELECT m.filename FROM media m JOIN entries e ON e.id=m.entry_id WHERE e.work_id=?`).all(req.params.id);
  db.prepare('DELETE FROM works WHERE id=?').run(req.params.id);
  files.forEach(f => removeFile(f.filename));
  res.json({ ok: true });
});

// Entries (chapter / adhyay / sukta / article)
app.post('/api/entries', requireOwner, (req, res) => {
  const workId = parseInt(req.body.work_id, 10);
  const title = clean(req.body.title, 200).trim();
  const body = clean(req.body.body, 300000);
  if (!db.prepare('SELECT 1 FROM works WHERE id=?').get(workId)) return bad(res, 'Granth/Category nahi mili.');
  if (!title) return bad(res, 'Title likhna zaroori hai.');
  let position = parseInt(req.body.position, 10);
  if (!Number.isFinite(position)) {
    position = db.prepare('SELECT COALESCE(MAX(position),0)+1 p FROM entries WHERE work_id=?').get(workId).p;
  }
  const r = db.prepare('INSERT INTO entries (work_id,title,body,position) VALUES (?,?,?,?)').run(workId, title, body, position);
  res.json({ id: r.lastInsertRowid });
});

app.get('/api/entries/:id', (req, res) => {
  const e = db.prepare('SELECT * FROM entries WHERE id=?').get(req.params.id);
  if (!e) return bad(res, 'Nahi mila.', 404);
  const work = db.prepare('SELECT * FROM works WHERE id=?').get(e.work_id);
  const media = db.prepare('SELECT * FROM media WHERE entry_id=? ORDER BY id').all(e.id)
    .map(m => ({ ...m, url: '/uploads/' + m.filename }));
  const prev = db.prepare(`SELECT id,title FROM entries WHERE work_id=? AND (position<? OR (position=? AND id<?))
                           ORDER BY position DESC, id DESC LIMIT 1`).get(e.work_id, e.position, e.position, e.id);
  const next = db.prepare(`SELECT id,title FROM entries WHERE work_id=? AND (position>? OR (position=? AND id>?))
                           ORDER BY position, id LIMIT 1`).get(e.work_id, e.position, e.position, e.id);
  res.json({ entry: e, work, media, prev: prev || null, next: next || null });
});

app.put('/api/entries/:id', requireOwner, (req, res) => {
  const title = clean(req.body.title, 200).trim();
  const body = clean(req.body.body, 300000);
  if (!title) return bad(res, 'Title likhna zaroori hai.');
  let position = parseInt(req.body.position, 10);
  const cur = db.prepare('SELECT position FROM entries WHERE id=?').get(req.params.id);
  if (!cur) return bad(res, 'Nahi mila.', 404);
  if (!Number.isFinite(position)) position = cur.position;
  db.prepare(`UPDATE entries SET title=?, body=?, position=?, updated_at=datetime('now') WHERE id=?`)
    .run(title, body, position, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/entries/:id', requireOwner, (req, res) => {
  const files = db.prepare('SELECT filename FROM media WHERE entry_id=?').all(req.params.id);
  db.prepare('DELETE FROM entries WHERE id=?').run(req.params.id);
  files.forEach(f => removeFile(f.filename));
  res.json({ ok: true });
});

// Original text download
app.get('/api/entries/:id/download', (req, res) => {
  const e = db.prepare('SELECT * FROM entries WHERE id=?').get(req.params.id);
  if (!e) return bad(res, 'Nahi mila.', 404);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.attachment((e.title.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'text') + '.txt');
  res.send('\uFEFF' + e.title + '\n\n' + e.body + '\n');
});

// Media
app.post('/api/entries/:id/media', requireOwner, upload.single('file'), (req, res) => {
  const file = req.file;
  const fail = (msg, code) => { if (file) removeFile(file.filename); return bad(res, msg, code); };
  if (!file) return bad(res, 'Image ya video file chuniye.');
  const entry = db.prepare('SELECT id, body FROM entries WHERE id=?').get(req.params.id);
  if (!entry) return fail('Page nahi mila.', 404);
  const isImage = !!IMAGE_TYPES[file.mimetype];
  if (isImage && file.size > MAX_IMAGE_MB * 1024 * 1024) return fail(`Image ${MAX_IMAGE_MB} MB se chhoti honi chahiye.`);

  let start = parseInt(req.body.start, 10), end = parseInt(req.body.end, 10);
  let anchorText = '';
  if (Number.isFinite(start) && Number.isFinite(end) && end > start && start >= 0 && end <= entry.body.length) {
    anchorText = entry.body.slice(start, end);
  } else { start = null; end = null; }

  const r = db.prepare(`INSERT INTO media (entry_id,kind,filename,original_name,caption,anchor_start,anchor_end,anchor_text)
                        VALUES (?,?,?,?,?,?,?,?)`)
    .run(entry.id, isImage ? 'image' : 'video', file.filename,
         Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 200),
         clean(req.body.caption, 500).trim(), start, end, anchorText);
  res.json({ id: r.lastInsertRowid });
});

app.get('/api/media/:id/download', (req, res) => {
  const m = db.prepare('SELECT * FROM media WHERE id=?').get(req.params.id);
  if (!m) return bad(res, 'Nahi mila.', 404);
  res.download(path.join(UPLOAD_DIR, path.basename(m.filename)), m.original_name);
});

app.delete('/api/media/:id', requireOwner, (req, res) => {
  const m = db.prepare('SELECT filename FROM media WHERE id=?').get(req.params.id);
  if (!m) return bad(res, 'Nahi mila.', 404);
  db.prepare('DELETE FROM media WHERE id=?').run(req.params.id);
  removeFile(m.filename);
  res.json({ ok: true });
});

// Recently added pages (home screen)
app.get('/api/recent', (req, res) => {
  res.json(db.prepare(`SELECT e.id, e.title, e.updated_at, w.title AS work_title, w.section
                       FROM entries e JOIN works w ON w.id=e.work_id
                       ORDER BY e.updated_at DESC, e.id DESC LIMIT 8`).all());
});

// Search
app.get('/api/search', (req, res) => {
  const q = clean(req.query.q, 100).trim();
  if (q.length < 2) return res.json({ works: [], entries: [] });
  const like = '%' + q.replace(/[%_\\]/g, m => '\\' + m) + '%';
  const works = db.prepare(`SELECT id, section, title, summary FROM works
                            WHERE title LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' LIMIT 20`).all(like, like);
  const entries = db.prepare(`SELECT e.id, e.title, w.title AS work_title, w.section,
                                     substr(e.body, MAX(1, instr(lower(e.body), lower(?)) - 40), 140) AS snippet
                              FROM entries e JOIN works w ON w.id=e.work_id
                              WHERE e.title LIKE ? ESCAPE '\\' OR e.body LIKE ? ESCAPE '\\' LIMIT 40`).all(q, like, like);
  res.json({ works, entries });
});

// Single page app fallback
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Errors (multer etc.)
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') return bad(res, `File ${MAX_VIDEO_MB} MB se badi hai.`);
  if (err) return bad(res, err.message || 'Kuch galat ho gaya.');
  next();
});

app.listen(PORT, HOST, () => {
  console.log(`Indian Mythology chal raha hai: http://localhost:${PORT}`);
  console.log('Owner (admin) IPs:', ADMIN_IPS.join(', '));
});
