(() => {
const { SUPABASE_URL, SUPABASE_ANON } = window.CFG;
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- logo mark (from the brand sheet): P shape with a coral pill ----
const MARK = '<svg viewBox="0 0 48 60" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M9 0H27A19 19 0 0 1 27 38H18V51A9 9 0 0 1 0 51V9A9 9 0 0 1 9 0ZM26 9A9 9 0 0 1 35 18V20A9 9 0 0 1 17 20V18A9 9 0 0 1 26 9Z"/><rect x="23" y="12" width="6" height="14" rx="3" fill="#FF6B4A"/></svg>';
$('#logo').innerHTML = MARK;

let prompts = [], owned = new Set(), session = null, cat = 'All', q = '', first = true, lastFocus = null;

// ---- helpers ----
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 3400); }
function openModal(html) { lastFocus = document.activeElement; $('#modal').innerHTML = '<div class="modal-in">' + html + '</div>'; $('#ov').classList.add('show'); const f = $('#modal').querySelector('input,button:not(.x)'); setTimeout(() => f && f.focus(), 60); }
function closeModal() { $('#ov').classList.remove('show'); lastFocus && lastFocus.focus && lastFocus.focus(); }
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov' || e.target.closest('.x')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
const X = '<button class="x" aria-label="Close">✕</button>';

// ---- theme (white or black, user picks; saved on this device) ----
const root = document.documentElement;
function setTheme(t) { root.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} }
$('#theme').addEventListener('click', async e => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  if (reduced || !document.startViewTransition) { root.classList.add('tt'); setTheme(next); setTimeout(() => root.classList.remove('tt'), 450); return; }
  const b = e.currentTarget.getBoundingClientRect();
  const x = e.clientX || b.left + b.width / 2, y = e.clientY || b.top + b.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('vt-theme');
  const vt = document.startViewTransition(() => setTheme(next));
  try {
    await vt.ready;
    root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' });
    await vt.finished;
  } finally { root.classList.remove('vt-theme'); }
});
addEventListener('scroll', () => $('#hd').classList.toggle('scrolled', scrollY > 8), { passive: true });

// ---- pages: store and library, with a soft cross-fade ----
function route() {
  const lib = location.hash === '#library';
  if (lib && !session) { openAuth('Log in to see your library'); location.hash = ''; return; }
  const apply = () => { $('#store').hidden = lib; $('#libv').hidden = !lib; scrollTo(0, 0); renderLib(); };
  (document.startViewTransition && !reduced) ? document.startViewTransition(apply) : apply();
}
addEventListener('hashchange', route);
$('#libBtn').addEventListener('click', () => { location.hash = '#library'; });
$('#home').addEventListener('click', e => { e.preventDefault(); location.hash = ''; scrollTo({ top: 0, behavior: 'smooth' }); });

// ---- cards ----
const hue = c => { let h = 0; for (const ch of c) h = (h * 31 + ch.charCodeAt(0)) % 3; return h; };
function card(p, i, anim) {
  const has = owned.has(p.id);
  return `<article class="card ${anim ? 'enter' : ''}" style="--i:${i}" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.title)}">
    <div class="thumb t${hue(p.cat)}">${MARK.replace('<svg ', '<svg class="mk" ')}<span class="tag">${esc(p.cat)}</span>${esc(p.title)}</div>
    <div class="info"><p>${esc(p.description)}</p><div class="pr">${has ? '<span class="own"><i></i>owned</span>' : '<span>₹' + Number(p.price_inr) + '</span>'}<span style="color:var(--link);font-weight:500;font-size:15px">${has ? 'Open' : 'View'}</span></div></div></article>`;
}
function render() {
  const cats = ['All', ...new Set(prompts.map(p => p.cat))];
  $('#chips').innerHTML = cats.map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  const list = prompts.filter(p => (cat === 'All' || p.cat === cat) && (p.title + ' ' + p.description + ' ' + p.cat).toLowerCase().includes(q.toLowerCase()));
  const anim = first && !reduced; if (prompts.length) first = false;
  $('#grid').innerHTML = list.length ? list.map((p, i) => card(p, i, anim)).join('') : '<div class="empty">Nothing matches that. Try another word.</div>';
  $('#authBtn').textContent = session ? 'Log out' : 'Log in';
  $('#libBtn').hidden = !session;
  renderLib();
}
function renderLib() {
  const mine = prompts.filter(p => owned.has(p.id));
  $('#libGrid').innerHTML = mine.length ? mine.map((p, i) => card(p, i, false)).join('') : '<div class="empty">You have no prompts yet. Pick one from the store and it will show up here.</div>';
}
for (const g of ['#grid', '#libGrid']) {
  $(g).addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openPrompt(c.dataset.id); });
  $(g).addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.card'); if (c) { e.preventDefault(); openPrompt(c.dataset.id); } } });
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { cat = b.dataset.c; render(); } });
$('#q').addEventListener('input', e => { q = e.target.value.slice(0, 60); render(); });
$('#go').addEventListener('click', () => $('#chips').scrollIntoView({ behavior: 'smooth' }));

