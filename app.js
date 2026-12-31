const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const { dm, profile } = document.currentScript.dataset;
const pieces = JSON.parse($('#data').textContent);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const rail = $('#rail');

/* The garments swing on their hangers: a damped pendulum, pushed by the scroll. */
const swings = new Map();
let running = 0, last = 0;
function push(img, force) {
  if (still.matches) return;
  if (!swings.has(img)) swings.set(img, { angle: 0, speed: 0, stiff: 42 + Math.random() * 16 });
  swings.get(img).speed += force;
  if (!running) { last = performance.now(); running = requestAnimationFrame(tick); }
}
function tick(now) {
  const dt = Math.min((now - last) / 1000, .032);
  last = now;
  let moving = false;
  for (const [img, s] of swings) {
    s.speed += (-s.stiff * s.angle - 2.6 * s.speed) * dt;
    s.angle = Math.max(-7, Math.min(7, s.angle + s.speed * dt));
    if (Math.abs(s.angle) < .03 && Math.abs(s.speed) < .1) { img.style.transform = ''; swings.delete(img); continue; }
    img.style.transform = `rotate(${s.angle.toFixed(3)}deg)`;
    moving = true;
  }
  running = moving ? requestAnimationFrame(tick) : 0;
}
const inView = new Set();
const watch = new IntersectionObserver(list => list.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)), { root: rail });
$$('.garment', rail).forEach((img, i) => {
  watch.observe(img);
  if (i < 5) setTimeout(() => push(img, i % 2 ? -26 : 26), 120 + i * 90);
});
let railX = rail.scrollLeft;
rail.addEventListener('scroll', () => {
  const moved = rail.scrollLeft - railX;
  railX = rail.scrollLeft;
  const force = Math.max(-9, Math.min(9, moved * .16));
  inView.forEach(img => push(img, force));
}, { passive: true });
$$('.garment').forEach(img => img.closest('a').addEventListener('pointerenter', e => {
  if (e.pointerType === 'mouse' && !rail.classList.contains('drag')) push(img, e.offsetX < img.width / 2 ? -14 : 14);
}));

/* Drag with a mouse, or use the arrows. */
let grab = null;
rail.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) grab = { x: e.clientX, from: rail.scrollLeft, moved: false }; });
addEventListener('pointermove', e => {
  if (!grab) return;
  const dx = e.clientX - grab.x;
  if (Math.abs(dx) > 6) { grab.moved = true; rail.classList.add('drag'); }
  if (grab.moved) rail.scrollLeft = grab.from - dx;
});
addEventListener('pointerup', () => { grab = null; setTimeout(() => rail.classList.remove('drag')); });
rail.addEventListener('dragstart', e => e.preventDefault());
$$('[data-move]').forEach(b => b.addEventListener('click', () => {
  const step = ($('.piece:not([hidden])', rail) || rail).offsetWidth * 2;
  rail.scrollBy({ left: -step * b.dataset.move, behavior: still.matches ? 'auto' : 'smooth' });
}));

/* Pick a size and only what fits stays on the wall. */
const label = $('#size-label');
function count(n, size) {
  if (n === 0) return `ما في إشي متوفر بمقاس ${size} هلأ`;
  if (n === 1) return `قطعة وحدة متوفرة بمقاس ${size}`;
  if (n === 2) return `قطعتين متوفرات بمقاس ${size}`;
  return `${n} ${n < 11 ? 'قطع' : 'قطعة'} متوفرة بمقاس ${size}`;
}
$$('[data-size]').forEach(b => b.addEventListener('click', () => {
  const size = b.dataset.size;
  $$('[data-size]').forEach(o => o.setAttribute('aria-pressed', o === b));
  const all = $$('.piece', rail);
  all.forEach(p => { p.hidden = Boolean(size) && !p.dataset.sizes.split(' ').includes(size); });
  const left = all.filter(p => !p.hidden);
  label.textContent = size ? count(left.filter(p => !p.classList.contains('is-sold')).length, size) : 'شو مقاسك؟';
  rail.scrollTo({ left: 0, behavior: 'instant' });
  left.slice(0, 5).forEach((p, i) => push($('.garment', p), i % 2 ? -22 : 22));
}));

/* Ordering happens in Instagram messages; the message is copied, ready to paste. */
const toast = $('#toast');
let toastTimer;
document.addEventListener('click', e => {
  const link = e.target.closest('[data-message]');
  if (!link || !navigator.clipboard) return;
  navigator.clipboard.writeText(link.dataset.message).then(() => {
    toast.textContent = 'نسخنالك الرسالة، الصقها بالمحادثة.';
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 4500);
  }, () => {});
});

/* Each piece has its own link, so it can be sent to someone. */
const sheet = $('#sheet'), shots = $('#shots'), title = document.title;
let opened = false;
function show() {
  const slug = decodeURIComponent(location.hash.slice(1));
  const p = Object.hasOwn(pieces, slug) ? pieces[slug] : null;
  if (!p) { if (sheet.open) sheet.close(); return; }
  shots.replaceChildren(...p.photos.map(([n, w, h], i) => {
    const img = new Image(w, h);
    img.src = `img/${slug}-${n}.webp`;
    img.alt = i ? `${p.alt}، صورة ${i + 1}` : p.alt;
    return img;
  }));
  $('#sheet-name').textContent = p.name;
  $('#sheet-size').textContent = p.size;
  $('#sheet-condition').textContent = p.condition;
  const price = $('#sheet-price'), order = $('#sheet-order');
  price.classList.toggle('is-gone', !p.price);
  price.innerHTML = p.price ? `<bdi dir="ltr">${Number(p.price)} JD</bdi>` : 'انباعت';
  order.textContent = p.price ? 'خَلِيها إلَك' : 'تابعنا للقطع الجاية';
  order.href = p.price ? dm : profile;
  if (p.price) order.dataset.message = `مرحبا، بدي قطعة ${p.name} بسعر ${p.price} JD. لسا موجودة؟`;
  else delete order.dataset.message;
  $('#sheet-note').textContent = p.price && navigator.clipboard ? 'بننسخلك رسالة جاهزة، بس الصقها بمحادثة إنستغرام.' : '';
  document.title = `${p.name} | Kazen`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0; shots.scrollLeft = 0;
  document.body.classList.add('held');
}
sheet.addEventListener('close', () => {
  document.body.classList.remove('held');
  document.title = title;
  if (Object.hasOwn(pieces, decodeURIComponent(location.hash.slice(1)))) {
    if (opened) history.back(); else history.replaceState(null, '', location.pathname + location.search);
  }
  opened = false;
});
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && Object.hasOwn(pieces, a.hash.slice(1))) opened = true;
});
$('#close').addEventListener('click', () => sheet.close());
addEventListener('hashchange', show);
show();

/* Section entrances. */
const enter = new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); enter.unobserve(e.target); }
}), { threshold: 0 });
$$('.head, .facts > *, .last, footer div, .motto').forEach(el => { el.classList.add('rise'); enter.observe(el); });
$$('.facts').forEach(f => [...f.children].forEach((el, i) => el.style.setProperty('--d', `${i * .08}s`)));
$$('.hem').forEach(el => enter.observe(el));
$$('.gone li').forEach((li, i) => {
  li.style.setProperty('--d', `${(i % 9) * .06}s`);
  enter.observe(li);
});
