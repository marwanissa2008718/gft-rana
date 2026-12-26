const WISHES_ID = "main";
const MAX_LIT_INDEX = 99;
const MAX_SHARED_STARS = 40;
const MAX_WISH_CHARS = 90;
const MAX_BODY_BYTES = 32768;
const STAR_ID_PATTERN = /^[a-z0-9_-]{8,64}$/i;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function normalizeLit(value) {
  if (!Array.isArray(value)) return null;
  const lit = new Set();
  for (const item of value) {
    if (!Number.isSafeInteger(item) || item < 0 || item > MAX_LIT_INDEX) continue;
    lit.add(item);
  }
  return [...lit].sort((a, b) => a - b);
}

function normalizeStars(value) {
  if (!Array.isArray(value) || value.length > MAX_SHARED_STARS) return null;
  const seen = new Set();
  const stars = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !STAR_ID_PATTERN.test(item.id) || typeof item.t !== "string") return null;
    if (seen.has(item.id)) continue;
    seen.add(item.id);

    const text = Array.from(item.t.normalize("NFC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\./g, "").replace(/\s+/g, " ").trim()).slice(0, MAX_WISH_CHARS).join("");
    if (!text) return null;
    const x = Number(item.x), y = Number(item.y), ph = Number(item.ph);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(ph)) return null;
    stars.push({ id: item.id, t: text, x: Math.max(0.04, Math.min(0.96, x)), y: Math.max(0.06, Math.min(0.92, y)), ph: ((ph % 6.283185307179586) + 6.283185307179586) % 6.283185307179586 });
  }
  return stars;
}

function rowsToStars(rows) {
  return rows.map(row => ({ id: row.id, t: row.t, x: row.x, y: row.y, ph: row.ph, createdAt: Number(row.createdAt) / 1000 }));
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Database binding DB is missing" }, 503);

  try {
    if (request.method === "GET") {
      const [row, result] = await Promise.all([
        env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first(),
        env.DB.prepare("SELECT star_id AS id, text AS t, x, y, ph, created_at AS createdAt FROM wish_stars ORDER BY created_at ASC, star_id ASC LIMIT ?").bind(MAX_SHARED_STARS).all()
      ]);
      let stored = [];
      try { stored = row ? JSON.parse(row.lit) : []; } catch (_) {}
      return json({ lit: normalizeLit(stored) || [], stars: rowsToStars(result.results || []) });
    }

    if (request.method === "PUT") {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);
      let body;
      try { body = JSON.parse(raw); } catch (_) { return json({ error: "Invalid JSON" }, 400); }
      const incomingLit = normalizeLit(body && body.lit);
      if (!incomingLit) return json({ error: "lit must be an array" }, 400);
      const incomingStars = body.stars === undefined ? [] : normalizeStars(body.stars);
      if (!incomingStars) return json({ error: "stars must contain valid wish entries" }, 400);

      const row = await env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first();
      let existing = [];
      try { existing = row ? JSON.parse(row.lit) : []; } catch (_) {}
      const lit = normalizeLit([...(normalizeLit(existing) || []), ...incomingLit]) || incomingLit;
      const updatedAt = Date.now();
      const baseTime = updatedAt * 1000;
      const statements = [
        env.DB.prepare(`INSERT INTO wishes (wish_id, lit, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(wish_id) DO UPDATE SET lit = excluded.lit, updated_at = excluded.updated_at`)
          .bind(WISHES_ID, JSON.stringify(lit), updatedAt),
        ...incomingStars.map((star, index) => env.DB.prepare("INSERT OR IGNORE INTO wish_stars (star_id, text, x, y, ph, created_at) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(star.id, star.t, star.x, star.y, star.ph, baseTime + index)),
        env.DB.prepare("DELETE FROM wish_stars WHERE star_id NOT IN (SELECT star_id FROM wish_stars ORDER BY created_at DESC, star_id DESC LIMIT ?)").bind(MAX_SHARED_STARS)
      ];
      await env.DB.batch(statements);

      const [savedRow, savedStars] = await Promise.all([
        env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first(),
        env.DB.prepare("SELECT star_id AS id, text AS t, x, y, ph, created_at AS createdAt FROM wish_stars ORDER BY created_at ASC, star_id ASC LIMIT ?").bind(MAX_SHARED_STARS).all()
      ]);
      let savedLit = lit;
      try { savedLit = savedRow ? normalizeLit(JSON.parse(savedRow.lit)) || lit : lit; } catch (_) {}
      return json({ ok: true, lit: savedLit, stars: rowsToStars(savedStars.results || []), updatedAt });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (_) {
    return json({ error: "Wishes operation failed" }, 500);
  }
}
