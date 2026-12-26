const $ = s => document.querySelector(s);
const CATS = ['2027 Wish', 'Inside Joke', 'Resolution', 'Roast'];
const EMOJIS = ['❤️', '😂', '🔥', '🎉'];
const socket = io({ auth: { pin: new URLSearchParams(location.search).get('admin') } });
const board = $('#board'), form = $('#form'), modal = $('#modal');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let filter = 'All', isAdmin = false, offset = 0;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/* Filters and form options */
['All', ...CATS].forEach(c => {
  const b = el('button', 'pill' + (c === 'All' ? ' active' : ''), c);
  b.onclick = () => {
    filter = c;
    document.querySelectorAll('#filters button').forEach(x => x.classList.toggle('active', x === b));
    applyFilter();
  };
  $('#filters').append(b);
});
CATS.forEach(c => form.category.add(new Option(c)));
['Pink', 'Cyan', 'Lime', 'Gold', 'Violet'].forEach((label, i) => {
  const r = el('input');
  Object.assign(r, { type: 'radio', name: 'theme', value: i, checked: i === 0 });
  r.dataset.theme = i;
  r.setAttribute('aria-label', label);
  $('#themes').append(r);
});

/* Notes */
function applyFilter() {
  let shown = 0;
  for (const card of board.children) {
    card.hidden = filter !== 'All' && card.dataset.category !== filter;
    if (!card.hidden) shown++;
  }
  $('#empty').hidden = shown > 0;
}
function addNote(n) {
  const card = el('article', 'note');
  Object.assign(card.dataset, { id: n.id, theme: n.theme, category: n.category });
  const del = el('button', 'del', '🗑️');
  del.setAttribute('aria-label', 'Delete note');
  del.hidden = !isAdmin;
  del.onclick = () => confirm('Delete this note?') && socket.emit('delete', n.id);
  const row = el('div', 'row');
  EMOJIS.forEach(emoji => {
    const b = el('button', 'pill', `${emoji} ${n.reactions[emoji] || 0}`);
    b.dataset.emoji = emoji;
    b.onclick = () => socket.emit('react', { id: n.id, emoji });
    row.append(b);
  });
  card.append(del, el('div', 'tag', n.category), el('p', 'msg', n.message), el('div', 'by', '— ' + n.name), row);
  board.prepend(card);
  applyFilter();
}
const findCard = id => [...board.children].find(c => c.dataset.id === id);

socket.on('init', data => {
  isAdmin = data.admin;
  offset = data.now - Date.now();
  board.replaceChildren();
  data.notes.forEach(addNote);
  applyFilter();
});
socket.on('note', n => { addNote(n); burst(innerWidth / 2, innerHeight * .6, 50); });
socket.on('reactions', ({ id, reactions }) => {
  findCard(id)?.querySelectorAll('[data-emoji]').forEach(b => {
    b.textContent = `${b.dataset.emoji} ${reactions[b.dataset.emoji]}`;
  });
});
socket.on('deleted', id => { findCard(id)?.remove(); applyFilter(); });
socket.on('online', n => $('#online').textContent = `${n} ${n === 1 ? 'friend' : 'friends'} online`);
socket.on('disconnect', () => $('#online').textContent = 'Reconnecting…');

/* Modal */
$('#open').onclick = () => { $('#error').textContent = ''; modal.showModal(); };
$('#close').onclick = () => modal.close();
form.message.oninput = () => $('#count').textContent = `${form.message.value.length} / 200`;
form.onsubmit = e => {
  e.preventDefault();
  if (!socket.connected) return $('#error').textContent = 'You are offline. Try again in a moment.';
  $('#submit').disabled = true;
  const data = Object.fromEntries(new FormData(form));
  socket.timeout(8000).emit('post', data, (err, res) => {
    $('#submit').disabled = false;
    if (err || res.error) return $('#error').textContent = err ? 'No reply from the wall. Check before retrying.' : res.error;
    form.message.value = '';
    $('#count').textContent = '0 / 200';
    modal.close();
  });
};

/* Share (the admin PIN is never included) */
const link = location.origin + '/';
const invite = `🎆 Our 2027 Wish Wall is live! Pin a wish, spill an inside joke or roast someone before midnight 👉 ${link}`;
$('#share').href = 'https://wa.me/?text=' + encodeURIComponent(invite);
$('#share').onclick = () => navigator.clipboard?.writeText(invite).catch(() => {});

/* Sky and fireworks */
const sky = $('#sky'), fx = $('#fx'), sc = sky.getContext('2d'), fc = fx.getContext('2d');
let W, H, stars = [], sparks = [];
function resize() {
  W = sky.width = fx.width = innerWidth;
  H = sky.height = fx.height = innerHeight;
  stars = Array.from({ length: Math.min(160, W / 6) }, (_, i) => ({
    x: Math.random() * W, y: Math.random() * H, r: i < 6 ? 45 : Math.random() * 1.4 + .3,
    p: Math.random() * 7, glow: i < 6
  }));
  drawSky(0);
}
function drawSky(t) {
  sc.clearRect(0, 0, W, H);
  for (const s of stars) {
    sc.globalAlpha = s.glow ? .05 + .03 * Math.sin(t / 1500 + s.p) : .5 + .45 * Math.sin(t / 700 + s.p);
    sc.fillStyle = s.glow ? '#8c7bff' : '#fff';
    sc.beginPath();
    sc.arc(s.x, s.glow ? s.y + 20 * Math.sin(t / 4000 + s.p) : s.y, s.r, 0, 7);
    sc.fill();
  }
}
function burst(x, y, count = 80) {
  if (calm) return;
  const hue = Math.random() * 360;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 7, v = Math.random() * 6 + 1;
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 80, color: `hsl(${hue + Math.random() * 70},100%,65%)` });
  }
}
function frame(t) {
  if (!calm) drawSky(t);
  fc.clearRect(0, 0, W, H);
  sparks = sparks.filter(p => --p.life > 0);
  for (const p of sparks) {
    p.x += p.vx; p.y += p.vy; p.vy += .08; p.vx *= .98;
    fc.globalAlpha = p.life / 80;
    fc.fillStyle = p.color;
    fc.fillRect(p.x, p.y, 4, 4);
  }
  requestAnimationFrame(frame);
}
let show;
function celebrate() {
  clearInterval(show);
  let left = 30;
  const fire = () => {
    burst(Math.random() * W, Math.random() * H * .6 + 40);
    if (--left <= 0) clearInterval(show);
  };
  fire();
  show = setInterval(fire, 350);
}
$('#preview').onclick = celebrate;
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

/* Countdown to midnight IST */
const TARGET = Date.parse('2027-01-01T00:00:00+05:30');
let done = false;
function tick() {
  const left = Math.max(0, Math.ceil((TARGET - Date.now() - offset) / 1000));
  const parts = { d: left / 86400, h: left / 3600 % 24, m: left / 60 % 60, s: left % 60 };
  for (const [id, v] of Object.entries(parts)) $('#' + id).textContent = String(Math.floor(v)).padStart(2, '0');
  if (!left && !done) {
    done = true;
    $('#title').textContent = 'Happy New Year 2027!';
    celebrate();
  }
}
tick();
setInterval(tick, 250);
