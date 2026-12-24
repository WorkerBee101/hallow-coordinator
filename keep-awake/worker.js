// Keeps the free Supabase project from being paused for inactivity, by reading from the
// database a few times a day. It uses only the public anon key from web/config.js, and the
// database's access rules return no rows to it, so it never sees neighbors' data.
// Runs on Cloudflare (see wrangler.toml) and from .github/workflows/keep-awake.yml.
globalThis.window ??= globalThis;  // config.js expects a browser
await import('../web/config.js');
const { url, key } = globalThis.HUB_CONFIG;

const TABLES = ['homes', 'channels', 'events'];

async function read(table) {
  const r = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`${table}: HTTP ${r.status} ${body.slice(0, 200)}`);
  console.log(`${table}: HTTP ${r.status}, ${JSON.parse(body).length} rows visible`);
}

export default {
  async scheduled() {
    for (const table of TABLES) await read(table);
  },
};