// ---- prompt popup ----
async function openPrompt(id) {
  const p = prompts.find(x => x.id === id); if (!p) return;
  const head = `${X}<h2>${esc(p.title)}</h2><p>${esc(p.description)}</p>`;
  if (owned.has(id)) {
    openModal(head + '<div class="box" id="body">Loading…</div><button class="btn pri full" id="copy">Copy prompt</button>');
    const { data } = await db.from('prompt_secrets').select('body').eq('prompt_id', id).single();
    $('#body').textContent = data ? data.body : 'Could not load. Please refresh the page.'; // textContent = safe from injected code
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText($('#body').textContent); } catch (e) {} const b = $('#copy'); b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = 'Copy prompt'; }, 2000); };
  } else {
    openModal(head + `<div class="box blur">Act as an expert. Follow these steps carefully and give me a clear result with examples I can use right away. Ask me for anything you need.</div><div class="lock">The full prompt unlocks after payment and is emailed to you.</div><button class="btn pri full" id="buy">Buy for ₹${Number(p.price_inr)}</button>`);
    $('#buy').onclick = () => buy(p);
  }
}

// ---- buying: the browser never decides a payment is real; the server does ----
async function buy(p) {
  if (!session) return openAuth('Log in to buy');
  const btn = $('#buy'), label = 'Buy for ₹' + Number(p.price_inr), reset = () => { btn.disabled = false; btn.textContent = label; };
  btn.disabled = true; btn.textContent = 'Starting payment…';
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token };
  try {
    const r = await fetch('/api/create-order', { method: 'POST', headers: H, body: JSON.stringify({ promptId: p.id }) });
    const o = await r.json();
    if (!r.ok) { toast(o.error || 'Could not start payment'); return reset(); }
    new Razorpay({
      key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'promptory', description: p.title,
      prefill: { email: session.user.email }, theme: { color: '#4F46E5' },
      modal: { ondismiss: reset },
      handler: async resp => {
        btn.textContent = 'Unlocking…';
        let ok = false;
        for (let i = 0; i < 6 && !ok; i++) { // retry a few times in case the bank confirmation is slow
          const v = await fetch('/api/verify', { method: 'POST', headers: H, body: JSON.stringify(resp) }).catch(() => null);
          ok = !!(v && v.ok); if (!ok) await new Promise(s => setTimeout(s, 2500));
        }
        await refreshOwned();
        if (owned.has(p.id)) { openPrompt(p.id); toast('Unlocked. We also emailed it to you.'); }
        else { closeModal(); toast('Payment received. It will unlock in a minute. Check your email.'); }
      }
    }).open();
  } catch (e) { toast('Network problem. Please try again.'); reset(); }
}

// ---- login ----
function openAuth(title = 'Welcome to promptory') {
  openModal(`${X}<h2>${esc(title)}</h2><p>Log in or create an account with your email.</p>
    <input class="field" id="em" type="email" placeholder="Email" autocomplete="email" maxlength="120">
    <input class="field" id="pw" type="password" placeholder="Password (8+ characters)" autocomplete="current-password" maxlength="72">
    <div class="row"><button class="btn pri" id="in">Log in</button><button class="btn sec" id="up">Create account</button></div>`);
  const run = async fn => {
    const email = $('#em').value.trim(), password = $('#pw').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email');
    if (password.length < 8) return toast('Password needs at least 8 characters');
    const { data, error } = await fn({ email, password });
    if (error) return toast(error.message);
    if (!data.session) return toast('Check your email to confirm, then log in.');
    closeModal(); toast('You are in.');
  };
  $('#in').onclick = () => run(x => db.auth.signInWithPassword(x));
  $('#up').onclick = () => run(x => db.auth.signUp(x));
}
$('#authBtn').addEventListener('click', () => session ? db.auth.signOut() : openAuth());

async function refreshOwned() {
  owned = new Set();
  if (session) { const { data } = await db.from('purchases').select('prompt_id'); (data || []).forEach(r => owned.add(r.prompt_id)); }
  render();
}

// ---- hero typing demo with the coral cursor ----
const LINES = ['Write a 90-word cold email that opens with one real observation.', 'Teach me photosynthesis in simple words, then quiz me.', 'Plan 30 days of Instagram posts for my bakery.', 'Turn these messy notes into a clear weekly report.'];
(function typing() {
  const el = $('#typed'); if (!el) return;
  if (reduced) { el.textContent = LINES[0]; return; }
  let l = 0, c = 0, del = false;
  (function tick() {
    const s = LINES[l];
    if (!del) { el.textContent = s.slice(0, ++c); if (c === s.length) { del = true; return setTimeout(tick, 2200); } return setTimeout(tick, 34 + Math.random() * 40); }
    el.textContent = s.slice(0, --c); if (c === 0) { del = false; l = (l + 1) % LINES.length; return setTimeout(tick, 450); }
    setTimeout(tick, 14);
  })();
})();

// ---- coral cursor dot (desktop mouse only, native cursor stays) ----
if (matchMedia('(pointer: fine)').matches && !reduced) {
  const d = document.createElement('div'); d.className = 'dot'; d.style.opacity = 0; document.body.append(d);
  let x = 0, y = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; d.style.opacity = 1; });
  document.addEventListener('mouseleave', () => { d.style.opacity = 0; });
  document.addEventListener('pointerover', e => d.classList.toggle('big', !!e.target.closest('a,button,.card,input,label')));
  (function loop() { x += (tx - x) * .2; y += (ty - y) * .2; d.style.transform = `translate(${x}px,${y}px)`; requestAnimationFrame(loop); })();
}

// ---- start ----
(async function init() {
  $('#grid').innerHTML = '<div class="skel"></div>'.repeat(6);
  const { data, error } = await db.from('prompts').select('*').order('price_inr');
  if (error) $('#grid').innerHTML = '<div class="empty">Could not load prompts. Check the two values in public/config.js.</div>'; else prompts = data;
  const { data: s } = await db.auth.getSession(); session = s.session;
  db.auth.onAuthStateChange((_e, s2) => { session = s2; refreshOwned(); });
  if (!error) await refreshOwned();
  if (location.hash === '#library') route();
})();
})();
