'use strict';
/* Passes: tapping a card lifts it into a pass (icon, name, perk, QR code, "Open <name>" link) over a dimmed, receded page.
   Close: close button, backdrop, Esc, browser back (history state) or a swipe down on touch. Focus moves in and returns.
   The move is one spring-eased Web Animations morph from the card's rectangle; prefers-reduced-motion skips every animation. */
(function passes() {
  const page = document.getElementById('page'), sheet = document.getElementById('sheet'), scrim = sheet.querySelector('.scrim');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SPRING = CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? 'linear(0,0.019,0.068,0.139,0.223,0.313,0.405,0.495,0.58,0.659,0.73,0.793,0.847,0.893,0.931,0.961,0.986,1.004,1.018,1.028,1.034,1.037,1.038,1.038,1.036,1.033,1.03,1.027,1.023,1.02,1.017,1.013,1.011,1.008,1.006,1.004,1)'
    : 'cubic-bezier(.2,.9,.25,1.04)';
  let cur = null, swipe = null, swiped = false;

  const centre = r => [r.left + r.width / 2, r.top + r.height / 2];
  const radius = el => getComputedStyle(el).borderTopLeftRadius;
  const inner = pass => pass.firstElementChild;
  const focusable = pass => [...pass.querySelectorAll('button, a[href]')];

  function open(card) {
    if (cur) return;
    const pass = document.getElementById(card.dataset.pass), from = card.getBoundingClientRect();
    cur = { card, pass, from, drag: 0, stale: false };
    history.pushState({ mrPass: pass.id }, '');
    sheet.hidden = false; pass.hidden = false;
    page.inert = true; document.body.classList.add('has-pass'); card.classList.add('lifted');
    const to = pass.getBoundingClientRect();
    pass.querySelector('.x').focus({ preventScroll: true });
    if (still.matches) return;
    const [fx, fy] = centre(from), [tx, ty] = centre(to);
    pass.animate([
      { transform: `translate(${fx - tx}px,${fy - ty}px)`, width: from.width + 'px', height: from.height + 'px', borderRadius: radius(card) },
      { transform: 'translate(0,0)', width: to.width + 'px', height: to.height + 'px', borderRadius: radius(pass) }
    ], { duration: 640, easing: SPRING });
    inner(pass).animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' });
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
  }

  // Every way of closing goes through history: back() fires popstate, which runs finish().
  function close() {
    if (!cur || cur.closing) return;
    if (history.state && history.state.mrPass) history.back(); else finish();
  }

  function finish() {
    if (!cur || cur.closing) return;
    const { card, pass, from, drag, stale } = cur; cur.closing = true;
    page.inert = false; document.body.classList.remove('has-pass');
    const done = () => {
      pass.getAnimations().forEach(a => a.cancel()); inner(pass).getAnimations().forEach(a => a.cancel()); scrim.getAnimations().forEach(a => a.cancel());
      pass.style.transform = ''; scrim.style.opacity = '';
      sheet.hidden = true; pass.hidden = true; card.classList.remove('lifted'); cur = null;
      card.focus({ preventScroll: true });
    };
    if (still.matches) return done();
    pass.style.transform = '';
    const to = pass.getBoundingClientRect(), fade = { duration: 260, easing: 'ease-in', fill: 'forwards' };
    const alpha = parseFloat(getComputedStyle(scrim).opacity);
    scrim.animate([{ opacity: alpha }, { opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' }); scrim.style.opacity = '';
    if (stale) { pass.animate([{ opacity: 1 }, { opacity: 0 }], fade).onfinish = done; return; }   // the layout moved (rotation): just fade
    const [fx, fy] = centre(from), [tx, ty] = centre(to);
    inner(pass).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
    pass.animate([
      { transform: `translate(0,${drag}px)`, width: to.width + 'px', height: to.height + 'px', borderRadius: radius(pass) },
      { transform: `translate(${fx - tx}px,${fy - ty}px)`, width: from.width + 'px', height: from.height + 'px', borderRadius: radius(card) }
    ], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = done;
  }

  document.querySelectorAll('.card[data-pass]').forEach(c => c.addEventListener('click', () => open(c)));
  sheet.querySelectorAll('.x').forEach(b => b.addEventListener('click', close));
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
    if (!cur || e.pointerType === 'mouse' || !e.isPrimary || !cur.pass.contains(e.target)) return;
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
