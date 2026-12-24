const $ = id => document.getElementById(id), S = chrome.storage.local;
async function show() {
  const { status, thread, paused } = await S.get(['status', 'thread', 'paused']);
  $('status').textContent = status || 'Not connected yet.';
  $('thread').textContent = thread ? `Reading only: ${thread.name}` : 'No thread picked yet. Open the group thread first.';
  $('pause').textContent = paused ? 'Resume' : 'Pause';
}
const here = async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
const recheck = async () => { for (const t of await chrome.tabs.query({ url: 'https://messages.google.com/web/*' })) await chrome.tabs.sendMessage(t.id, { do: 'check' }).catch(() => {}); };
$('use').onclick = async () => {
  const t = await chrome.tabs.sendMessage((await here()).id, { do: 'which' }).catch(() => null);
  if (!t || !t.id) { $('status').textContent = 'Open the group thread at messages.google.com, then press this again. If it is open, reload that page first.'; return; }
  await S.set({ thread: t, done: [] }); await recheck();
};
$('pause').onclick = async () => { const { paused } = await S.get('paused'); await S.set({ paused: !paused }); await recheck(); };
$('f').onsubmit = async e => {
  e.preventDefault(); $('status').textContent = 'Connecting…';
  const r = await chrome.runtime.sendMessage({ do: 'connect', code: $('code').value });
  if (r.error) { $('status').textContent = r.error; return; }
  $('code').value = ''; await S.set({ status: 'Connected.' }); await recheck();
};
chrome.storage.onChanged.addListener(show); show();
