// Talks to the app's database. The helper has its own account there, which can add snowman posts and can't read anything.
const API = 'https://aldhkpgkqprwfowepyhy.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFsZGhrcGdrcXByd2Zvd2VweWh5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MzU3MjksImV4cCI6MjExMzExMTcyOX0.qb5KPxVy4901RJIWugyfQur3F6s4lirC3E5FeieDvcE'; // the public key, same as web/config.js

async function call(path, body, { token = KEY, type = 'application/json' } = {}) {
  const r = await fetch(API + path, { method: 'POST', body: type === 'application/json' ? JSON.stringify(body) : body,
    headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': type } });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error((j && (j.message || j.msg || j.error_description)) || `The app answered with error ${r.status}`), { status: r.status });
  return j;
}
async function keep(s) {
  if (!s || !s.access_token || !s.user) throw new Error("Sign-in didn't work");
  const auth = { token: s.access_token, refresh: s.refresh_token, user: s.user.id, ends: Date.now() + (s.expires_in - 120) * 1000 };
  await chrome.storage.local.set({ auth });
  return auth;
}
async function signedIn() {
  const { auth } = await chrome.storage.local.get('auth');
  if (!auth) throw new Error('Not connected to the app yet');
  if (Date.now() < auth.ends) return auth;
  return keep(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: auth.refresh })); // each refresh token works once
}
const rpc = async (name, args = {}) => call('/rest/v1/rpc/' + name, args, { token: (await signedIn()).token });
function live(g) {
  if (!g || !g.connected) throw new Error('Not connected. Get a new code in the app.');
  return g;
}
async function connect(code) {
  const { auth } = await chrome.storage.local.get('auth');
  if (!auth) await keep(await call('/auth/v1/signup', { data: {} }));
  return live(await rpc('text_connect', { code }));
}
const fingerprint = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');

// Uploads the photo, then the post. The file name comes from the message, so trying again can't make a second copy.
async function post({ thread, id, sender, body, sent, jpeg }) {
  const auth = await signedIn(), guid = thread + '/' + id, path = `${auth.user}/${await fingerprint(guid)}.jpg`;
  const bytes = Uint8Array.from(atob(jpeg), c => c.charCodeAt(0));
  try { await call('/storage/v1/object/photos/' + path, new Blob([bytes]), { token: auth.token, type: 'image/jpeg' }); }
  catch (e) { if (e.status !== 409 && !/already exists/i.test(e.message)) throw e; }
  return rpc('text_in', { guid, sender, body: body.slice(0, 200), sent_at: new Date(sent).toISOString(), path });
}

// One request at a time, so two of them never use the same refresh token.
let line = Promise.resolve();
const jobs = { connect: m => connect(m.code), hello: async () => live(await rpc('text_hello')), post: m => post(m) };
chrome.runtime.onMessage.addListener((m, from, answer) => {
  if (from.id !== chrome.runtime.id || !Object.hasOwn(jobs, m.do)) return;
  line = line.then(() => jobs[m.do](m)).then(ok => answer({ ok }), e => answer({ error: e.message }));
  return true;
});

// Wake the Google Messages tab once a minute: Chrome slows a hidden tab's own timers.
chrome.alarms.create('check', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: 'https://messages.google.com/web/*' });
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { do: 'check' }).catch(() => {});
  if (!tabs.length) await chrome.storage.local.set({ status: 'Open the group thread at messages.google.com and leave the tab open.' });
});
