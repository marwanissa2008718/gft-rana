const WISHES_ID = "main";
const MAX_LIT_INDEX = 99;
const MAX_BODY_BYTES = 4096;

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

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Database binding DB is missing" }, 503);

  try {
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first();
      let stored = [];
      try { stored = row ? JSON.parse(row.lit) : []; } catch (_) {}
      return json({ lit: normalizeLit(stored) || [] });
    }

    if (request.method === "PUT") {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);
      let body;
      try { body = JSON.parse(raw); } catch (_) { return json({ error: "Invalid JSON" }, 400); }
      const incoming = normalizeLit(body && body.lit);
      if (!incoming) return json({ error: "lit must be an array" }, 400);

      const row = await env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first();
      let existing = [];
      try { existing = row ? JSON.parse(row.lit) : []; } catch (_) {}
      const lit = normalizeLit([...(normalizeLit(existing) || []), ...incoming]) || incoming;
      const updatedAt = Date.now();
      await env.DB.prepare(`INSERT INTO wishes (wish_id, lit, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(wish_id) DO UPDATE SET lit = excluded.lit, updated_at = excluded.updated_at`)
        .bind(WISHES_ID, JSON.stringify(lit), updatedAt).run();
      return json({ ok: true, lit, updatedAt });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (_) {
    return json({ error: "Wishes operation failed" }, 500);
  }
}
