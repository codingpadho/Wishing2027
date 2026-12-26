require('dotenv').config();
const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { randomUUID } = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e4 });
const FILE = process.env.DATA_FILE || path.join(__dirname, 'wishes.json');
const CATS = ['2027 Wish', 'Inside Joke', 'Resolution', 'Roast'];
const EMOJIS = ['❤️', '😂', '🔥', '🎉'];

let notes = [];
try {
  notes = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (!Array.isArray(notes)) throw new Error('not a list');
} catch (e) {
  notes = [];
  if (e.code !== 'ENOENT') {
    console.error('Could not read data, keeping a backup:', e.message);
    fs.copyFileSync(FILE, FILE + '.bak-' + Date.now());
  }
}
function save() {
  try {
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(notes, null, 2));
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.error('Save failed:', e.message); }
}

app.use(express.static(path.join(__dirname, 'public')));

const clean = (v, max) =>
  typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null;
const online = () => io.emit('online', io.engine.clientsCount);

io.on('connection', socket => {
  const pin = process.env.ADMIN_PIN;
  const admin = Boolean(pin) && socket.handshake.auth?.pin === pin;
  let lastPost = 0, lastReact = 0;
  socket.emit('init', { notes, admin, now: Date.now() });
  online();

  socket.on('post', (data, ack) => {
    if (typeof ack !== 'function') return;
    const wait = Math.ceil((lastPost + 10000 - Date.now()) / 1000);
    if (wait > 0) return ack({ error: `Slow down! Try again in ${wait}s.` });
    const name = clean(data?.name, 25);
    const message = clean(data?.message, 200);
    const theme = Number(data?.theme);
    if (!name || !message || !CATS.includes(data.category) || ![0, 1, 2, 3, 4].includes(theme))
      return ack({ error: 'Add your name and a message (max 200 characters).' });
    lastPost = Date.now();
    const note = { id: randomUUID(), name, message, category: data.category, theme,
      reactions: Object.fromEntries(EMOJIS.map(e => [e, 0])), created: lastPost };
    notes.push(note);
    if (notes.length > 500) notes.shift();
    save();
    io.emit('note', note);
    ack({ ok: true });
  });

  socket.on('react', data => {
    if (Date.now() - lastReact < 250) return;
    const note = notes.find(n => n.id === data?.id);
    if (!note || !EMOJIS.includes(data.emoji)) return;
    lastReact = Date.now();
    note.reactions[data.emoji]++;
    save();
    io.emit('reactions', { id: note.id, reactions: note.reactions });
  });

  socket.on('delete', id => {
    if (!admin) return;
    notes = notes.filter(n => n.id !== id);
    save();
    io.emit('deleted', id);
  });

  socket.on('disconnect', online);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Wish Wall on http://localhost:${PORT}`));
