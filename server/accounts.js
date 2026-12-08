// User accounts + cloud history, stored in a single SQLite file (Node's built-in node:sqlite, no extra install).
// Passwords are hashed with scrypt; sessions are random tokens (only their SHA-256 is stored).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import express from 'express';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import { HttpError, looksLikeImage, clean } from './util.js';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 60;
const MAX_ENTRIES = 300; // per user; the oldest are removed beyond this
const MAX_ENTRY_BYTES = 3 * 1024 * 1024;
const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/;
const ID = /^[a-zA-Z0-9_-]{1,80}$/;
const IMAGE_KEY = /^[a-zA-Z0-9_-]{1,80}(\.[a-zA-Z0-9_-]{1,40})?$/;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const hashPassword = (password, salt) => scrypt(String(password).normalize('NFKC'), salt, 64);

export function openDb(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'tradevision.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      pass_hash BLOB NOT NULL,
      salt BLOB NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash BLOB PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS history (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE TABLE IF NOT EXISTS images (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      entry_id TEXT NOT NULL,
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (user_id, key)
    );
  `);
  return db;
}

export function createAccounts({ dataDir, sameOrigin, authLimiter, appPasswordOk }) {
  const db = openDb(dataDir);
  const q = {
    userByName: db.prepare('SELECT id, username, pass_hash, salt FROM users WHERE username = ?'),
    addUser: db.prepare('INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)'),
    addSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
    session: db.prepare('SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'),
    delSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    list: db.prepare('SELECT data FROM history WHERE user_id = ? ORDER BY at DESC'),
    upsert: db.prepare(`INSERT INTO history (user_id, id, at, updated_at, data) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, id) DO UPDATE SET at = excluded.at, updated_at = excluded.updated_at, data = excluded.data`),
    hasEntry: db.prepare('SELECT 1 FROM history WHERE user_id = ? AND id = ?'),
    overflow: db.prepare('SELECT id FROM history WHERE user_id = ? ORDER BY at DESC LIMIT -1 OFFSET ?'),
    delEntry: db.prepare('DELETE FROM history WHERE user_id = ? AND id = ?'),
    delEntryImages: db.prepare('DELETE FROM images WHERE user_id = ? AND entry_id = ?'),
    delAll: db.prepare('DELETE FROM history WHERE user_id = ?'),
    delAllImages: db.prepare('DELETE FROM images WHERE user_id = ?'),
    putImage: db.prepare(`INSERT INTO images (user_id, key, entry_id, mime, data) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, key) DO UPDATE SET entry_id = excluded.entry_id, mime = excluded.mime, data = excluded.data`),
    getImage: db.prepare('SELECT mime, data FROM images WHERE user_id = ? AND key = ?'),
  };
  setInterval(() => q.purgeSessions.run(Date.now()), 6 * 3600_000).unref();

  // A random password hash used when the username does not exist, so the response time does not reveal it.
  const dummySalt = crypto.randomBytes(16);
  const dummyHash = hashPassword('not-a-real-password', dummySalt);

  function newSession(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    q.addSession.run(sha(token), user.id, Date.now() + SESSION_DAYS * 86_400_000);
    return { token, username: user.username };
  }

  // Reads "Authorization: Bearer <token>" and sets req.user when the session is valid.
  function authenticate(req, _res, next) {
    const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.get('authorization') || '');
    if (m) {
      const row = q.session.get(sha(m[1]), Date.now());
      if (row) { req.user = { id: Number(row.id), username: row.username }; req.tokenHash = sha(m[1]); }
    }
    next();
  }
  function requireUser(req, _res, next) {
    if (!req.user) return next(new HttpError(401, 'Please sign in again (your session has expired).'));
    next();
  }

  const router = express.Router();
  const json = express.json({ limit: MAX_ENTRY_BYTES + 64 * 1024 });

  router.post('/auth/register', sameOrigin, authLimiter, json, async (req, res, next) => {
    try {
      if (!appPasswordOk(req)) throw new HttpError(401, 'This server is password protected. Enter the app password below to create an account.');
      const username = clean(req.body?.username, 40).trim();
      const password = String(req.body?.password ?? '');
      if (!USERNAME.test(username)) throw new HttpError(400, 'Username must be 3-32 characters: letters, numbers, dot, dash or underscore.');
      if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters.');
      if (q.userByName.get(username)) throw new HttpError(409, 'That username is taken. Choose another or sign in.');
      const salt = crypto.randomBytes(16);
      const hash = await hashPassword(password, salt);
      const { lastInsertRowid } = q.addUser.run(username, hash, salt, Date.now());
      res.status(201).json(newSession({ id: Number(lastInsertRowid), username }));
    } catch (err) {
      if (/UNIQUE/.test(err?.message)) return next(new HttpError(409, 'That username is taken. Choose another or sign in.'));
      next(err);
    }
  });

  router.post('/auth/login', sameOrigin, authLimiter, json, async (req, res, next) => {
    try {
      const username = clean(req.body?.username, 40).trim();
      const password = String(req.body?.password ?? '').slice(0, 200);
      const user = username ? q.userByName.get(username) : null;
      const hash = user ? await hashPassword(password, user.salt) : await dummyHash;
      if (!user || !crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(user.pass_hash))) {
        throw new HttpError(401, 'Wrong username or password.');
      }
      res.json(newSession({ id: Number(user.id), username: user.username }));
    } catch (err) { next(err); }
  });

  router.post('/auth/logout', sameOrigin, (req, res) => {
    if (req.tokenHash) q.delSession.run(req.tokenHash);
    res.json({ ok: true });
  });

  router.get('/auth/me', requireUser, (req, res) => res.json({ username: req.user.username }));

  // ---- History ----
  router.get('/history', requireUser, (req, res) => {
    const rows = q.list.all(req.user.id);
    res.type('application/json').send(`{"items":[${rows.map((r) => r.data).join(',')}]}`);
  });

  router.put('/history/:id', sameOrigin, requireUser, json, (req, res, next) => {
    try {
      const { id } = req.params;
      const entry = req.body;
      if (!ID.test(id) || !entry || typeof entry !== 'object' || Array.isArray(entry) || entry.id !== id) {
        throw new HttpError(400, 'Invalid history entry.');
      }
      const at = Number(entry.at) || Date.now();
      const updatedAt = Number(entry.updatedAt) || at;
      delete entry.synced;
      const data = JSON.stringify(entry);
      if (Buffer.byteLength(data) > MAX_ENTRY_BYTES) throw new HttpError(413, 'This history entry is too large to sync.');
      q.upsert.run(req.user.id, id, at, updatedAt, data);
      for (const { id: old } of q.overflow.all(req.user.id, MAX_ENTRIES)) {
        q.delEntry.run(req.user.id, old);
        q.delEntryImages.run(req.user.id, old);
      }
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  router.delete('/history/:id', sameOrigin, requireUser, (req, res) => {
    q.delEntry.run(req.user.id, req.params.id);
    q.delEntryImages.run(req.user.id, req.params.id);
    res.json({ ok: true });
  });

  router.delete('/history', sameOrigin, requireUser, (req, res) => {
    q.delAll.run(req.user.id);
    q.delAllImages.run(req.user.id);
    res.json({ ok: true });
  });

  // ---- Chart screenshots of history entries (key = entry id, or "<entry id>.<confirmation id>") ----
  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 2, parts: 3 },
  }).single('image');

  router.put('/images/:key', sameOrigin, requireUser, imageUpload, (req, res, next) => {
    try {
      const { key } = req.params;
      const entryId = key.split('.')[0];
      if (!IMAGE_KEY.test(key)) throw new HttpError(400, 'Invalid image key.');
      if (!req.file || !looksLikeImage(req.file.buffer)) throw new HttpError(400, 'Not a valid image.');
      if (!q.hasEntry.get(req.user.id, entryId)) throw new HttpError(404, 'Save the history entry before its image.');
      const mime = /^image\/(png|jpeg|webp|heic|heif)$/.test(req.file.mimetype) ? req.file.mimetype : 'image/jpeg';
      q.putImage.run(req.user.id, key, entryId, mime, req.file.buffer);
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  router.get('/images/:key', requireUser, (req, res, next) => {
    const row = IMAGE_KEY.test(req.params.key) ? q.getImage.get(req.user.id, req.params.key) : null;
    if (!row) return next(new HttpError(404, 'Image not found.'));
    res.type(row.mime).send(Buffer.from(row.data));
  });

  return { router, authenticate };
}
