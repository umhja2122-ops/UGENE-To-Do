'use strict';
/* سيرفر مختبر يوجين: مزامنة + رفع نتائج + بوابة باحثين + سجل تدقيق + وسيط ذكاء اصطناعي.
   بلا اعتماديات خارجية. يحتاج Node.js 18 أو أحدث.  تشغيل:  TOKEN=سر-طويل node server.js */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream');

const PORT = +process.env.PORT || 8787;
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOADS = path.resolve(process.env.UPLOAD_DIR || path.join(DATA, 'uploads'));
const PORTAL_CODE = process.env.PORTAL_CODE || '';
const LAB = process.env.LAB_NAME || 'مختبر يوجين العلمي';
const AI_KEY = process.env.ANTHROPIC_API_KEY || '';
const MAX_UP = (+process.env.MAX_UPLOAD_MB || 500) * 1024 * 1024;
const WWW = path.resolve(process.env.WWW_DIR || (fs.existsSync(path.join(__dirname, 'www')) ? path.join(__dirname, 'www') : path.join(__dirname, '..', 'www')));
const KEYS = ['researchers', 'tasks', 'items', 'samples', 'inv', 'runs', 'protos', 'mixes', 'lists', 'equip', 'books'];

fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

// ---------- الرمز السري ----------
let TOKEN = process.env.TOKEN || '';
const tokFile = path.join(DATA, 'token.txt');
if (!TOKEN) {
  if (fs.existsSync(tokFile)) TOKEN = fs.readFileSync(tokFile, 'utf8').trim();
  else { TOKEN = crypto.randomBytes(18).toString('base64url'); fs.writeFileSync(tokFile, TOKEN, { mode: 0o600 }); }
}
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const authed = req => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  return !!m && crypto.timingSafeEqual(sha(m[1]), sha(TOKEN));
};

// ---------- التخزين ----------
const dbFile = path.join(DATA, 'db.json'), reqFile = path.join(DATA, 'requests.json'), audFile = path.join(DATA, 'audit.jsonl');
const load = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const db = load(dbFile, { rev: 0, data: {}, tomb: {} });
KEYS.forEach(k => { db.data[k] = db.data[k] || {}; });
const reqs = load(reqFile, []);
const timers = {};
const persist = (f, obj) => {
  clearTimeout(timers[f]);
  timers[f] = setTimeout(() => {
    const tmp = f + '.tmp';
    fs.writeFile(tmp, JSON.stringify(obj), err => { if (!err) fs.rename(tmp, f, () => {}); });
  }, 300);
};
const flush = () => { fs.writeFileSync(dbFile, JSON.stringify(db)); fs.writeFileSync(reqFile, JSON.stringify(reqs)); };
['SIGINT', 'SIGTERM'].forEach(s => process.on(s, () => { try { flush(); } catch (e) { /* ignore */ } process.exit(0); }));

let audit = [];
try {
  audit = fs.readFileSync(audFile, 'utf8').split('\n').filter(Boolean).slice(-3000).map(l => JSON.parse(l));
} catch (e) { audit = []; }
const log = e => {
  e.t = Date.now(); audit.push(e); if (audit.length > 3000) audit.shift();
  fs.appendFile(audFile, JSON.stringify(e) + '\n', () => {});
};

// ---------- أدوات ----------
const rid = () => crypto.randomBytes(6).toString('hex');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const track = () => Array.from(crypto.randomBytes(8), b => ALPHA[b % ALPHA.length]).join('');
const san = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N}_\-. ]/gu, '_').replace(/\.{2,}/g, '.').replace(/^[. ]+/, '').trim().slice(0, 120) || 'file';
const clip = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const titleOf = r => r && (r.title || r.name || r.code || '') || '';

function body(req, max) {
  return new Promise((res, rej) => {
    const ch = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { rej(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else ch.push(c); });
    req.on('end', () => res(Buffer.concat(ch)));
    req.on('error', rej);
  });
}
const json = async (req, max = 20e6) => { const b = await body(req, max); try { return JSON.parse(b.toString('utf8') || '{}'); } catch (e) { throw Object.assign(new Error('bad json'), { code: 400 }); } };

