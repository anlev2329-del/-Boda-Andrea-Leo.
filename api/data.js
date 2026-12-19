// Base de datos de la boda: un documento JSON guardado en Vercel Blob (privado).
// Acceso protegido con la "clave de la boda" que Andrea y Leo crean desde la app.
import { put, get, head, list } from '@vercel/blob';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

const DATA = 'boda/data.json';
const AUTH = 'boda/auth.json';
const MAX = 4 * 1024 * 1024;

async function readJSON(path) {
  const r = await get(path, { access: 'private', useCache: false }).catch(e => { if (e && e.name === 'BlobNotFoundError') return null; throw e; });
  if (!r || r.statusCode !== 200) return null;
  const text = await new Response(r.stream).text();
  return { json: JSON.parse(text), etag: r.blob.etag, uploadedAt: r.blob.uploadedAt };
}
const hashKey = (key, salt) => scryptSync(String(key), Buffer.from(salt, 'hex'), 32).toString('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const send = (res, code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > MAX) throw new Error('too-large'); }
  return raw ? JSON.parse(raw) : {};
}
async function checkKey(req) {
  const key = req.headers['x-boda-key'];
  if (!key) return false;
  const auth = await readJSON(AUTH);
  if (!auth) return false;
  const a = Buffer.from(hashKey(key, auth.json.salt), 'hex'), b = Buffer.from(auth.json.hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    const op = url.searchParams.get('op');

    if (req.method === 'GET' && op === 'status') {
      const auth = await head(AUTH).catch(() => null);
      return send(res, 200, { configured: !!auth });
    }

    if (req.method === 'POST' && op === 'setup') {
      const { key } = await readBody(req);
      if (typeof key !== 'string' || key.trim().length < 8) return send(res, 400, { error: 'La clave debe tener al menos 8 caracteres.' });
      const salt = randomBytes(16).toString('hex');
      try {
        await put(AUTH, JSON.stringify({ salt, hash: hashKey(key.trim(), salt), createdAt: new Date().toISOString() }), { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' });
      } catch (e) {
        return send(res, 409, { error: 'Ya existe una clave para esta boda. Usen "Conectar este dispositivo".' });
      }
      return send(res, 200, { ok: true });
    }

    if (!(await checkKey(req))) { await sleep(700); return send(res, 401, { error: 'Clave incorrecta.' }); }

    if (req.method === 'GET' && op === 'head') {
      const h = await head(DATA).catch(() => null);
      return send(res, 200, { etag: h ? h.etag : null, savedAt: h ? h.uploadedAt : null });
    }
    if (req.method === 'GET' && op === 'backups') {
      const l = await list({ prefix: 'boda/backups/' });
      return send(res, 200, { backups: l.blobs.map(b => ({ name: b.pathname.replace('boda/backups/', ''), size: b.size, at: b.uploadedAt })).sort((a, b) => b.name.localeCompare(a.name)) });
    }
    if (req.method === 'GET' && op === 'backup') {
      const name = (url.searchParams.get('name') || '').replace(/[^0-9a-zA-Z_.-]/g, '');
      const b = name && await readJSON('boda/backups/' + name);
      return b ? send(res, 200, { data: b.json.data }) : send(res, 404, { error: 'No existe ese respaldo.' });
    }
    if (req.method === 'GET') {
      const d = await readJSON(DATA);
      return send(res, 200, d ? { etag: d.etag, savedAt: d.uploadedAt, data: d.json.data } : { etag: null, data: null });
    }
    if (req.method === 'PUT') {
      const body = await readBody(req);
      if (!body || typeof body.data !== 'object' || !body.data) return send(res, 400, { error: 'Datos inválidos.' });
      const cur = await head(DATA).catch(() => null);
      if (cur && !body.force && body.etag !== cur.etag) {
        const d = await readJSON(DATA);
        return send(res, 409, { error: 'conflict', etag: d.etag, savedAt: d.uploadedAt, data: d.json.data });
      }
      const payload = JSON.stringify({ data: body.data, savedBy: String(body.device || '').slice(0, 40) });
      const opts = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' };
      if (cur && !body.force) opts.ifMatch = cur.etag;
      let r;
      try { r = await put(DATA, payload, opts); }
      catch (e) {
        if (e && e.name === 'BlobPreconditionFailedError') { const d = await readJSON(DATA); return send(res, 409, { error: 'conflict', etag: d.etag, savedAt: d.uploadedAt, data: d.json.data }); }
        throw e;
      }
      // Copia diaria: si algo se borra por error, se puede recuperar el día anterior.
      const day = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
      await put(`boda/backups/${day}.json`, payload, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' }).catch(() => {});
      const h = await head(DATA).catch(() => null);
      return send(res, 200, { etag: h ? h.etag : r.etag, savedAt: h ? h.uploadedAt : new Date().toISOString() });
    }
    return send(res, 405, { error: 'Método no permitido.' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'Error del servidor. Los datos siguen guardados en este dispositivo.' });
  }
}
