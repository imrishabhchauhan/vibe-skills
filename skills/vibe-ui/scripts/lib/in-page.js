// Runs inside the checked page, in an isolated world, so page code cannot see or change it.
// Every function returns plain data. Colors go out as CSS text and are computed by the caller.
globalThis.__vibe = (() => {
  const CONTROLS =
    'a[href], area[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=slider], [role=combobox]';
  const LETTERS = /[\p{L}\p{N}]/u;
  const style = (el, pseudo) => getComputedStyle(el, pseudo);
  const seeThrough = (color) => /^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(color);
  // Keeps only the shadows that paint something; frameworks leave empty ones behind.
  const visibleShadow = (value) =>
    value
      .split(/,(?![^(]*\))/)
      .filter((s) => !/rgba\([^)]*, 0\)|\/ 0\)|transparent|^none$/.test(s) && /[1-9]/.test(s.replace(/\w+\([^)]*\)/, '')))
      .join();
  const round = (v) => Math.round(v * 10) / 10;
  const up = (el) => el.parentElement ?? el.getRootNode()?.host ?? null;
  const closest = (el, selector) => {
    for (let p = el; p; p = p.getRootNode()?.host) {
      const hit = p.closest(selector);
      if (hit) return hit;
    }
    return null;
  };

  // Every element, open shadow roots included.
  function all(root = document.body, out = []) {
    for (const el of root?.querySelectorAll('*') ?? []) {
      out.push(el);
      if (el.shadowRoot) all(el.shadowRoot, out);
    }
    return out;
  }
  function shown(el) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }
  const ownText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.data)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

  const part = (e) => {
    const names = [...e.classList].filter((c) => /^[a-z][\w-]*$/i.test(c)).slice(0, 2);
    return e.localName + (names.join('').length > 32 ? names.slice(0, 1) : names).map((c) => `.${c}`).join('');
  };
  // A short selector that matches exactly one element.
  function selector(el) {
    const root = el.getRootNode();
    const steadyId = (id) => /^[a-z][a-z_-]*\d{0,3}$/i.test(id);
    const single = (s) => {
      try {
        return root.querySelectorAll(s).length === 1;
      } catch {
        return false;
      }
    };
    for (let e = el.parentElement, depth = 0; e && depth < 8; e = e.parentElement, depth += 1) {
      const from = e.id && steadyId(e.id) && single(`#${e.id}`) ? `#${e.id}` : e.classList.length && single(part(e)) ? part(e) : null;
      if (from && !single(part(el)) && single(`${from} ${part(el)}`)) return finish(`${from} ${part(el)}`);
    }
    let path = '';
    for (let e = el, depth = 0; e && e.nodeType === 1 && depth < 6; e = e.parentElement, depth += 1) {
      if (e.id && steadyId(e.id) && single(`#${e.id}`)) return finish(`#${e.id}${path ? ` > ${path}` : ''}`);
      let step = part(e);
      const twins = [...(e.parentElement?.children ?? [])].filter((s) => s.localName === e.localName);
      const here = path ? `${step} > ${path}` : step;
      if (single(here)) return finish(here);
      if (twins.length > 1) step += `:nth-of-type(${twins.indexOf(e) + 1})`;
      path = path ? `${step} > ${path}` : step;
      if (single(path)) return finish(path);
    }
    return finish(path);
    function finish(s) {
      return root.host ? `${selector(root.host)} >>> ${s}` : s;
    }
  }
  function describe(el) {
    const text = (
      el.innerText ||
      (/^(checkbox|radio)$/.test(el.type) ? '' : el.value) ||
      el.getAttribute('aria-label') ||
      el.placeholder ||
      el.alt ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    const allowed = api.allow.flatMap((rule, i) => {
      try {
        return closest(el, rule) ? [i] : [];
      } catch {
        return [];
      }
    });
    return { selector: selector(el), kind: part(el), text: text.slice(0, 40), allowed };
  }

  // ---------- page state and scrolling ----------

  function state() {
    const nodes = all();
    const media = nodes.filter((el) => /^(img|svg|canvas|video|iframe|object|embed|input|button)$/.test(el.localName) && shown(el)).length;
    const nextOverlay = document.querySelector('nextjs-portal')?.shadowRoot?.querySelector('[data-nextjs-dialog]');
    return {
      type: document.contentType,
      title: document.title,
      url: location.href,
      media,
      text: (document.body?.innerText ?? '').trim().length || nodes.filter((el) => ownText(el) && shown(el)).length,
      overlay: Boolean(document.querySelector('vite-error-overlay, #webpack-dev-server-client-overlay') || nextOverlay),
      frames: nodes.filter((el) => el.localName === 'iframe' && shown(el)).length,
      canvases: nodes.filter((el) => el.localName === 'canvas' && shown(el)).length,
    };
  }

  // What a person scrolls: the page, or in an app shell the largest scrolling box.
  function scroller() {
    const root = document.scrollingElement ?? document.documentElement;
    if (root.scrollHeight > innerHeight + 50) return root;
    const boxes = all().filter(
      (el) =>
        el.scrollHeight > el.clientHeight + 50 &&
        /auto|scroll/.test(style(el).overflowY) &&
        el.clientHeight * el.clientWidth > innerWidth * innerHeight * 0.3,
    );
    return boxes.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0] ?? root;
  }
  function scrollTo(y) {
    api.box ??= scroller();
    api.box.scrollTo({ top: y, behavior: 'instant' });
  }
  function extent() {
    api.box = scroller();
    const page = api.box === document.scrollingElement;
    return {
      page,
      height: api.box.scrollHeight,
      view: page ? innerHeight : api.box.clientHeight,
      screen: innerHeight,
      screenWidth: innerWidth, // wider than the phone when the page is too wide for it
      width: document.documentElement.clientWidth,
    };
  }
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // Scrolls through once so lazy pictures load and scroll reveals run, then goes back to the top.
  async function settle(limit = 12000, pause = 60) {
    const { height, view } = extent();
    for (let y = 0; y < Math.min(height, limit); y += view * 0.7) {
      scrollTo(y);
      await wait(pause);
    }
    await Promise.race([
      Promise.all(
        [...document.images]
          .filter((i) => !i.complete)
          .map(
            (i) =>
              new Promise((done) => {
                i.onload = done;
                i.onerror = done;
              }),
          ),
      ),
      wait(1500),
    ]);
    scrollTo(0);
    await Promise.race([document.fonts.ready, wait(1000)]);
    await wait(300);
  }

  // Constructed sheets work even when the page's security policy blocks inline styles.
  const sheets = {};
  const CSS_FOR = {
    still:
      '*, *::before, *::after { transition: none !important; animation-play-state: paused !important; scroll-behavior: auto !important; caret-color: transparent !important }',
    noText:
      '*, *::before, *::after, *::placeholder { -webkit-text-fill-color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important } svg text, svg tspan { fill: transparent !important; stroke: transparent !important }',
  };
  function look(name, on) {
    if (!sheets[name]) {
      sheets[name] = new CSSStyleSheet();
      sheets[name].replaceSync(CSS_FOR[name]);
    }
    document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((s) => s !== sheets[name]), ...(on ? [sheets[name]] : [])];
  }

  // ---------- width sweep ----------

  // Does anything between the element and the scroller cut it off? Absolute boxes skip parents that are not their containing block.
  function clippedInside(el, box) {
    let escaping = style(el).position === 'absolute';
    for (let p = up(el); p && p !== box && p !== document.body && p !== document.documentElement; p = up(p)) {
      const cs = style(p);
      const holds = cs.position !== 'static' || cs.transform !== 'none' || cs.filter !== 'none' || cs.contain !== 'none';
      if (escaping && !holds) continue;
      if (cs.overflowX !== 'visible' || cs.clipPath !== 'none' || /paint|strict|content/.test(cs.contain)) return true;
      escaping = cs.position === 'absolute';
    }
    return false;
  }
  function overflow() {
    const root = document.documentElement;
    const box = scroller();
    const page = box === document.scrollingElement;
    const extra = Math.max(root.scrollWidth - root.clientWidth, page ? 0 : box.scrollWidth - box.clientWidth);
    if (extra <= 1) return null;
    const x = (el) => style(el).overflowX;
    const set = page || root.scrollWidth - root.clientWidth > 1 ? (x(root) === 'visible' ? x(document.body) : x(root)) : x(box);
    const hidden = /hidden|clip/.test(set);
    const area = page ? { left: 0, right: root.clientWidth } : box.getBoundingClientRect();
    const rtl = style(root).direction === 'rtl';
    const beyond = (r) => (rtl ? area.left - r.left : r.right - area.right);
    let hits = [];
    for (const el of all()) {
      if (el.ownerSVGElement) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || beyond(r) <= 1) continue;
      const cs = style(el);
      if (cs.visibility === 'hidden' || cs.position === 'fixed' || clippedInside(el, box)) continue;
      hits.push({ el, by: beyond(r) });
    }
    if (hidden) {
      // The page cannot scroll sideways, so only lost content counts: text or a control in the normal flow, not decoration.
      hits = hits.filter(
        ({ el }) => (LETTERS.test(ownText(el)) || el.matches(CONTROLS)) && !closest(el, '[aria-hidden=true]') && shown(el),
      );
      hits = hits.filter(({ el }) => {
        for (let p = el; p && p !== document.body; p = up(p)) {
          const cs = style(p);
          if (cs.position === 'absolute' || cs.position === 'fixed' || cs.transform !== 'none' || cs.translate !== 'none') return false;
        }
        return true;
      });
      if (!hits.length) return null;
    } else if (!hits.length) {
      // No box sticks out, so it is a line of text or a pseudo-element: name the deepest box that is wider inside than outside.
      hits = all()
        .filter(
          (el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth && style(el).overflowX === 'visible' && !clippedInside(el, box),
        )
        .map((el) => ({ el, by: el.getBoundingClientRect().left + el.scrollWidth - area.right }))
        .filter((h) => h.by > 1);
    }
    // From the deepest box, climb while it still fits its parent. The cause is the box that sticks out of its own parent.
    const known = new Map(hits.map((h) => [h.el, h]));
    const cause = (h) => {
      const parent = known.get(up(h.el));
      return parent && parent.by >= h.by - 1 ? cause(parent) : h;
    };
    const deepest = [...new Set(hits.filter((h) => !hits.some((o) => o !== h && h.el.contains(o.el))).map(cause))].sort(
      (a, b) => b.by - a.by,
    );
    return {
      by: Math.round(hidden ? deepest[0].by : extra),
      hidden,
      more: Math.max(0, deepest.length - 1),
      ...(deepest[0]
        ? { ...describe(deepest[0].el), width: Math.round(deepest[0].el.getBoundingClientRect().width) }
        : { selector: '(no element found)', text: '', allowed: [] }),
    };
  }

  // ---------- text ----------

  let texts = [];
  // Lists every readable text with its paint, before the text is hidden for the background pictures.
  function readTexts() {
    texts = [];
    const skipped = { decorative: 0 };
    for (const el of all()) {
      const field = /^(input|textarea)$/.test(el.localName) && !/^(checkbox|radio|range|color|file|hidden|image)$/.test(el.type);
      const words = field ? el.value || el.placeholder : ownText(el);
      if (!words || !LETTERS.test(words) || /^(script|style|noscript|option|title|template)$/.test(el.localName) || !shown(el)) continue;
      if (closest(el, ':disabled, [aria-disabled=true], [inert]') || el.closest('label')?.control?.disabled) continue;
      if (closest(el, '[aria-hidden=true], [role=img], svg[aria-label]')) {
        skipped.decorative += 1;
        continue;
      }
      const cs = field && !el.value ? style(el, '::placeholder') : style(el);
      const svg = Boolean(el.ownerSVGElement);
      // `inner` is a fill that fades together with the text, because both sit inside the see-through element.
      let [opacity, fill, inner, blend] = [1, null, null, false];
      for (let p = el; p; p = up(p)) {
        const ps = style(p);
        if (!seeThrough(ps.backgroundColor)) fill ??= ps.backgroundColor;
        if (ps.opacity !== '1') {
          opacity *= Number(ps.opacity);
          inner = fill;
        }
        if (ps.mixBlendMode !== 'normal') blend = true;
      }
      texts.push({
        el,
        field,
        size: parseFloat(cs.fontSize),
        weight: Number(cs.fontWeight),
        color: svg ? cs.fill : cs.webkitTextFillColor,
        // An outline of 2px or more carries the letters, whatever the fill is.
        outline: !svg && parseFloat(cs.webkitTextStrokeWidth) >= 2 ? cs.webkitTextStrokeColor : null,
        opacity,
        inner,
        unknown: blend || /text/.test(style(el).webkitBackgroundClip) || (svg && !/^(rgb|color|okl|lab|lch)/.test(cs.fill)),
        placeholder: field && !el.value,
      });
    }
    return { texts: texts.map(({ el, field, ...paint }) => paint), decorative: skipped.decorative };
  }
  const textInfo = (indexes) => indexes.map((i) => describe(texts[i].el));
  const tinyTexts = () =>
    texts.flatMap((t) =>
      t.size < 11.95 && !t.placeholder && !closest(t.el, 'sup, sub, svg') ? [{ ...describe(t.el), size: round(t.size) }] : [],
    );

  const seen = (r) => r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
  // True when a parent cuts this point off: a slide outside its carousel, or text only for screen readers.
  function cutAway(el, x, y) {
    let escaping = style(el).position;
    for (let p = up(el); p && p !== document.body && p !== document.documentElement && escaping !== 'fixed'; p = up(p)) {
      const cs = style(p);
      if (escaping === 'absolute' && cs.position === 'static' && cs.transform === 'none') continue;
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.clipPath !== 'none') {
        const r = p.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom || /inset\(50%|inset\(100%/.test(cs.clipPath)) return true;
      }
      escaping = cs.position;
    }
    return false;
  }
  // True when something else covers this point. See-through layers, such as a stretched link, do not count.
  function covered(el, x, y) {
    let top = document.elementFromPoint(x, y);
    while (top?.shadowRoot?.elementFromPoint(x, y) && top.shadowRoot.elementFromPoint(x, y) !== top)
      top = top.shadowRoot.elementFromPoint(x, y);
    if (el.contains(top)) return false;
    for (; top && !top.contains(el); top = up(top)) {
      const cs = style(top);
      if (cs.backgroundImage !== 'none' || !seeThrough(cs.backgroundColor) || /^(img|video|canvas|iframe|svg)$/.test(top.localName))
        return true;
    }
    return false;
  }
  const lineBoxes = (el) =>
    [...el.childNodes].flatMap((node) => {
      if (node.nodeType !== 3 || !LETTERS.test(node.data)) return [];
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()];
    });
  // Line boxes of texts that are on the screen now and were not measured before.
  function linesInView() {
    const out = [];
    for (const [index, t] of texts.entries()) {
      if (t.done || !t.el.isConnected) continue;
      const boxes = [];
      if (t.field) {
        const r = t.el.getBoundingClientRect();
        const cs = style(t.el);
        boxes.push(
          new DOMRect(
            r.x + parseFloat(cs.paddingLeft) + 2,
            r.y + r.height * 0.3,
            Math.max(4, Math.min(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4, 80)),
            r.height * 0.4,
          ),
        );
      } else {
        boxes.push(...lineBoxes(t.el));
      }
      const open = boxes
        .filter(seen)
        .slice(0, 4)
        .filter((r) => {
          const y = r.y + r.height / 2;
          return !cutAway(t.el, r.x + r.width / 2, y) && ![0.05, 0.5, 0.95].some((part) => covered(t.el, r.x + r.width * part, y));
        });
      if (!open.length) continue;
      t.done = true;
      t.box = t.el.getBoundingClientRect();
      out.push({ index, lines: open.map((r) => [r.x + 1, r.y + r.height * 0.2, r.width - 2, r.height * 0.6]) });
    }
    return out;
  }
  // Texts that stayed behind something on the whole way down, and the popup or curtain that covers the page, if there is one.
  function coveredTexts(limit) {
    const layerAt = ([x, y]) => {
      for (let p = document.elementFromPoint(innerWidth * x, innerHeight * y); p; p = up(p))
        if (style(p).position === 'fixed' && p.offsetWidth >= innerWidth * 0.95 && p.offsetHeight >= innerHeight * 0.95) return p;
      return null;
    };
    const [a, b, c] = [
      [0.03, 0.05],
      [0.97, 0.05],
      [0.03, 0.95],
    ].map(layerAt);
    const left = texts.filter(
      (t) =>
        !t.done &&
        shown(t.el) &&
        t.el.getBoundingClientRect().bottom + scrollY < limit &&
        !lineBoxes(t.el).every((r) => cutAway(t.el, r.x + r.width / 2, r.y + r.height / 2)),
    );
    return {
      count: left.length,
      example: left[0] && describe(left[0].el),
      layer: a && (a === b || a === c || (b && b === c)) ? describe(b === c ? b : a) : null,
    };
  }
  // Texts that moved while the picture was taken: late content pushed them, or a carousel turned. They are measured again.
  const movedTexts = (indexes) =>
    indexes.filter((i) => {
      const t = texts[i];
      const r = t.el.getBoundingClientRect();
      const moved = Math.abs(r.top - t.box.top) > 1 || Math.abs(r.left - t.box.left) > 1;
      if (moved) t.done = false;
      return moved;
    });

  // Text that is cut, with no way to read the rest.
  function cutTexts() {
    const out = [];
    const boxes = new Set();
    for (const { el, field } of texts) {
      if (field) continue;
      let box = el;
      for (let i = 0; box && i < 4 && style(box).overflowX === 'visible' && style(box).overflowY === 'visible'; i += 1) box = up(box);
      if (!box || boxes.has(box) || box === document.body || box === document.documentElement) continue;
      const cs = style(box);
      if (
        !/hidden|clip/.test(cs.overflowX + cs.overflowY) ||
        /auto|scroll/.test(cs.overflowX + cs.overflowY) ||
        box.clientWidth < 3 ||
        box.clientHeight < 3
      )
        continue;
      const shortens = cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none';
      if (!shortens && box !== el) continue;
      boxes.add(box);
      const line = parseFloat(style(el).lineHeight) || parseFloat(style(el).fontSize) * 1.2;
      const [wide, tall] = [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight];
      const cutWide = wide > (shortens ? 1 : 6);
      const cutTall = tall > line * 0.6;
      if (!cutWide && !cutTall) continue;
      if (
        closest(
          box,
          'a[href], button, summary, select, [role=button], [role=link], [role=option], [role=tab], [onclick], [tabindex], [aria-describedby], [data-state], [aria-expanded], marquee',
        ) ||
        box.parentElement?.querySelector('[aria-expanded]') ||
        box.querySelector('a[href], button')
      )
        continue;
      const inTitle = closest(box, '[title]');
      out.push({
        ...describe(box),
        cut: cutTall ? `${Math.round(tall / line) || 1} line(s) hidden` : `${Math.round(wide)}px hidden`,
        inTitle: Boolean(inTitle),
      });
    }
    return out;
  }

  // ---------- controls ----------

  const union = (rects) => {
    const [l, t, r, b] = [
      Math.min(...rects.map((q) => q.left)),
      Math.min(...rects.map((q) => q.top)),
      Math.max(...rects.map((q) => q.right)),
      Math.max(...rects.map((q) => q.bottom)),
    ];
    return new DOMRect(l, t, r - l, b - t);
  };
  function targetRect(el) {
    const parts = [el, ...[...el.children].filter((c) => shown(c) && style(c).position !== 'absolute')];
    const own = union(parts.map((p) => p.getBoundingClientRect()));
    const labels = [...(el.labels ?? [])]
      .filter(shown)
      .map((l) => l.getBoundingClientRect())
      .filter((l) => l.left < own.right + 24 && l.right > own.left - 24 && l.top < own.bottom + 8 && l.bottom > own.top - 8);
    return labels.length ? union([own, ...labels]) : own;
  }
  // A link inside a sentence is exempt: its line has words that are not part of any target, or it touches the next word.
  function inSentence(el) {
    const cs = style(el);
    if (cs.display !== 'inline') return false;
    const flat = !parseFloat(cs.paddingLeft) && !parseFloat(cs.marginLeft) && !parseFloat(cs.paddingRight) && !parseFloat(cs.marginRight);
    if (flat && (/\S$/.test(el.previousSibling?.textContent ?? '') || /^\S/.test(el.nextSibling?.textContent ?? ''))) return true;
    let block = el.parentElement;
    while (block && style(block).display === 'inline') block = block.parentElement;
    if (!block) return false;
    const copy = block.cloneNode(true);
    copy.querySelectorAll('a, button, script, style, svg').forEach((n) => n.remove());
    return /\p{L}{2,}/u.test(copy.textContent);
  }
  const iconOnly = (el) => el.matches('button, a[href], [role=button]') && !LETTERS.test(el.innerText ?? '');
  // An icon button among other icon buttons is a toolbar; alone it is a close, a menu or a remove.
  const iconNeighbors = (el) => [...(el.parentElement?.children ?? [])].filter((c) => c !== el && shown(c) && iconOnly(c));
  let targets = [];
  let lone = [];
  let area = 40;
  function readTargets() {
    lone = [];
    area = matchMedia('(pointer: coarse)').matches ? 40 : 32; // dense desktop bars use 32 on purpose
    targets = all()
      .filter((el) => el.matches(CONTROLS) && shown(el) && !closest(el, ':disabled, [aria-disabled=true], [inert], [aria-hidden=true]'))
      .map((el) => ({ el, done: false }));
    return targets.length;
  }
  // WCAG 2.5.8: under 24 by 24 px passes only when a 24px circle on its center touches no other target.
  function smallTargetsInView() {
    const out = [];
    const rects = targets.map(({ el }) => targetRect(el));
    const small = (r) => r.width < 23.5 || r.height < 23.5;
    for (const [i, t] of targets.entries()) {
      const r = rects[i];
      if (t.done || !seen(r)) continue;
      t.done = true;
      const middle = [r.x + r.width / 2, r.y + r.height / 2];
      const reach = (x, y) => t.el.contains(document.elementFromPoint(middle[0] + x, middle[1] + y));
      if (
        Math.min(r.width, r.height) < area - 0.5 &&
        r.width < 56 && // wider is a logo or a picture
        iconOnly(t.el) &&
        !t.el.matches('[role=checkbox], [role=switch], [role=radio], a[href^="#"]') &&
        !(t.el.href && new URL(t.el.href, location).pathname === '/') && // the logo
        !iconNeighbors(t.el).length &&
        !closest(t.el, '[role=toolbar]') &&
        !(reach(1 - area / 2, 0) && reach(area / 2 - 1, 0) && reach(0, 1 - area / 2) && reach(0, area / 2 - 1)) &&
        reach(0, 0)
      )
        lone.push({ ...describe(t.el), width: round(r.width), height: round(r.height) });
      if (!small(r) || inSentence(t.el) || cutAway(t.el, r.x + r.width / 2, r.y + r.height / 2)) continue;
      const cs = style(t.el);
      if (/^(checkbox|radio)$/.test(t.el.type) && cs.appearance === 'auto' && r.width <= 13.5) continue; // the browser's own size
      const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
      const hits = (x, y) => {
        const top = document.elementFromPoint(x, y);
        return top && (top === t.el || t.el.contains(top) || t.el.shadowRoot?.contains(top));
      };
      if (
        [
          [-11.5, 0],
          [11.5, 0],
          [0, -11.5],
          [0, 11.5],
        ].every(([x, y]) => hits(cx + x, cy + y))
      )
        continue; // padded by a pseudo-element
      if (t.el.href && targets.some((o, j) => j !== i && o.el.href === t.el.href && !small(rects[j]))) continue; // an equal, larger target exists
      let nearest = null;
      for (const [j, o] of targets.entries()) {
        if (j === i || o.el.contains(t.el) || t.el.contains(o.el) || (t.el.href && o.el.href === t.el.href)) continue;
        const q = rects[j];
        const gap = small(q)
          ? Math.hypot(q.x + q.width / 2 - cx, q.y + q.height / 2 - cy) - 12
          : Math.hypot(Math.max(q.left - cx, 0, cx - q.right), Math.max(q.top - cy, 0, cy - q.bottom));
        if (gap < 12 && (!nearest || gap < nearest.gap)) nearest = { gap, el: o.el };
      }
      if (nearest)
        out.push({
          ...describe(t.el),
          width: round(r.width),
          height: round(r.height),
          near: selector(nearest.el),
          distance: round(nearest.gap),
        });
    }
    return out;
  }
  const smallFields = () =>
    all()
      .filter(
        (el) =>
          el.matches(
            'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden], [type=submit], [type=button], [type=reset], [type=image]), select, textarea',
          ) &&
          shown(el) &&
          parseFloat(style(el).fontSize) < 15.95,
      )
      .map((el) => ({ ...describe(el), size: round(parseFloat(style(el).fontSize)) }));

  function viewportMeta() {
    const content = document.querySelector('meta[name=viewport]')?.content ?? '';
    const max = content.match(/maximum-scale\s*=\s*([\d.]+)/i);
    return {
      layoutWidth: document.documentElement.clientWidth,
      content,
      zoomBlocked: /user-scalable\s*=\s*(no|0)/i.test(content) || (max && Number(max[1]) < 2),
    };
  }

  // Pictures whose height is unknown until the file arrives. Proof: taking the picture away changes its parent's height.
  function unsizedImages() {
    const out = [];
    for (const el of all()
      .filter((e) => /^(img|video)$/.test(e.localName) && shown(e))
      .slice(0, 300)) {
      const cs = style(el);
      if (
        (el.hasAttribute('width') && el.hasAttribute('height')) ||
        /absolute|fixed/.test(cs.position) ||
        String(cs.aspectRatio) !== 'auto'
      )
        continue;
      if (String(el.computedStyleMap?.().get('height') ?? 'auto') !== 'auto' || el.getBoundingClientRect().height < 24) continue;
      const parent = el.closest('picture')?.parentElement ?? up(el);
      const before = parent.getBoundingClientRect().height;
      const kept = el.style.cssText;
      el.style.setProperty('display', 'none', 'important');
      const lost = before - parent.getBoundingClientRect().height;
      el.style.cssText = kept;
      if (lost > 24)
        out.push({ ...describe(el), text: (el.currentSrc || '').split(/[?#]/)[0].split('/').pop().slice(0, 40), jump: Math.round(lost) });
    }
    return out;
  }

  // ---------- layout shifts ----------

  const shifts = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        const biggest = [...entry.sources]
          .sort((a, b) => b.currentRect.width * b.currentRect.height - a.currentRect.width * a.currentRect.height)
          .find((s) => s.node);
        const el = biggest?.node.nodeType === 1 ? biggest.node : biggest?.node.parentElement;
        shifts.push({
          value: entry.value,
          at: entry.startTime,
          x: Math.round((biggest?.currentRect.x ?? 0) - (biggest?.previousRect.x ?? 0)),
          y: Math.round((biggest?.currentRect.y ?? 0) - (biggest?.previousRect.y ?? 0)),
          ...(el ? describe(el) : { selector: '(removed element)', text: '', allowed: [] }),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    /* not supported */
  }

  // ---------- keyboard ----------

  // What focus can change on a box. An outline that is see-through or has no width counts as nothing.
  function paint(el, pseudo) {
    const cs = style(el, pseudo);
    if (pseudo && cs.content === 'none') return '';
    const edge = (kind, w, c) => (kind === 'none' || parseFloat(w) === 0 || seeThrough(c) ? '' : `${kind}${w}${c}`);
    return [
      edge(cs.outlineStyle, cs.outlineWidth, cs.outlineColor),
      visibleShadow(cs.boxShadow),
      ...['Top', 'Right', 'Bottom', 'Left'].map((s) => edge(cs[`border${s}Style`], cs[`border${s}Width`], cs[`border${s}Color`])),
      cs.backgroundColor,
      cs.backgroundImage,
      cs.color,
      cs.textDecorationLine,
      cs.textDecorationColor,
      cs.transform,
      cs.scale,
      cs.translate,
      cs.opacity,
      cs.filter,
      cs.fill,
      cs.stroke,
      cs.visibility,
      cs.fontWeight,
    ].join('|');
  }
  const around = (el) =>
    [
      el,
      ...[...el.querySelectorAll('*')].slice(0, 6),
      up(el),
      up(up(el) ?? el),
      el.nextElementSibling,
      el.previousElementSibling,
      ...(el.labels ?? []),
    ].filter((e) => e && e !== document.body && e !== document.documentElement);
  const paintAround = (el) =>
    around(el)
      .map((e) => paint(e) + paint(e, '::before') + paint(e, '::after'))
      .join('§');
  const deepActive = () => {
    let a = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    return a && a !== document.body && a !== document.documentElement ? a : null;
  };

  let stops = [];
  function readStops() {
    deepActive()?.blur();
    document.querySelectorAll('iframe').forEach((f) => f.setAttribute('inert', ''));
    stops = all().filter(
      (el) =>
        el.tabIndex >= 0 &&
        el.matches(`${CONTROLS}, [tabindex], [contenteditable=''], [contenteditable=true], audio[controls], video[controls]`) &&
        !closest(el, ':disabled, [inert]') &&
        el.checkVisibility({ visibilityProperty: true }),
    );
    // One radio of a group is a stop, not each.
    const groups = new Set();
    stops = stops.filter((el) => {
      if (el.type !== 'radio' || !el.name) return true;
      const known = groups.has(el.name);
      groups.add(el.name);
      return !known;
    });
    stops = stops.map((el) => ({ el, rest: paintAround(el), visited: false }));
    return stops.length;
  }
  function focusNow() {
    const el = deepActive();
    if (!el) return null;
    let index = stops.findIndex((s) => s.el === el);
    if (index < 0 && el.type === 'radio') index = stops.findIndex((s) => s.el.name === el.name && s.el.type === 'radio');
    const known = stops[index];
    const again = known?.visited ?? false;
    if (known) known.visited = true;
    let r = el.getBoundingClientRect();
    const hidden = !shown(el) || r.right < 1 || r.bottom < 1 || r.left > innerWidth;
    if (hidden || r.width < 6 || r.height < 6)
      r = union([r, ...(el.labels ?? [])].map((q) => q.getBoundingClientRect?.() ?? q).concat(up(el)?.getBoundingClientRect() ?? r));
    const x = Math.max(0, r.x - 8);
    const y = Math.max(0, r.y - 8);
    return {
      index,
      again,
      first: index === stops.findIndex((s) => s.visited),
      changed: !known || known.rest !== paintAround(el),
      hidden,
      field: el.matches(
        'input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit]), textarea, [contenteditable=true]',
      ),
      region: {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(Math.min(innerWidth, r.right + 8) - x),
        height: Math.round(Math.min(innerHeight, r.bottom + 8) - y),
      },
      ...describe(el),
    };
  }
  function unfocus() {
    deepActive()?.blur();
  }
  function focusStop(index) {
    stops[index]?.el.focus();
  }
  function unvisited() {
    const left = stops.filter((s) => !s.visited && shown(s.el));
    return {
      total: stops.length,
      visited: stops.filter((s) => s.visited).length,
      left: left.length,
      dialog: Boolean(deepActive()?.closest('dialog, [role=dialog], [role=alertdialog], [aria-modal=true]')),
    };
  }

  // ---------- themes, motion, forced colors ----------

  const themeMark = () =>
    [document.documentElement, document.body, ...all().filter(shown).slice(0, 400)]
      .map((el) => {
        const cs = style(el);
        return cs.backgroundColor + cs.color;
      })
      .join();

  const MOVES =
    /^(transform|translate|scale|rotate|left|right|top|bottom|inset.*|width|height|margin.*|padding.*|backgroundPosition.*|offset.+|strokeDashoffset|objectPosition|perspective|clipPath|d|cx|cy|r|x|y)$/;
  function moving() {
    const out = [];
    for (const animation of document.getAnimations()) {
      const el = animation.effect?.target;
      if (animation.playState !== 'running' || !el || !shown(el)) continue;
      const timing = animation.effect.getComputedTiming();
      const onScroll = !(animation.timeline instanceof DocumentTimeline);
      if (!onScroll && timing.iterations !== Infinity && timing.endTime - (animation.currentTime ?? 0) < 1000) continue;
      const moves = [...new Set(animation.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => MOVES.test(k));
      const r = el.getBoundingClientRect();
      const progress =
        closest(el, '[role=progressbar], [role=status], [aria-busy=true], progress') ||
        (/spin|load/i.test(animation.animationName ?? '') && r.width <= 64);
      if (moves.length)
        out.push({
          ...describe(el),
          progress: Boolean(progress), // allowed; its box tells the picture test what to leave out
          box: [r.left, r.top, r.right, r.bottom],
          how: `${animation.animationName ?? 'animation'} moves ${moves.slice(0, 2).join(', ')}${onScroll ? ' on scroll' : timing.iterations === Infinity ? ' without end' : ''}`,
        });
    }
    for (const v of all().filter((el) => el.localName === 'video' && shown(el) && !el.paused && !el.controls)) {
      const r = v.getBoundingClientRect();
      out.push({ ...describe(v), box: [r.left, r.top, r.right, r.bottom], how: 'video keeps playing' });
    }
    if (style(document.documentElement).scrollBehavior === 'smooth')
      out.push({ ...describe(document.documentElement), text: '', how: 'scroll-behavior: smooth stays on' });
    return out;
  }
  function elementAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el ? describe(el) : null;
  }

  let edges = [];
  const line = (cs) =>
    ['Top', 'Right', 'Bottom', 'Left'].some((s) => cs[`border${s}Style`] !== 'none' && parseFloat(cs[`border${s}Width`]) > 0) ||
    (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0);
  // Forced colors removes shadows and flattens fills, so note what is drawn only by them now and look again later.
  function readEdges() {
    edges = all()
      .filter(
        (el) =>
          shown(el) && !/^(img|video|canvas|svg|iframe)$/.test(el.localName) && !el.ownerSVGElement && !closest(el, '[aria-hidden=true]'),
      )
      .flatMap((el) => {
        const cs = style(el);
        const r = el.getBoundingClientRect();
        if (line(cs) || r.width < 16 || r.height < 8) return [];
        if (
          el.matches(
            'input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=image], [type=submit], [type=button]), select, textarea',
          ) &&
          !seeThrough(cs.backgroundColor)
        )
          return [{ el, was: 'field drawn only by its fill' }];
        if (el.matches('[role=switch], [role=progressbar]') && !seeThrough(cs.backgroundColor))
          return [{ el, was: `${el.getAttribute('role')} drawn only by its fill` }];
        if (visibleShadow(cs.boxShadow) && r.height >= 24 && (el.matches(CONTROLS) || LETTERS.test(el.innerText ?? '')))
          return [{ el, was: 'edge drawn only by a shadow' }];
        return [];
      });
    return edges.length;
  }
  const lostEdges = () =>
    edges
      .filter(({ el }) => el.isConnected && shown(el) && !line(style(el)) && style(el).forcedColorAdjust !== 'none')
      .map(({ el, was }) => ({ ...describe(el), was }));

  // ---------- habits of a first draft ----------

  // Each of these can be a right choice, so the report shows them apart from the faults.
  function habits() {
    const out = [];
    const add = (rule, el, measured) => out.push({ rule, ...describe(el), measured });
    const nodes = all().filter(shown);
    const box = (el) => el.getBoundingClientRect();
    const px = (value) => parseFloat(value) || 0;
    const painted = (cs) => !seeThrough(cs.backgroundColor) || (px(cs.borderTopWidth) > 0 && !seeThrough(cs.borderTopColor));
    const inside = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter((q) => q.width > 1 && q.height > 1);
    };

    // The same word in a small box, row after row
    const chips = new Map();
    for (const el of nodes) {
      const text = (el.innerText ?? '').trim();
      if (!LETTERS.test(text) || text.length > 28 || closest(el, `${CONTROLS}, th, nav, kbd, code, h1, h2, h3`)) continue;
      const cs = style(el);
      const q = box(el);
      if (q.height > 36 || q.width > 240 || px(cs.borderTopLeftRadius) < 3 || !painted(cs)) continue;
      const look = [Math.round(q.height), cs.borderTopLeftRadius, cs.fontSize].join();
      chips.set(look, [...(chips.get(look) ?? []), { el, text }]);
    }
    for (const group of chips.values()) {
      const counts = Map.groupBy(group, (c) => c.text);
      const [text, same] = [...counts].sort((a, b) => b[1].length - a[1].length)[0];
      if (same.length >= 4 && same.length >= group.length * 0.6)
        add('same-chip', same[0].el, `"${text}" stands in a chip ${same.length} of ${group.length} times`);
    }

    // A thick colored bar on the left
    const colored = (color) => {
      const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number);
      return !seeThrough(color) && Math.max(r, g, b) - Math.min(r, g, b) > 24;
    };
    for (const el of nodes) {
      const q = box(el);
      if (q.height < 30 || q.width < 80 || closest(el, 'nav, blockquote, [role=tablist], [aria-current], [aria-selected]')) continue;
      const cs = style(el);
      const bar = ['::before', '::after'].some((which) => {
        const s = style(el, which);
        return (
          s.content !== 'none' &&
          s.position === 'absolute' &&
          px(s.left) <= 1 &&
          s.left !== 'auto' &&
          px(s.width) >= 3 &&
          px(s.width) <= 8 &&
          px(s.height) >= q.height * 0.6 &&
          colored(s.backgroundColor)
        );
      });
      const width = px(cs.borderLeftWidth);
      if (bar || (width >= 3 && width > px(cs.borderRightWidth) + 1 && colored(cs.borderLeftColor)))
        add('edge-stripe', el, `${bar ? 'a bar' : `${width}px`} on the left edge`);
    }

    // Buttons with less room at the sides than their height asks for, and rows of icons without words
    // Dots of a slider, pictures that open something and links to other sites (known logos) are no tools
    const tool = (el) =>
      !(el.host && el.host !== location.host) &&
      box(el).width <= 64 &&
      !el.querySelector('img, picture, video') &&
      ((el.innerText ?? '').trim() || el.querySelector('svg, i, [class*=icon]'));
    for (const el of nodes) {
      if (!el.matches('button, a[href], [role=button]')) continue;
      if (iconOnly(el)) {
        const row = tool(el) ? iconNeighbors(el).filter(tool) : [];
        if (
          row.length >= 4 &&
          el.compareDocumentPosition(row[0]) & Node.DOCUMENT_POSITION_FOLLOWING &&
          !closest(el, '[role=toolbar], footer')
        )
          add('bare-icons', el, `${row.length + 1} buttons in a row show only an icon`);
        continue;
      }
      const cs = style(el);
      const q = box(el);
      const parts = inside(el);
      if (!parts.length || !painted(cs) || cs.display === 'inline' || q.height < 24 || q.height > 64 || closest(el, 'nav')) continue;
      const all = union(parts);
      if (all.height > px(cs.fontSize) * 2) continue;
      const [side, top] = [Math.min(all.left - q.left, q.right - all.right), Math.max(all.top - q.top, 0)];
      if (side >= 0 && top >= 5 && side < top * 1.3)
        add('tight-button', el, `${Math.round(side)}px at the sides, ${Math.round(top)}px above`);
    }

    // A label that stands nearer to the field above than to its own
    const things = nodes.filter((el) => el.matches('input, select, textarea') || ownText(el));
    for (const label of [...document.querySelectorAll('label')].filter(shown).slice(0, 60)) {
      const field = label.control;
      if (!field || !shown(field) || /^(checkbox|radio|file)$/.test(field.type)) continue;
      const lines = inside(label).filter((q) => q.bottom <= box(field).top + 2);
      if (!lines.length) continue;
      const own = union(lines);
      const near = things
        .filter((el) => el !== label && !label.contains(el) && !el.contains(label))
        .map((el) => (el.matches('input, select, textarea') ? box(el) : union(inside(el).length ? inside(el) : [box(el)])))
        .filter((q) => q.left < own.right && q.right > own.left);
      const below = Math.min(box(field).top, ...near.map((q) => q.top).filter((y) => y >= own.bottom - 2)) - own.bottom;
      const above = own.top - Math.max(-Infinity, ...near.map((q) => q.bottom).filter((y) => y <= own.top + 2));
      if (below >= 6 && above < below * 1.3)
        add('far-label', label, `${Math.round(below)}px to what belongs to it, ${Math.round(above)}px to what stands above`);
    }
    return out;
  }

  const api = {
    allow: [],
    box: null,
    state,
    extent,
    scrollTo,
    settle,
    look,
    overflow,
    readTexts,
    textInfo,
    tinyTexts,
    linesInView,
    movedTexts,
    coveredTexts,
    cutTexts,
    readTargets,
    smallTargetsInView,
    loneIcons: () => lone,
    habits,
    smallFields,
    viewportMeta,
    unsizedImages,
    shifts: () => shifts,
    readStops,
    focusNow,
    unfocus,
    focusStop,
    unvisited,
    themeMark,
    moving,
    elementAt,
    readEdges,
    lostEdges,
    describe,
    count: (s) => document.querySelectorAll(s).length,
    allowOnly: (list) => {
      api.allow = list;
    },
  };
  return api;
})();
