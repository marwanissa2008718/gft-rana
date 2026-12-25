const MAX_PAGES = 400;
const MAX_TEXT = 6000;
const DIARY_ID = 'main';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function normalizePages(pages) {
  if (!Array.isArray(pages)) return [];
  return pages.slice(0, MAX_PAGES).map((p, n) => ({
    i: typeof p?.i === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(p.i) ? p.i : `p${n}`,
    d: typeof p?.d === 'string' ? p.d.slice(0, 40) : '',
    t: typeof p?.t === 'string' ? p.t.slice(0, MAX_TEXT) : '',
    u: Number.isFinite(Number(p?.u)) ? Number(p.u) : 0,
    o: Number.isFinite(Number(p?.o)) ? Number(p.o) : n
  }));
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: 'Database binding DB is missing' }, 503);
  try {
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT pages, updated_at FROM diaries WHERE diary_id = ?').bind(DIARY_ID).first();
      return json({ pages: row ? JSON.parse(row.pages) : [{ i: 'p0', d: '', t: '', u: 0, o: 0 }], updatedAt: row?.updated_at || 0 });
    }
    if (request.method === 'PUT' || request.method === 'POST') {
      const body = await request.json();
      const pages = normalizePages(body.pages);
      if (!pages.length) pages.push({ i: 'p0', d: '', t: '', u: 0, o: 0 });
      const updatedAt = Date.now();
      await env.DB.prepare(`INSERT INTO diaries (diary_id, pages, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(diary_id) DO UPDATE SET pages = excluded.pages, updated_at = excluded.updated_at`)
        .bind(DIARY_ID, JSON.stringify(pages), updatedAt).run();
      return json({ ok: true, pages, updatedAt });
    }
    if (request.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM diaries WHERE diary_id = ?').bind(DIARY_ID).run();
      return json({ ok: true });
    }
    return json({ error: 'Method not allowed' }, 405);
  } catch (error) {
    return json({ error: 'Diary operation failed' }, 500);
  }
}
