'use strict';
/* Passes: a tap morphs a card into a pass (icon, name, perk, QR code, "Redeem Offer" link) over a dimmed, receded page that stays on screen.
   One Web Animations timeline moves the card's own box, fill, icon, name and perk to the pass; the card's QR mark and the perk's card wording cross-fade
   into the pass's; the QR code, button and close button fade in at the end (and out first on the way back). The box starts and ends as exactly the part
   of the card that shows in the stack, so landing never covers the cards in front. Close: close button, backdrop, Esc, browser back (history state) or
   a swipe down on touch. Focus moves in and returns. prefers-reduced-motion skips every animation.
   The QR code is a button: a tap or click copies the referral link (the Redeem Offer href) and shows "Copied" over the code for a moment. */
(function passes() {
  const page = document.getElementById('page'), sheet = document.getElementById('sheet'), scrim = sheet.querySelector('.scrim');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SPRING = CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? 'linear(0,0.019,0.068,0.139,0.223,0.313,0.405,0.495,0.58,0.659,0.73,0.793,0.847,0.893,0.931,0.961,0.986,1.004,1.018,1.028,1.034,1.037,1.038,1.038,1.036,1.033,1.03,1.027,1.023,1.02,1.017,1.013,1.011,1.008,1.006,1.004,1)'
    : 'cubic-bezier(.2,.9,.25,1.04)';
  const EASE = 'cubic-bezier(.4,0,.2,1)', OPEN = 620, CLOSE = 480;
  const SHADOW = a => `0 36px 90px -24px rgba(0,0,0,${a})`, ID = 'translate(0px,0px) scale(1)';
  let cur = null, swipe = null, swiped = false;

  const focusable = pass => [...pass.querySelectorAll('button, a[href]')];
  const rad = el => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const size = el => parseFloat(getComputedStyle(el).fontSize);
  const textW = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };   // the text's own width (not its block's)
  const relTo = r => el => { const e = el.getBoundingClientRect(); return { x: e.left - r.left, y: e.top - r.top, w: e.width, h: e.height }; };

  // Where things are while the card is in the stack: its visible strip is the box the pass grows from (down to the next card's top edge).
  function cardState(card) {
    const r = card.getBoundingClientRect(), next = card.nextElementSibling, rel = relTo(r), k = r.width / card.offsetWidth, perk = card.querySelector('.perk');
    const strip = next ? Math.min(r.height, next.getBoundingClientRect().top - r.top) : r.height;
    return { box: { left: r.left, top: r.top, width: r.width, height: strip }, paint: { w: r.width, h: r.height }, rad: rad(card) * k, last: !next,
      tile: rel(card.querySelector('.tile')), name: rel(card.querySelector('.name')), perk: rel(perk), go: rel(card.querySelector('.go')),
      pfs: size(perk) * k, tw: textW(perk), perkHTML: perk.innerHTML, go$: card.querySelector('.go') };
  }
  function passState(pass) {
    const r = pass.getBoundingClientRect(), rel = relTo(r), q = s => pass.querySelector(s);
    return { box: { left: r.left, top: r.top, width: r.width, height: r.height }, rad: rad(pass), tile: rel(q('.pass-top .tile')), name: rel(q('.pname')),
      perk: rel(q('.pperk')), pfs: size(q('.pperk')), tw: textW(q('.pperk')), x: rel(q('.x')) };
  }

  // One shared timeline: dir 'open' runs card -> pass, 'close' runs pass -> card; every animation has the same duration, so they stay in step.
  function run(dir, c, p, drag, alpha) {
    const open = dir === 'open', dur = open ? OPEN : CLOSE, geo = open ? SPRING : EASE, { card, pass } = cur;
    const q = s => pass.querySelector(s), inner = q('.pass-in'), paint = q('.paint');
    const pair = (a, b) => open ? [a, b] : [b, a];
    const anim = (el, frames, easing) => { const a = el.animate(frames, { duration: dur, easing, fill: 'both' }); cur.anims.push(a); return a; };
    const fade = (el, o, c2, c3) => anim(el, open ? o : c2 || c3, 'linear');   // time-based fades (opacity windows are fractions of the timeline)
    const flip = (a, b, k) => `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${k})`;
    inner.style.width = p.box.width + 'px';

    // the box (clips) and its paint (fill, sheen, ring: always the size of the card or the pass, so the colours never rescale)
    const cx = c.box.left + c.box.width / 2 - (p.box.left + p.box.width / 2), cy = c.box.top + c.box.height / 2 - (p.box.top + p.box.height / 2);
    const rb = c.last ? c.rad : 0;
    const main = anim(pass, pair(
      { transform: `translate(${cx}px,${cy}px)`, width: c.box.width + 'px', height: c.box.height + 'px', borderRadius: `${c.rad}px ${c.rad}px ${rb}px ${rb}px`, boxShadow: SHADOW(0) },
      { transform: `translate(0px,${drag}px)`, width: p.box.width + 'px', height: p.box.height + 'px', borderRadius: `${p.rad}px ${p.rad}px ${p.rad}px ${p.rad}px`, boxShadow: SHADOW(.75) }), geo);
    anim(paint, pair({ width: c.paint.w + 'px', height: c.paint.h + 'px', borderRadius: c.rad + 'px' }, { width: p.box.width + 'px', height: p.box.height + 'px', borderRadius: p.rad + 'px' }), geo);

    // icon, name and perk move and scale continuously from the card's to the pass's place
    anim(q('.pass-top .tile'), pair({ transform: flip(c.tile, p.tile, c.tile.w / p.tile.w) }, { transform: ID }), geo);
    anim(q('.pname'), pair({ transform: flip(c.name, p.name, c.name.w / p.name.w) }, { transform: ID }), geo);
    const perk = q('.pperk');     // Normally the perk is one line in both places and simply moves and scales. If it wraps differently in the pass (a narrow landscape pass), a copy
    // in the card's own wrapping travels alongside and cross-fades.
    const lines = (r, fs) => Math.round(r.h / (fs * 1.08)), rewrap = lines(c.perk, c.pfs) !== lines(p.perk, p.pfs);
    anim(perk, pair({ transform: flip(c.perk, p.perk, rewrap ? c.pfs / p.pfs : c.tw / p.tw) }, { transform: ID }), geo);   // one line: scale so the text's ends meet exactly
    const ghosts = document.createElement('div'); ghosts.className = 'ghosts'; ghosts.setAttribute('aria-hidden', 'true');
    const gp = document.createElement('p'); gp.className = 'gperk'; gp.innerHTML = c.perkHTML;
    Object.assign(gp.style, { left: c.perk.x + 'px', top: c.perk.y + 'px', width: c.perk.w + 'px', fontSize: c.pfs + 'px' });
    const gg = c.go$.cloneNode(true); Object.assign(gg.style, { left: c.go.x + 'px', top: c.go.y + 'px', width: c.go.w + 'px', height: c.go.h + 'px' });
    ghosts.append(gg); if (rewrap) ghosts.append(gp); pass.append(ghosts); cur.ghosts = ghosts;
    if (rewrap) anim(gp, pair({ transform: ID }, { transform: `translate(${p.perk.x - c.perk.x}px,${p.perk.y - c.perk.y}px) scale(${p.pfs / c.pfs})` }), geo);
    anim(gg, pair({ transform: ID }, { transform: `translate(${p.x.x - c.go.x}px,${p.x.y - c.go.y}px)` }), geo);

    const o = (...v) => v.map(([opacity, offset]) => ({ opacity, offset }));
    if (rewrap) {
      fade(perk, o([0, 0], [1, .4], [1, 1]), o([1, 0], [1, .55], [0, 1]));
      fade(gp, o([1, 0], [0, .4], [0, 1]), o([0, 0], [0, .55], [1, 1]));
    }
    fade(gg, o([.85, 0], [0, .25], [0, 1]), o([0, 0], [0, .7], [.85, 1]));
    for (const s of ['.qr', '.visit', '.x']) fade(q(s), o([0, 0], [0, .55], [1, 1]), o([1, 0], [0, .3], [0, 1]));
    fade(card, o([1, 0], [0, .3], [0, 1]), o([0, 0], [0, .3], [1, .75], [1, 1]));

    // the dimmed, blurred backdrop and the receded page stay on screen the whole time
    // Chrome still paints backdrop-filter at opacity 0 (and turns an animated "none" into blur(0px)), which dims a light page.
    // visibility:hidden at the transparent end stops that paint; it becomes visible as soon as the scrim starts to fade in.
    anim(scrim, pair(
      { opacity: 0, visibility: 'hidden', backdropFilter: 'none', webkitBackdropFilter: 'none' },
      { opacity: 1, visibility: 'visible', backdropFilter: 'blur(12px)', webkitBackdropFilter: 'blur(12px)' }
    ).map(f => open ? f : (f.opacity === 1 ? { ...f, opacity: alpha } : f)), open ? 'ease-out' : 'ease-in-out');
    anim(page, pair({ transform: 'scale(1)' }, { transform: 'scale(.94)' }), open ? 'cubic-bezier(.2,.8,.2,1)' : EASE);
    main.onfinish = open ? settle : done;
  }

  function settle() {   // the open motion is over: drop the animations, the CSS now holds the final state
    if (!cur || !cur.opening) return;
    cur.opening = false; cur.anims.forEach(a => a.cancel()); cur.anims = [];
    if (cur.ghosts) cur.ghosts.remove(); cur.ghosts = null; cur.pass.querySelector('.pass-in').style.width = '';
  }

  function open(card) {
    if (cur) return;
    const pass = document.getElementById(card.dataset.pass), c = cardState(card);
    cur = { card, pass, anims: [], drag: 0, stale: false, opening: !still.matches };
    history.pushState({ mrPass: pass.id }, '');
    sheet.hidden = false; pass.hidden = false;
    const p = passState(pass);
    page.inert = true; document.body.classList.add('has-pass'); card.classList.add('lifted');
    pass.querySelector('.x').focus({ preventScroll: true });
    if (!still.matches) run('open', c, p, 0, 1);
  }

  // Every way of closing goes through history: back() fires popstate, which runs finish().
  function close() {
    if (!cur || cur.closing) return;
    if (history.state && history.state.mrPass) history.back(); else finish();
  }

  function finish() {
    if (!cur || cur.closing) return;
    settle(); cur.closing = true;
    const { card, pass, drag, stale } = cur;
    const alpha = parseFloat(getComputedStyle(scrim).opacity);
    pass.style.transform = ''; scrim.style.opacity = '';
    page.inert = false; document.body.classList.remove('has-pass'); card.classList.remove('lifted');
    if (still.matches) return done();
    if (stale) {   // the layout moved (rotation or resize): no way to land on the card, just fade
      cur.anims.push(pass.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'both' }));
      cur.anims.push(scrim.animate([{ opacity: alpha, visibility: 'visible', backdropFilter: 'blur(12px)', webkitBackdropFilter: 'blur(12px)' }, { opacity: 0, visibility: 'hidden', backdropFilter: 'none', webkitBackdropFilter: 'none' }], { duration: 260, fill: 'both' }));
      cur.anims.push(card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: 'both' }));
      cur.anims[0].onfinish = done; return;
    }
    run('close', cardState(card), passState(pass), drag, alpha);
  }

  // QR button: copy the pass's referral link (clipboard API, execCommand fallback) and flash "Copied" over the code.
  let flash = 0;
  async function copy(text, host) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* fall through */ }
    const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.setAttribute('aria-hidden', 'true'); t.tabIndex = -1;
    Object.assign(t.style, { position: 'fixed', top: '0', left: '0', width: '1px', height: '1px', opacity: '0' });
    host.append(t); t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* ok stays false */ }
    t.remove(); return ok;
  }
  async function copyLink(btn) {
    if (!cur || cur.closing) return;
    const pass = btn.closest('.pass'), ok = await copy(pass.querySelector('a.visit').getAttribute('href'), pass), msg = ok ? 'Copied' : "Couldn't copy";
    btn.focus({ preventScroll: true });
    btn.querySelector('.copied span').textContent = msg; pass.querySelector('.sr').textContent = ok ? 'Link copied' : msg;
    btn.classList.add('is-copied'); clearTimeout(flash);
    flash = setTimeout(() => { btn.classList.remove('is-copied'); pass.querySelector('.sr').textContent = ''; }, 1600);
  }

  function done() {
    if (!cur) return;
    const { card, pass } = cur;
    clearTimeout(flash); pass.querySelectorAll('.qr.is-copied').forEach(b => b.classList.remove('is-copied')); pass.querySelector('.sr').textContent = '';
    cur.anims.forEach(a => a.cancel()); if (cur.ghosts) cur.ghosts.remove();
    pass.querySelector('.pass-in').style.width = ''; pass.style.transform = ''; scrim.style.opacity = '';
    sheet.hidden = true; pass.hidden = true; card.classList.remove('lifted'); cur = null;
    card.focus({ preventScroll: true });
  }

  document.querySelectorAll('.card[data-pass]').forEach(c => c.addEventListener('click', () => open(c)));
  sheet.querySelectorAll('.x').forEach(b => b.addEventListener('click', close));
  sheet.querySelectorAll('.qr').forEach(b => b.addEventListener('click', () => copyLink(b)));
  scrim.addEventListener('click', close);
  addEventListener('popstate', finish);
  addEventListener('resize', () => { if (cur) cur.stale = true; });
  if (history.state && history.state.mrPass) history.replaceState(null, '');   // a reload must not leave a dead entry behind

  document.addEventListener('keydown', e => {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusable(cur.pass), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !cur.pass.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !cur.pass.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });

  // Swipe down on a touch screen: the pass follows the finger, then either returns to its card or springs back.
  sheet.addEventListener('pointerdown', e => {
    if (!cur || cur.opening || cur.closing || e.pointerType === 'mouse' || !e.isPrimary || !cur.pass.contains(e.target)) return;
    swipe = { id: e.pointerId, y0: e.clientY, t0: e.timeStamp, dy: 0, on: false };
  });
  sheet.addEventListener('pointermove', e => {
    if (!swipe || e.pointerId !== swipe.id || !cur) return;
    const dy = e.clientY - swipe.y0;
    if (!swipe.on) {
      if (dy < -8) { swipe = null; return; }
      if (dy < 8) return;
      swipe.on = true; cur.pass.setPointerCapture(e.pointerId);
    }
    swipe.dy = Math.max(0, dy);
    cur.pass.style.transform = `translateY(${swipe.dy}px)`;
    scrim.style.opacity = String(1 - Math.min(1, swipe.dy / 420) * .7);
  });
  const release = e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const s = swipe; swipe = null;
    if (!s.on || !cur) return;
    swiped = true; setTimeout(() => { swiped = false; }, 0);
    if (e.type === 'pointerup' && (s.dy > 110 || s.dy / Math.max(1, e.timeStamp - s.t0) > .6)) { cur.drag = s.dy; close(); return; }
    const pass = cur.pass; pass.style.transform = ''; scrim.style.opacity = '';
    if (!still.matches) {
      pass.animate([{ transform: `translateY(${s.dy}px)` }, { transform: 'translateY(0)' }], { duration: 450, easing: SPRING });
      scrim.animate([{ opacity: 1 - Math.min(1, s.dy / 420) * .7 }, { opacity: 1 }], { duration: 300 });
    }
  };
  sheet.addEventListener('pointerup', release); sheet.addEventListener('pointercancel', release);
  sheet.addEventListener('click', e => { if (swiped) { e.preventDefault(); e.stopPropagation(); } }, true);   // a drag that ends on the link must not open it
})();