const hits = new Map();
function limited(req, bucket, max) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), k = bucket + ip, now = Date.now();
  const a = (hits.get(k) || []).filter(t => now - t < 3600e3);
  a.push(now); hits.set(k, a);
  return a.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some(t => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

function send(res, code, obj, type) {
  const b = type ? obj : JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(b);
}

// ---------- المزامنة ----------
function sync(b, who, dev) {
  const since = +b.since || 0;
  let n = 0;
  for (const k of KEYS) {
    const arr = b.push && Array.isArray(b.push[k]) ? b.push[k] : [];
    for (const rec of arr) {
      if (!rec || typeof rec !== 'object' || !rec.id) continue;
      const id = String(rec.id), ex = db.data[k][id], tb = db.tomb[id], u = +rec._u || 0;
      if (tb && tb.u >= u) continue;
      if (!ex || u > (+ex._u || 0)) {
        rec._r = ++db.rev; db.data[k][id] = rec; delete db.tomb[id]; n++;
        let note = '';
        if (ex && k === 'tasks' && ex.status !== rec.status) note = 'الحالة: ' + ex.status + ' ← ' + rec.status;
        log({ who, dev, act: ex ? 'edit' : 'add', k, id, title: titleOf(rec), note });
      }
    }
  }
  for (const d of Array.isArray(b.del) ? b.del : []) {
    if (!d || !d.id || !KEYS.includes(d.k)) continue;
    const id = String(d.id), ex = db.data[d.k][id], u = +d.u || Date.now();
    if (ex && u >= (+ex._u || 0)) {
      delete db.data[d.k][id]; db.tomb[id] = { k: d.k, id, u, r: ++db.rev }; n++;
      log({ who, dev, act: 'del', k: d.k, id, title: titleOf(ex) });
    } else if (!ex && !db.tomb[id]) db.tomb[id] = { k: d.k, id, u, r: ++db.rev };
  }
  if (n) persist(dbFile, db);
  const changes = {};
  for (const k of KEYS) { const l = Object.values(db.data[k]).filter(r => r._r > since); if (l.length) changes[k] = l; }
  return { ok: true, rev: db.rev, changes, del: Object.values(db.tomb).filter(t => t.r > since) };
}

// ---------- بوابة الباحثين ----------
const PUB = r => ({ code: r.code, type: r.type, status: r.status, msg: r.msg || '', date: r.date, created: r.created, hist: r.hist || [] });
const STATUS = ['new', 'accepted', 'inprogress', 'waiting', 'done', 'rejected'];

async function portalSubmit(req, res) {
  if (limited(req, 'sub', 20)) return send(res, 429, { error: 'محاولات كثيرة، حاول لاحقاً' });
  const b = await json(req, 100e3);
  if (PORTAL_CODE && b.code !== PORTAL_CODE) return send(res, 403, { error: 'رمز البوابة غير صحيح' });
  const r = { id: rid(), code: track(), name: clip(b.name, 80), phone: clip(b.phone, 30), email: clip(b.email, 80), type: clip(b.type, 80),
    samples: clip(b.samples, 800), materials: clip(b.materials, 800), date: clip(b.date, 10), notes: clip(b.notes, 1000), created: Date.now(), status: 'new', msg: '', hist: [] };
  if (!r.name || !r.type) return send(res, 400, { error: 'الاسم ونوع التجربة مطلوبان' });
  r.hist.push({ t: r.created, s: 'new', m: '' });
  reqs.push(r); persist(reqFile, reqs);
  log({ who: r.name, dev: 'portal', act: 'request', k: 'requests', id: r.id, title: r.type });
  send(res, 200, { ok: true, code: r.code });
}

// ---------- رفع الملفات ----------
async function upload(req, res, q) {
  const dir = san(q.get('dir') || 'غير-مصنف'), name = san(q.get('name') || 'file');
  const folder = path.join(UPLOADS, dir);
  if (!folder.startsWith(UPLOADS + path.sep)) return send(res, 400, { error: 'مسار غير صالح' });
  fs.mkdirSync(folder, { recursive: true });
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  let final = name, i = 1;
  while (fs.existsSync(path.join(folder, final))) final = base + '_' + (++i) + ext;
  const tmp = path.join(folder, '.' + rid() + '.part');
  let size = 0;
  req.on('data', c => { size += c.length; if (size > MAX_UP) req.destroy(); });
  pipeline(req, fs.createWriteStream(tmp), err => {
    if (err || size > MAX_UP) { fs.unlink(tmp, () => {}); return send(res, err && size <= MAX_UP ? 500 : 413, { error: 'فشل الرفع أو الملف كبير' }); }
    fs.rename(tmp, path.join(folder, final), e2 => {
      if (e2) return send(res, 500, { error: 'تعذر الحفظ' });
      log({ who: req.headers['x-who'] ? decodeURIComponent(req.headers['x-who']) : '', dev: 'upload', act: 'upload', k: 'files', id: dir + '/' + final, title: final, note: Math.round(size / 1024) + ' KB' });
      send(res, 200, { ok: true, name: final, dir, size });
    });
  });
}

// ---------- وسيط الذكاء الاصطناعي ----------
async function aiProxy(req, res) {
  if (!AI_KEY) return send(res, 501, { error: { message: 'لم يُضبط ANTHROPIC_API_KEY على السيرفر' } });
  const b = await body(req, 15e6);
  const pr = https.request({ hostname: 'api.anthropic.com', path: '/v1/messages', method: 'POST', timeout: 120e3,
    headers: { 'x-api-key': AI_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'content-length': b.length } }, r => {
    res.writeHead(r.statusCode || 502, { 'Content-Type': 'application/json; charset=utf-8' });
    r.pipe(res);
  });
  pr.on('timeout', () => pr.destroy(new Error('timeout')));
  pr.on('error', e => { if (!res.headersSent) send(res, 502, { error: { message: 'تعذر الوصول إلى خدمة الذكاء الاصطناعي: ' + e.message } }); else res.end(); });
  pr.end(b);
  log({ who: req.headers['x-who'] ? decodeURIComponent(req.headers['x-who']) : '', dev: 'ai', act: 'ai', k: 'ai', id: '', title: 'طلب ذكاء اصطناعي', note: Math.round(b.length / 1024) + ' KB' });
}

// ---------- ملفات ثابتة ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
function serveStatic(res, root, rel) {
  let f = path.join(root, decodeURIComponent(rel || '/'));
  if (!(f === root || f.startsWith(root + path.sep))) return send(res, 403, 'forbidden', 'text/plain');
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => e ? send(res, 404, 'not found', 'text/plain') : send(res, 200, d, MIME[path.extname(f)] || 'application/octet-stream'));
}

