// Runs in the Google Messages tab. It reads messages only while the chosen thread is the one open.
const ask = m => chrome.runtime.sendMessage(m).then(r => { if (!r || r.error) throw new Error(r ? r.error : 'No answer'); return r.ok; });
const say = status => chrome.storage.local.set({ status });
let busy = false;

// Shrinks a photo. Drawing it again leaves out hidden details such as where it was taken.
async function cleanJpeg(src) {
  const img = await createImageBitmap(await (await fetch(src)).blob()), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .82).split(',')[1];
}

async function check() {
  if (busy) return;
  busy = true;
  try {
    const { thread, done = [], paused } = await chrome.storage.local.get(['thread', 'done', 'paused']);
    if (paused) return await say('Paused');
    const game = await ask({ do: 'hello' });
    if (!thread) return await say('Connected. Open the group thread, then press "Use this thread".');
    if (openThread() !== thread.id) return await say(`Open "${thread.name}" in Google Messages and leave it open.`);
    if (!game.starts_at) return await say('Connected. Set up the game in the app first.');
    const seen = new Set(done), all = readMessages(), problems = [];
    let sent = 0, waiting = 0;
    for (const m of pickSnowmanTexts(all)) {
      if (seen.has(m.id) || m.sent < game.starts_at * 1000 || m.sent >= game.ends_at * 1000) continue;
      let jpeg;
      try { jpeg = await cleanJpeg(photoSource(m.id)); } catch (e) { problems.push(m.id); continue; } // often still loading
      const r = await ask({ do: 'post', thread: thread.id, id: m.id, sender: m.sender, body: m.body, sent: m.sent, jpeg });
      if (r === 'posted') sent++; if (r === 'waiting') waiting++;
      seen.add(m.id); await chrome.storage.local.set({ done: [...seen] });
    }
    await say(`Checked at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` + (sent ? `, posted ${sent}` : '')
      + (waiting ? `, ${waiting} waiting for you in the app` : '') + (problems.length ? `, ${problems.length} photo${problems.length > 1 ? 's' : ''} not loaded yet` : '')
      + (all.length ? '' : ". Couldn't read any messages here. Google may have changed the page."));
  } catch (e) { await say(e.message).catch(() => {}); } finally { busy = false; }
}
chrome.runtime.onMessage.addListener((m, from, answer) => {
  if (m.do === 'check') check().then(() => answer(true));
  if (m.do === 'which') answer({ id: openThread(), name: threadName() });
  return m.do === 'check';
});
check();
