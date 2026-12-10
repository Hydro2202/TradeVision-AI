export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// The real type of an uploaded image from its file signature (the declared MIME type can be wrong), or null.
export function imageMime(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.toString('ascii', 4, 8) === 'ftyp') return 'image/heic'; // HEIC / HEIF
  return null;
}
export const looksLikeImage = (buf) => imageMime(buf) !== null;

// Strip control characters and cap the length of user-provided text.
export const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);

// Simple in-memory rate limiter per IP (per minute + per day).
export function makeLimiter({ perMinute, perDay, message = 'Too many requests. Please wait a minute and try again.' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (now - h.dayStart > 86_400_000 && !h.recent.some((t) => now - t < 60_000)) hits.delete(ip);
  }, 10 * 60_000).unref();

  return function rateLimit(req, res, next) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let h = hits.get(ip);
    if (!h) { h = { recent: [], dayStart: now, day: 0 }; hits.set(ip, h); }
    h.recent = h.recent.filter((t) => now - t < 60_000);
    if (now - h.dayStart > 86_400_000) { h.dayStart = now; h.day = 0; }
    if (h.recent.length >= perMinute) {
      res.set('Retry-After', String(Math.ceil((60_000 - (now - h.recent[0])) / 1000)));
      return next(new HttpError(429, message));
    }
    if (h.day >= perDay) return next(new HttpError(429, 'Daily limit reached for this device. Try again tomorrow.'));
    h.recent.push(now);
    h.day += 1;
    next();
  };
}
