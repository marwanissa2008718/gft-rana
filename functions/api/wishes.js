const WISHES_ID = "main";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Database binding DB is missing" }, 503);
  
  try {
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT lit FROM wishes WHERE wish_id = ?").bind(WISHES_ID).first();
      return json({ lit: row ? JSON.parse(row.lit) : [] });
    }
    
    if (request.method === "PUT" || request.method === "POST") {
      const body = await request.json();
      const lit = Array.isArray(body.lit) ? body.lit : [];
      const updatedAt = Date.now();
      await env.DB.prepare(`INSERT INTO wishes (wish_id, lit, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(wish_id) DO UPDATE SET lit = excluded.lit, updated_at = excluded.updated_at`)
        .bind(WISHES_ID, JSON.stringify(lit), updatedAt).run();
      return json({ ok: true, lit, updatedAt });
    }
    
    if (request.method === "DELETE") {
      await env.DB.prepare("DELETE FROM wishes WHERE wish_id = ?").bind(WISHES_ID).run();
      return json({ ok: true });
    }
    
    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    return json({ error: "Wishes operation failed" }, 500);
  }
}
