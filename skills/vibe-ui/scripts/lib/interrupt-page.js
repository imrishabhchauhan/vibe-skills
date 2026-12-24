// Runs inside the checked page, in an isolated world. Follows everything that moves, frame by frame.
globalThis.__vibe = (() => {
  const PROPS = { opacity: 0.3, x: 6, y: 6, w: 6, h: 6 }; // the smallest way that counts as motion
  const MOST = 60;
  const keys = new WeakMap();
  let watched = new Map(); // key -> { el, frames: [{ t, opacity, x, y, w, h }] }
  let open = {};
  let shut = {};
  let trigger = null;
  let pressed = 0;
  let running = false;
  let unseen = false; // a pseudo-element moves: it has no box that a script can read

  const name = (el) => {
    const role = el.getAttribute('role');
    const names = [...el.classList].filter((c) => /^[a-z][\w-]*$/i.test(c) && c.length < 28).slice(0, 2);
    return el.localName + (role ? `[role=${role}]` : '') + names.map((c) => `.${c}`).join('');
  };
  function keyOf(el) {
    if (!keys.has(el)) keys.set(el, name(el));
    return keys.get(el);
  }
  function read(el) {
    if (!el.isConnected || !el.checkVisibility({ visibilityProperty: true })) return null;
    const r = el.getBoundingClientRect();
    return { opacity: Number(getComputedStyle(el).opacity), x: r.x, y: r.y, w: r.width, h: r.height };
  }
  function watch(el) {
    if (!(el instanceof Element) || el === document.documentElement || el === document.body) return;
    const key = keyOf(el);
    const known = watched.get(key);
    if (known?.el === el || (known && known.el.isConnected) || (!known && watched.size >= MOST)) return;
    watched.set(key, { el, frames: known?.frames ?? [] });
  }
  const styled = new MutationObserver((list) => list.forEach((m) => watch(m.target)));

  // The time that requestAnimationFrame hands over can lag seconds behind the clock of the events. Use one clock.
  function frame() {
    if (!running) return;
    const t = performance.now();
    for (const a of document.getAnimations()) {
      if (a.effect?.pseudoElement) unseen = true;
      else if (a.effect?.target) watch(a.effect.target);
    }
    for (const item of watched.values()) {
      const now = read(item.el);
      item.frames.push(now ? { t, ...now } : { t, gone: true });
    }
    requestAnimationFrame(frame);
  }
  const still = (item, ms, t) => {
    const recent = item.frames.filter((f) => f.t > t - ms);
    const [a] = recent;
    return recent.every((f) => (f.gone ? a.gone : !a.gone && Object.keys(PROPS).every((p) => Math.abs(f[p] - a[p]) < 0.02)));
  };
  // Resolves when nothing has moved for a while.
  const settled = (quiet = 200, cap = 4000) =>
    new Promise((done) => {
      const start = performance.now();
      const look = () => {
        const t = performance.now();
        const moving = document
          .getAnimations()
          .some((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity);
        const calm = !moving && [...watched.values()].every((i) => still(i, quiet, t));
        if ((calm && performance.now() - start > quiet) || performance.now() - start > cap) return done(calm);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });

  // How far an element is on its way from shut (0) to open (1), for each property that really travels.
  function progress(key, f) {
    const [a, b] = [shut[key], open[key]];
    if (!a || !b) return {};
    const out = {};
    for (const [p, least] of Object.entries(PROPS)) if (Math.abs(b[p] - a[p]) >= least && !f.gone) out[p] = (f[p] - a[p]) / (b[p] - a[p]);
    return out;
  }
  const last = (item) => item.frames.findLast((f) => !f.gone);
  const remember = () => Object.fromEntries([...watched].flatMap(([k, i]) => (last(i) ? [[k, last(i)]] : [])));

  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => (pressed = performance.now()), true);

  // Things that open and close. Never plain buttons, because they may send or delete.
  const found = () =>
    [...document.querySelectorAll('[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded], summary')].filter(
      (el) => !el.disabled && read(el)?.w && !el.closest('[inert]') && !/^(input|select|textarea)$/.test(el.localName),
    );

  return {
    triggers: () =>
      found().map((el, index) => ({
        index,
        name: name(el),
        label: (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ').trim().slice(0, 40),
      })),
    choose(selector, index) {
      const list = selector ? [...document.querySelectorAll(selector)] : found();
      trigger = list[index];
      trigger?.scrollIntoView({ block: 'center', behavior: 'instant' });
      return trigger ? name(trigger) : null;
    },
    // The middle of the trigger, and what covers it there.
    spot() {
      const r = trigger.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      const top = document.elementFromPoint(x, y);
      return { x, y, cover: top && (trigger.contains(top) || top.contains(trigger)) ? null : top ? name(top) : 'nothing' };
    },
    begin() {
      watched = new Map([...watched].filter(([, i]) => i.el.isConnected).map(([k, i]) => [k, { el: i.el, frames: [] }]));
      if (running) return;
      running = true;
      styled.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
      requestAnimationFrame(frame);
    },
    settled,
    has: (selector) => Boolean(document.querySelector(selector)),
    // Did anything move or appear since begin()? Also how long that took.
    motion() {
      let ms = 0;
      let changed = false;
      for (const [, { frames }] of watched) {
        const steps = frames.filter(
          (f, i) => i && !f.gone && !frames[i - 1].gone && Object.keys(PROPS).some((p) => Math.abs(f[p] - frames[i - 1][p]) > 0.02),
        );
        if (steps.length) changed = true;
        if (steps.length > 2) ms = Math.max(ms, steps.at(-1).t - steps[0].t);
        if (frames.length && frames[0].gone !== frames.at(-1).gone) changed = true;
      }
      return { ms: Math.round(ms), changed, unseen };
    },
    keepOpen: () => void (open = remember()),
    keepShut: () => void (shut = remember()),
    movers: () => Object.keys(open).filter((k) => shut[k] && Object.keys(progress(k, open[k])).length),
    // Resolves when the first element is about halfway.
    halfway: (opening, cap = 5000) =>
      new Promise((done) => {
        const start = performance.now();
        const look = () => {
          for (const [k, i] of watched) {
            const f = i.frames.at(-1);
            if (!f || f.gone) continue;
            for (const v of Object.values(progress(k, f))) if (opening ? v > 0.4 && v < 0.98 : v < 0.6 && v > 0.02) return done(true);
          }
          if (performance.now() - start > cap) return done(false);
          requestAnimationFrame(look);
        };
        look();
      }),
    // After turning around, the first frames must not run away from the new goal. That is a restart from the first keyframe.
    jumps(opening) {
      const out = [];
      for (const [k, { frames }] of watched) {
        const at = frames.findLastIndex((f) => f.t <= pressed);
        if (at < 1 || frames[at].gone) continue;
        const from = progress(k, frames[at]);
        for (const [p, before] of Object.entries(from)) {
          const normal = Math.abs(before - (progress(k, frames[at - 1])[p] ?? before));
          // The old direction may go on for some frames until the page has handled the press.
          for (let i = at + 1; i < frames.length && frames[i].t < pressed + 150; i += 1) {
            if (frames[i].gone || frames[i - 1].gone) break;
            const step = progress(k, frames[i])[p] - progress(k, frames[i - 1])[p];
            const away = opening ? -step : step;
            if (away > 0.15 && away > normal * 4) {
              out.push({ what: k, prop: p, from: progress(k, frames[i - 1])[p], to: progress(k, frames[i])[p] });
              break;
            }
          }
        }
      }
      return out;
    },
    isOpen: () => {
      let [yes, no] = [0, 0];
      for (const [k, { el }] of watched) {
        const f = read(el);
        for (const v of Object.values(progress(k, f ?? { gone: true }))) v > 0.5 ? (yes += 1) : (no += 1);
        if (!f && open[k] && shut[k]) no += 1;
      }
      return yes > no;
    },
  };
})();
