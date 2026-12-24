// Decides which messages are snowman posts. A message is {id, sender, body, sent (ms), photo (true or false)}.
const mentionsSnowman = s => /snow[ -]?m[ae]n|⛄|☃/i.test(s || '');

// A snowman post is a photo that says "snowman". People often send the photo first and the words after (or the reverse),
// so a photo with no words of its own also counts when the same person says "snowman" within three minutes.
function pickSnowmanTexts(all) {
  const words = new Map();
  for (const m of all) if (m.photo && mentionsSnowman(m.body)) words.set(m.id, m.body);
  for (const t of all) {
    if (t.photo || !mentionsSnowman(t.body)) continue;
    const near = all.filter(m => m.photo && !m.body && m.sender === t.sender && Math.abs(m.sent - t.sent) <= 180000)
      .sort((a, b) => Math.abs(a.sent - t.sent) - Math.abs(b.sent - t.sent))[0];
    if (near && !words.has(near.id)) words.set(near.id, t.body);
  }
  return all.filter(m => words.has(m.id)).map(m => ({ ...m, body: words.get(m.id) }));
}
if (typeof module !== 'undefined') module.exports = { pickSnowmanTexts, mentionsSnowman };