// ---------- الموجّه ----------
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Who');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  try {
    if (p === '/') { res.writeHead(302, { Location: fs.existsSync(WWW) ? '/app/' : '/portal' }); return res.end(); }
    if (p.startsWith('/app')) return serveStatic(res, WWW, p.slice(4));
    if (p === '/portal') {
      const h = fs.readFileSync(path.join(__dirname, 'portal.html'), 'utf8').replace(/\{\{LAB\}\}/g, LAB.replace(/[<>&"]/g, ''));
      return send(res, 200, h, 'text/html; charset=utf-8');
    }
    if (p === '/api/portal/info') return send(res, 200, { lab: LAB, needCode: !!PORTAL_CODE });
    if (p === '/api/portal/submit' && req.method === 'POST') return await portalSubmit(req, res);
    if (p === '/api/portal/status') {
      if (limited(req, 'st', 120)) return send(res, 429, { error: 'محاولات كثيرة' });
      const codes = (u.searchParams.get('code') || '').toUpperCase().split(',').slice(0, 20);
      const out = reqs.filter(r => codes.includes(r.code)).map(PUB);
      return send(res, 200, { ok: true, list: out });
    }
    if (!p.startsWith('/api/')) return send(res, 404, 'not found', 'text/plain');

    if (!authed(req)) return send(res, 401, { error: 'الرمز السري غير صحيح' });
    if (p === '/api/me') return send(res, 200, { ok: true, rev: db.rev, lab: LAB, ai: !!AI_KEY, uploads: UPLOADS });
    if (p === '/api/sync' && req.method === 'POST') {
      const b = await json(req);
      return send(res, 200, sync(b, clip(b.who, 60), clip(b.dev, 20)));
    }
    if (p === '/api/upload' && req.method === 'POST') return await upload(req, res, u.searchParams);
    if (p === '/api/ai' && req.method === 'POST') return await aiProxy(req, res);
    if (p === '/api/audit') { const n = Math.min(1000, +u.searchParams.get('limit') || 200); return send(res, 200, { ok: true, list: audit.slice(-n).reverse() }); }
    if (p === '/api/requests' && req.method === 'GET') return send(res, 200, { ok: true, list: reqs.slice().sort((a, b) => b.created - a.created) });
    const m = /^\/api\/requests\/([a-f0-9]+)$/.exec(p);
    if (m && req.method === 'POST') {
      const r = reqs.find(x => x.id === m[1]);
      if (!r) return send(res, 404, { error: 'غير موجود' });
      const b = await json(req, 50e3);
      const st = STATUS.includes(b.status) ? b.status : r.status, msg = clip(b.msg, 400);
      if (st !== r.status || (msg && msg !== r.msg)) {
        r.status = st; r.msg = msg || r.msg; r.hist.push({ t: Date.now(), s: st, m: msg });
        if (b.tid) r.tid = clip(b.tid, 40);
        persist(reqFile, reqs);
        log({ who: clip(b.who, 60), dev: 'app', act: 'request-' + st, k: 'requests', id: r.id, title: r.type, note: msg });
      }
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'مسار غير معروف' });
  } catch (e) {
    send(res, e.code === 413 || e.code === 400 ? e.code : 500, { error: e.message || 'خطأ' });
  }
});

server.listen(PORT, () => {
  console.log('UGENE server على المنفذ ' + PORT);
  console.log('الرمز السري (TOKEN): ' + TOKEN);
  console.log('التطبيق:  http://<عنوان-الجهاز>:' + PORT + '/app/');
  console.log('بوابة الباحثين:  http://<عنوان-الجهاز>:' + PORT + '/portal' + (PORTAL_CODE ? '   (رمز البوابة مطلوب)' : ''));
  console.log('مجلد النتائج: ' + UPLOADS);
});
