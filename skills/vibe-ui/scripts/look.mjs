#!/usr/bin/env node
// Opens real pages in an installed browser and measures what a person would hit.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CannotCheck, isLocal, launch, samePage, showUrl, signIn, sleep, toUrl } from './lib/browser.mjs';
import { over, parse, ratio, showRatio, textNeed, toHex } from './lib/color.mjs';
import { decode, encode, sheets } from './lib/png.mjs';

// rule: [what it means, what is needed, reference file that explains it]
const RULES = {
  viewport: ['phone layout or zoom is blocked', 'width=device-width, zoom allowed', 'mobile'],
  overflow: ['page is wider than the screen', 'no sideways scroll from 320 to 1920px', 'layout'],
  contrast: ['text is hard to read', '4.5, or 3 for text of 24px, or 18.67px bold', 'color'],
  'tiny-text': ['text under 12px', '12px or more', 'type'],
  'cut-text': ['text is cut and the rest cannot be read', 'wrap, or a way to read all of it', 'type'],
  'small-target': ['hard to hit', '24x24px, or 24px between centers', 'accessibility'],
  'small-field': ['iPhones zoom in on this field', '16px text in fields on phones', 'mobile'],
  'no-name': ['control without a name', 'text, label or aria-label', 'accessibility'],
  'image-size': ['no space reserved for the picture', 'width and height, or aspect-ratio', 'layout'],
  'layout-shift': ['content jumps while loading', 'total of 0.1 or less', 'layout'],
  focus: ['keyboard focus cannot be seen', 'a visible change on focus', 'accessibility'],
  'focus-trap': ['Tab cannot leave', 'Tab, or Escape, moves on', 'accessibility'],
  'reduced-motion': ['still moves when less motion is asked for', 'no movement; a fade is fine', 'motion'],
  'forced-colors': ['loses its edge in high contrast mode', 'a border; transparent is enough', 'color'],
  console: ['errors in the console', 'none', 'states'],
  request: ['requests that failed', 'none', 'states'],
};
// Habits of a first draft. Each can be a right choice, so they do not count as faults and do not change the exit code.
const HABITS = {
  'same-chip': ['the same status in a chip on most rows', 'plain text for the normal state, a chip for the exception', 'second-look'],
  'edge-stripe': ['a colored bar on the left of a box', 'an icon with a word, or a light tint', 'second-look'],
  'lone-icon': ['a single icon button with a small area', '40x40px around the same icon, 32 in a dense bar for the mouse', 'second-look'],
  'bare-icons': ['many buttons that show only an icon', 'names, or one button that opens a named menu', 'second-look'],
  'tight-button': ['little room at the sides of a button', 'about twice the space of top and bottom', 'second-look'],
  'far-label': ['a label nearer to the field above', 'three times more space above the label than below it', 'second-look'],
};
Object.assign(RULES, HABITS);
const USAGE = `Usage: node look.mjs <url or file.html> [more] [options]
  --only <rules>         run only these rules, separated by commas
  --widths <list>        widths for the close look and the pictures (default 390,1440; under 700 acts as a phone)
  --shots <dir>          where pictures go (default: a new folder in the temp directory)
  --wait <selector>      wait until this is on the page
  --header "Name: env:X" value from the environment variable X, sent only to the page's own origin; repeat for more
  --storage <file>       cookies and localStorage, as saved by Playwright's storageState
  --allow <file>         accepted exceptions: [{"rule": "contrast", "selector": ".badge", "reason": "..."}]
  --browser <path>       browser to use; --no-sandbox only for pages you trust, in containers
  --json                 every finding, not only the first ones
  Exit 0 nothing found, 1 findings, 2 a page could not be checked, or it sent the browser to another page.
Rules: ${Object.keys(RULES)
  .filter((r) => !HABITS[r])
  .join(', ')}
Habits, listed apart as "Look again", never a reason for exit 1: ${Object.keys(HABITS).join(', ')}`;

const HEIGHT_LIMIT = 12_000;
const TAB_LIMIT = 100;
const SHOWN_PER_RULE = 8;
// A fixed wait per kind of file. It shows the same jumps as a slow line, in less time and the same way each run.
const DELAYS = { Script: 250, Fetch: 500, XHR: 500, Font: 700, Image: 900, Media: 900 };

// ---------- collecting ----------

// The page under test must not steer the terminal of the person who reads the report.
const plain = (text) => String(text).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ');

class Report {
  items = new Map();
  checked = new Map();
  missed = new Map();
  shots = [];
  times = {};
  constructor(url, allow) {
    Object.assign(this, { url, allow });
  }

  // One line per rule and kind of element (or color pair): twenty equal buttons are one problem, at all widths.
  add(rule, where, { selector = '', kind = '', text = '', allowed = [], measured, group = kind || measured }) {
    [selector, text, measured] = [selector, text, measured].map(plain);
    const exception = this.allow.find(
      (a, i) => a.rule === rule && (allowed.includes(i) || (['console', 'request'].includes(rule) && measured.includes(a.selector))),
    );
    if (exception) exception.used = true;
    const key = [rule, exception?.selector ?? '', group].join('\n');
    if (!this.items.has(key))
      this.items.set(key, { rule, where: new Set(), selector, text, measured, others: new Set(), accepted: exception?.reason });
    const item = this.items.get(key);
    item.where.add(String(where));
    if (selector !== item.selector) item.others.add(selector);
  }
  did(topic, detail) {
    this.checked.set(topic, [...(this.checked.get(topic) ?? []), detail]);
  }
  skip(topic, detail = '') {
    this.missed.set(topic, [...(this.missed.get(topic) ?? []), detail]);
  }
  list(accepted) {
    const widest = (item) => Math.max(...[...item.where].map((w) => parseInt(w, 10) || 0));
    return [...this.items.values()]
      .filter((item) => Boolean(item.accepted) === accepted)
      .sort((a, b) => b.others.size - a.others.size || widest(b) - widest(a) || (a.selector < b.selector ? -1 : 1));
  }
  // Parts run side by side, so the notes are put in a fixed order here.
  notes(map) {
    return [...map]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(
        ([topic, details]) =>
          `${topic}${details.some(Boolean) ? `: ${details.sort((a, b) => parseInt(b.match(/\d+/g)?.at(-1) ?? 0, 10) - parseInt(a.match(/\d+/g)?.at(-1) ?? 0, 10)).join(', ')}` : ''}`,
      );
  }
}

// ---------- the parts of a check ----------

async function open(page, url, wait) {
  const { status, complete, quiet } = await page.goto(url);
  if (status >= 400) throw new CannotCheck(`The server answered with status ${status}.`);
  if (wait) {
    let found = 0;
    for (let i = 0; i < 75 && !found; i += 1) {
      found = await page.call('count', wait);
      if (!found) await sleep(200);
    }
    if (!found) throw new CannotCheck(`"${wait}" did not appear within 15 seconds.`);
  }
  let state = await page.call('state');
  for (let i = 0; i < 20 && !state.text && !state.media; i += 1) {
    await sleep(250);
    state = await page.call('state');
  }
  if (!/html|svg/.test(state.type)) throw new CannotCheck(`This is ${state.type}, not a page.`);
  if (state.overlay) throw new CannotCheck('The dev server shows an error over the page.');
  if (!state.text && !state.media) throw new CannotCheck('The page is empty: no text, picture or control after 5 seconds.');
  return { ...state, status, complete, quiet: quiet || Boolean(wait) };
}

// Compares each text with the pixels really painted behind it. The text itself is hidden in the picture.
function judgeText(text, lines, image) {
  const fill = judgePaint(text, lines, image);
  if (!text.outline || fill.result === 'pass') return fill;
  const outline = judgePaint({ ...text, color: text.outline, inner: null }, lines, image);
  return outline.result === 'pass' ? outline : fill;
}

function judgePaint(text, lines, image) {
  const need = textNeed(text.size, text.weight);
  const color = parse(text.color);
  if (text.unknown || !color || color.a === 0) return { result: 'unclear' };
  const counts = new Map();
  let total = 0;
  for (const [x, y, w, h] of lines) {
    for (let i = 0; i <= 24; i += 1)
      for (let j = 0; j <= 4; j += 1) {
        const at =
          (Math.min(image.height - 1, y + Math.round((h * j) / 4)) * image.width +
            Math.min(image.width - 1, x + Math.round((w * i) / 24))) *
          4;
        const key = image.data.readUIntBE(at, 3);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        total += 1;
      }
  }
  const inner = text.inner && parse(text.inner);
  const measure = (key) => {
    const back = { r: (key >> 16) / 255, g: ((key >> 8) & 255) / 255, b: (key & 255) / 255 };
    const front = inner
      ? Object.fromEntries(
          ['r', 'g', 'b'].map((k) => [k, Math.min(1, Math.max(0, back[k] + text.opacity * color.a * (color[k] - inner[k])))]),
        )
      : over({ ...color, a: color.a * text.opacity }, back);
    return { value: ratio(front, back), front: toHex(front), back: toHex(back) };
  };
  const [[common, share]] = [...counts].sort((a, b) => b[1] - a[1]);
  if (share / total >= 0.85) {
    const m = measure(common);
    return { result: m.value >= need ? 'pass' : 'fail', need, ...m };
  }
  const all = [...counts.keys()].map(measure).sort((a, b) => a.value - b.value);
  if (all[0].value >= need) return { result: 'pass' };
  const best = all.at(-1);
  return best.value < need ? { result: 'fail', need, ...best, varied: true } : { result: 'unclear' };
}

// Goes down the page screen by screen: text against its background, and targets where they can really be hit.
async function walkDown(page, report, width, want, dark = false) {
  const where = dark ? `${width} dark` : `${width}`;
  await page.unzoom();
  await page.call('look', 'still', true);
  const { texts, decorative } = await page.call('readTexts');
  if (want('tiny-text') && !dark)
    for (const t of await page.call('tinyTexts')) report.add('tiny-text', where, { ...t, measured: `${t.size}px` });
  const targets = (want('small-target') || want('lone-icon')) && !dark ? await page.call('readTargets') : 0;
  const contrast = want('contrast');
  if (contrast) await page.call('look', 'noText', true);
  const { height, view, screenWidth } = await page.call('extent');
  await page.showWholeWidth(width, screenWidth);
  const unclear = [];
  let [measured, retries] = [0, 0];
  for (let y = 0; contrast || targets; y += view * 0.7) {
    await page.call('scrollTo', y);
    await page.frames();
    if (targets)
      for (const t of (await page.call('smallTargetsInView')).filter(() => want('small-target')))
        report.add('small-target', where, { ...t, measured: `${t.width}x${t.height}px, ${t.near} is ${t.distance}px from its center` });
    const lines = contrast ? await page.call('linesInView') : [];
    if (lines.length) {
      const image = decode(await page.shot());
      const zoom = image.width / screenWidth;
      const moved = await page.call(
        'movedTexts',
        lines.map((l) => l.index),
      );
      const failed = [];
      for (const { index, lines: boxes } of lines.filter((l) => !moved.includes(l.index))) {
        const verdict = judgeText(
          texts[index],
          boxes.map((box) => box.map((n) => Math.round(n * zoom))),
          image,
        );
        measured += 1;
        if (verdict.result === 'fail') failed.push([index, verdict]);
        else if (verdict.result === 'unclear') unclear.push(index);
      }
      const info = failed.length
        ? await page.call(
            'textInfo',
            failed.map(([index]) => index),
          )
        : [];
      failed.forEach(([index, v], i) => {
        const { size, weight, placeholder } = texts[index];
        const pair = `${v.front} on ${v.back}`;
        report.add('contrast', where, {
          ...info[i],
          group: `${pair}${v.need}`,
          measured: `${showRatio(v.value)} (needs ${v.need})  ${pair}${v.varied ? ' at best' : ''}, ${Math.round(size * 10) / 10}px/${weight}${placeholder ? ', placeholder' : ''}`,
        });
      });
      if (moved.length && retries < 5) {
        retries += 1;
        y -= view * 0.7;
        continue;
      }
    }
    if (y + view >= Math.min(height, HEIGHT_LIMIT)) break;
  }
  if (contrast) {
    report.did('contrast', `${measured} texts at ${where}`);
    const behind = await page.call('coveredTexts', HEIGHT_LIMIT);
    if (behind.layer)
      report.skip(
        `the page behind a popup at ${where}`,
        `${behind.layer.selector} covers it, so ${behind.count} texts and the targets there were not measured. Close it in the page, or start signed in with it closed (--storage)`,
      );
    else if (behind.count)
      report.skip(
        'contrast of covered or moving texts',
        `${behind.count} at ${where}, such as ${behind.example.kind} "${behind.example.text}"`,
      );
    if (unclear.length)
      report.skip(
        'contrast over a picture, gradient or blend, look yourself',
        `${(await page.call('textInfo', unclear.slice(0, 3))).map((t) => `${t.kind} "${t.text}"`).join(', ')}${unclear.length > 3 ? ` and ${unclear.length - 3} more` : ''} at ${where}`,
      );
    if (decorative && !dark) report.skip('contrast of texts marked decorative (aria-hidden or role=img)', `${decorative} at ${where}`);
    await page.call('look', 'noText', false);
  }
  if (targets && want('lone-icon'))
    for (const t of await page.call('loneIcons')) report.add('lone-icon', where, { ...t, measured: `${t.width}x${t.height}px` });
  if (height > HEIGHT_LIMIT && !dark) report.skip(`the page below ${HEIGHT_LIMIT}px`, `it is ${height}px tall at ${where}`);
  await page.call('look', 'still', false);
  await page.call('scrollTo', 0);
}

async function takeShots(page, report, dir, name, width) {
  await page.unzoom();
  const { page: scrolls, height, view, screen } = await page.call('extent');
  const mobile = width < 700;
  // In an app shell only an inner box scrolls: make the window taller until all of it fits.
  if (!scrolls) {
    await page.viewport(width, Math.min(HEIGHT_LIMIT, screen + height - view), mobile);
    await sleep(150);
  }
  const tall = scrolls ? Math.min(height, HEIGHT_LIMIT) : Math.min(HEIGHT_LIMIT, screen + height - view);
  const image = decode(await page.shot({ x: 0, y: 0, width, height: tall, beyond: scrolls }));
  if (!scrolls) await page.viewport(width, screen, mobile);
  sheets(image, mobile ? { pieceHeight: 1400, columns: 4 } : { pieceHeight: 1600, columns: 1 }).forEach((sheet, i, all) => {
    const file = join(dir, `${name}${all.length > 1 ? `-${i + 1}` : ''}.png`);
    writeFileSync(file, encode(sheet));
    report.shots.push(file);
  });
}

async function closeLook(page, report, width, want) {
  if (want('viewport') && width < 700) {
    const meta = await page.call('viewportMeta');
    if (meta.layoutWidth > width + 1)
      report.add('viewport', width, {
        selector: 'meta[name=viewport]',
        measured: `lays out at ${meta.layoutWidth}px on a ${width}px phone`,
      });
    if (meta.zoomBlocked)
      report.add('viewport', width, { selector: 'meta[name=viewport]', group: 'zoom', measured: `blocks zoom: ${meta.content}` });
  }
  if (want('small-field') && width < 700)
    for (const f of await page.call('smallFields')) report.add('small-field', width, { ...f, measured: `${f.size}px` });
  if (want('image-size'))
    for (const i of await page.call('unsizedImages'))
      report.add('image-size', width, { ...i, measured: `content below moves ${i.jump}px when it arrives` });
  await walkDown(page, report, width, want);
  for (const { rule, ...habit } of await page.call('habits')) if (want(rule)) report.add(rule, width, { ...habit, group: habit.kind });
  if (want('cut-text'))
    for (const c of await page.call('cutTexts'))
      report.add('cut-text', width, {
        ...c,
        measured: `${c.cut}${c.inTitle ? ', full text only in a title (no touch, no keyboard)' : ''}`,
      });
}

async function names(page, report, width) {
  const roles = new Set([
    'button',
    'link',
    'textbox',
    'searchbox',
    'combobox',
    'checkbox',
    'radio',
    'switch',
    'tab',
    'menuitem',
    'slider',
    'spinbutton',
  ]);
  const { nodes } = await page.send('Accessibility.getFullAXTree');
  const controls = nodes.filter((n) => !n.ignored && roles.has(n.role?.value));
  for (const node of controls.filter((n) => !n.name?.value?.trim())) {
    const el = await page.callOnNode(node.backendDOMNodeId, 'describe').catch(() => null);
    if (el) report.add('no-name', width, { ...el, measured: `${node.role.value}, name is empty` });
  }
  report.did('names', `${controls.length} controls at ${width}`);
}

const differs = (a, b, i) =>
  Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 30;

async function keyboard(page, report, width, want) {
  await page.call('look', 'still', true);
  await page.call('scrollTo', 0);
  const total = await page.call('readStops');
  let [repeats, last, stuck, caretOnly] = [0, null, null, 0];
  for (let i = 0; i < Math.min(total * 2, TAB_LIMIT); i += 1) {
    await page.press('Tab', 9);
    let now = await page.call('focusNow');
    if (!now) break; // past the last stop
    repeats = now.selector === last ? repeats + 1 : 0;
    last = now.selector;
    if (now.again && !now.first && repeats !== 1) {
      await page.press('Escape', 27);
      await page.press('Tab', 9);
      const after = await page.call('focusNow');
      if (!after || !after.again) {
        now = after;
        repeats = 0;
        if (!now) break;
        last = now.selector;
      } else {
        stuck = now;
        break;
      }
    } else if (now.again && now.first) break; // came round
    if (now.again || now.index < 0) continue;
    if (now.changed && !now.hidden) continue;
    // Styles look the same, so compare pictures with and without focus.
    let visible = false;
    if (now.region.width > 0 && now.region.height > 0) {
      const focused = decode(await page.shot(now.region));
      await page.call('unfocus');
      await page.frames();
      const plain = decode(await page.shot(now.region));
      await page.call('focusStop', now.index);
      let changed = 0;
      for (let at = 0; at < focused.data.length; at += 4) if (differs(focused, plain, at)) changed += 1;
      visible = changed > 12;
    }
    if (visible) continue;
    if (now.field && !now.hidden) caretOnly += 1;
    else if (want('focus'))
      report.add('focus', width, {
        ...now,
        measured: now.hidden ? 'focus goes to something that is not on the screen' : 'nothing changes on focus',
      });
  }
  const end = await page.call('unvisited');
  if (stuck && want('focus-trap'))
    report.add('focus-trap', width, { ...stuck, measured: `Tab and Escape stay here; ${end.left} later controls cannot be reached` });
  report.did(
    'keyboard',
    `Tab through ${end.visited} of ${end.total} stops at ${width}${caretOnly ? ` (${caretOnly} fields show focus only by the text cursor)` : ''}`,
  );
  if (end.left && !stuck)
    report.skip(
      'keyboard',
      `${end.left} more visible stops${end.dialog ? ' behind an open dialog' : end.visited >= TAB_LIMIT - 5 ? `, the script stops after ${TAB_LIMIT}` : ' that Tab did not reach, check why'}`,
    );
  await page.call('unfocus');
  await page.call('look', 'still', false);
}

async function darkTheme(page, report, dir, width, want, shoot) {
  const light = await page.call('themeMark');
  await page.media({ 'prefers-color-scheme': 'dark' });
  await sleep(400);
  if (light === (await page.call('themeMark'))) report.skip('dark theme', 'the page does not follow the system setting');
  else {
    await walkDown(page, report, width, want, true);
    if (shoot) await takeShots(page, report, dir, `${width}-dark`, width);
  }
  await page.media();
}

async function lessMotion(page, report, width) {
  await sleep(1200); // entrances may finish
  const moving = await page.call('moving');
  for (const m of moving.filter((m) => !m.progress)) report.add('reduced-motion', width, { ...m, measured: m.how });
  const pictures = [];
  for (let i = 0; i < 3; i += 1) {
    pictures.push(decode(await page.shot()));
    await sleep(350);
  }
  const [a, b, c] = pictures;
  const cells = [];
  for (let y = 12; y < a.height; y += 24)
    for (let x = 12; x < a.width; x += 24) {
      const hit = (p, q) => {
        for (let j = -10; j <= 10; j += 4)
          for (let i = -10; i <= 10; i += 4) if (differs(p, q, ((y + j) * a.width + x + i) * 4)) return true;
        return false;
      };
      if (
        hit(a, b) &&
        hit(b, c) &&
        !moving.some((m) => m.box && x > m.box[0] - 12 && x < m.box[2] + 12 && y > m.box[1] - 12 && y < m.box[3] + 12)
      )
        cells.push([x, y]);
    }
  for (let i = 0; i < Math.min(5, cells.length); i += 1) {
    const el = await page.call('elementAt', ...cells[Math.floor((i * cells.length) / Math.min(5, cells.length))]);
    if (el) report.add('reduced-motion', width, { ...el, measured: 'keeps changing on the screen (drawn by a script)' });
  }
  report.did('reduced motion', `first screen at ${width}`);
}

async function sweep(page, report) {
  await page.send('CSS.enable');
  const { medias } = await page.send('CSS.getMediaQueries');
  await page.send('CSS.disable');
  const breaks = new Set();
  for (const { text } of medias)
    for (const part of text.split(/\band\b|,|\bor\b/)) {
      if (!/width/.test(part) || /height|device/.test(part)) continue;
      for (const [, n, unit] of part.matchAll(/([\d.]+)(px|r?em)/g)) {
        const at = Math.ceil(Number(n) * (unit === 'px' ? 1 : 16));
        for (const w of [at - 1, at, ...(/max|<=/.test(part) ? [at + 1] : [])]) if (w >= 320 && w <= 1920) breaks.add(w);
      }
    }
  const widths = [...new Set([...Array.from({ length: 81 }, (_, i) => 320 + i * 20), ...breaks])].sort((a, b) => a - b);
  const results = new Map();
  const probe = async (w) => {
    if (!results.has(w)) {
      await page.viewport(w, 900);
      await page.frames();
      let found = await page.call('overflow');
      if (found) {
        await sleep(60);
        found = await page.call('overflow');
      } // scripts may still be resizing things
      results.set(w, found);
    }
    return results.get(w);
  };
  for (const w of widths) await probe(w);
  // Find the exact pixel where each failing range starts and ends.
  for (let i = 1; i < widths.length; i += 1) {
    let [lo, hi] = [widths[i - 1], widths[i]];
    const first = Boolean(results.get(lo));
    if (first === Boolean(results.get(hi))) continue;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (Boolean(await probe(mid)) === first) lo = mid;
      else hi = mid;
    }
  }
  const ranges = [];
  let open = null;
  for (const [w, found] of [...results].sort((a, b) => a[0] - b[0])) {
    if (!found) {
      open = null;
      continue;
    }
    if (!open) ranges.push((open = { from: w, to: w, worst: found, at: w }));
    open.to = w;
    if (found.by > open.worst.by) Object.assign(open, { worst: found, at: w });
  }
  for (const { from, to, worst, at } of ranges) {
    const range = from === to ? `${from}` : `${from}-${to}`;
    report.add('overflow', range, {
      ...worst,
      group: range,
      measured: worst.hidden
        ? `${worst.by}px cut off at ${at}, because the page hides sideways overflow`
        : `${worst.by}px too wide at ${at}; this element is ${worst.width ?? '?'}px wide${worst.more ? `, ${worst.more} more stick out` : ''}`,
    });
  }
  report.did(
    'page width',
    `${results.size} widths from 320 to 1920${breaks.size ? ', with both sides of each breakpoint' : ' (no breakpoints in the styles)'}`,
  );
}

async function slowLoad(page, report, url, width, wait) {
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.intercept({ delays: DELAYS });
  await open(page, url, wait);
  await sleep(300);
  await page.call('settle', HEIGHT_LIMIT, 120);
  const shifts = await page.call('shifts');
  page.delays = {};
  // Shifts add up inside windows of at most 5 seconds without a 1 second gap; the worst window is the score.
  let [worst, sum, start, last] = [0, 0, -Infinity, -Infinity];
  let [group, best] = [[], []];
  for (const s of shifts) {
    if (s.at - last > 1000 || s.at - start > 5000) {
      [sum, start, group] = [0, s.at, []];
    }
    sum += s.value;
    last = s.at;
    group.push(s);
    if (sum > worst) {
      worst = sum;
      best = [...group];
    }
  }
  const top = best
    .sort((a, b) => b.value - a.value)
    .filter((s, i) => !i || s.value > worst / 10)
    .slice(0, 3);
  if (worst > 0.1)
    for (const s of top)
      report.add('layout-shift', width, {
        ...s,
        measured: `total ${worst.toFixed(2)}; this one adds ${s.value.toFixed(2)}${s.y || s.x ? `, moved ${s.y ? `${Math.abs(s.y)}px ${s.y > 0 ? 'down' : 'up'}` : `${Math.abs(s.x)}px sideways`}` : ', grew'}`,
      });
  report.did(
    'jumps in a slowed load and scroll',
    `${worst.toFixed(2)} in total at ${width}${worst <= 0.1 && top[0]?.value > 0.01 ? `, most from ${top[0].selector}` : ''}`,
  );
}

// ---------- one page ----------

async function checkPage(browser, url, options) {
  const { want, widths, dir, allow, wait } = options;
  const report = new Report(url, allow);
  const script = `${readFileSync(new URL('./lib/in-page.js', import.meta.url), 'utf8')}\n__vibe.allowOnly(${JSON.stringify(allow.map((a) => a.selector))});`;
  const any = (...rules) => rules.some(want);
  const timed = async (name, job) => {
    const start = Date.now();
    const value = await job();
    report.times[name] = (report.times[name] ?? 0) + Date.now() - start;
    return value;
  };
  const tab = async (width, job) => {
    const page = await browser.newPage(script);
    try {
      if (isLocal(url)) await page.send('Security.setIgnoreCertificateErrors', { ignore: true });
      await signIn(page, { ...options, url });
      await page.viewport(width, width < 700 ? 844 : 900, width < 700);
      await job(page);
    } finally {
      await page.close();
    }
  };
  const main = widths[0];

  const normal = (width) =>
    tab(width, async (page) => {
      const state = await timed('load', () => open(page, url, wait));
      if (width === main) {
        Object.assign(report, { status: state.status, title: plain(state.title) });
        if (!samePage(state.url, url)) report.movedTo = state.url;
        if (!state.complete) report.skip('files that were still loading after 30 seconds');
        else if (!state.quiet)
          report.skip('data that was still loading when the checks began', 'name a part of the finished page with --wait');
        if (state.frames) report.skip(`the inside of ${state.frames} iframe(s)`);
        if (state.canvases) report.skip(`what ${state.canvases} canvas(es) draw`);
      }
      await timed('scroll through', () => page.call('settle', HEIGHT_LIMIT));
      if (want('request'))
        for (const { url: at, why } of page.requestsFailed) report.add('request', 'load', { measured: `${why}  ${showUrl(at)}` });
      if (want('console'))
        for (const text of page.consoleErrors)
          report.add('console', 'load', { measured: text.replace(/https?:\/\/[^\s)'"]+/g, showUrl).slice(0, 180) });
      if (options.shoot) await timed('pictures', () => takeShots(page, report, dir, `${width}`, width));
      await timed('close look', () => closeLook(page, report, width, want));
      if (want('no-name')) await timed('names', () => names(page, report, width));
      if (width !== main) return;
      if (want('contrast')) await timed('dark', () => darkTheme(page, report, dir, width, want, options.shoot));
      if (any('focus', 'focus-trap')) await timed('keyboard', () => keyboard(page, report, width, want));
    });
  const calm = () =>
    tab(main, async (page) => {
      const less = { 'prefers-reduced-motion': 'reduce' };
      await page.media(less);
      await timed('load', () => open(page, url, wait));
      if (want('reduced-motion')) await timed('motion', () => lessMotion(page, report, main));
      await timed('scroll through', () => page.call('settle', HEIGHT_LIMIT));
      if (want('forced-colors'))
        await timed('forced colors', async () => {
          const total = await page.call('readEdges');
          await page.media({ ...less, 'forced-colors': 'active' });
          for (const edge of await page.call('lostEdges'))
            report.add('forced-colors', main, { ...edge, group: edge.was, measured: edge.was });
          await page.media(less);
          report.did('forced colors', `${total} edges at ${main}`);
        });
      if (want('overflow')) await timed('sweep', () => sweep(page, report));
    });
  const slow = () => tab(widths.at(-1), (page) => timed('slow load', () => slowLoad(page, report, url, widths.at(-1), wait)));

  // The first look also proves that the page loads. The rest runs side by side.
  const CLOSE = [
    'viewport',
    'contrast',
    'tiny-text',
    'cut-text',
    'small-target',
    'small-field',
    'no-name',
    'image-size',
    'focus',
    'focus-trap',
    'console',
    'request',
    ...Object.keys(HABITS),
  ];
  const lanes = [
    () => normal(main),
    async () => {
      if (any('reduced-motion', 'forced-colors', 'overflow')) await calm();
    },
    async () => {
      if (any(...CLOSE) || options.shoot) for (const width of widths.slice(1)) await normal(width);
      if (want('layout-shift')) await slow();
    },
  ];
  const failed = (await Promise.allSettled(lanes.map((lane) => lane()))).filter((r) => r.status === 'rejected').map((r) => r.reason);
  if (failed.length) throw failed.find((e) => e instanceof CannotCheck) ?? failed[0];
  return report;
}

// ---------- output ----------

// Long paths are cut to their last two steps; --json has them in full.
const short = (path) => (path.length > 90 && path.includes(' > ') ? `… > ${path.split(' > ').slice(-2).join(' > ')}` : path);

function print(report, only) {
  const found = report.list(false);
  console.log(
    `${showUrl(report.url)}  ${report.status ? `status ${report.status}, ` : ''}"${report.title}", ${(report.ms / 1000).toFixed(1)}s`,
  );
  if (report.movedTo) console.log(`REDIRECTED: this checked ${showUrl(report.movedTo)}, not the page you asked for.`);
  const habits = found.filter((item) => HABITS[item.rule]);
  let announced = false;
  for (const [rule, [what, need, reference]] of Object.entries(RULES)) {
    const items = found.filter((item) => item.rule === rule);
    if (!items.length) continue;
    if (HABITS[rule] && !announced)
      announced = !console.log('\nLook again. Habits of a first draft, not faults: keep one that has a reason.');
    console.log(`\n${rule} (${items.length}): ${what}. Needs: ${need}. See ${reference}.`);
    for (const item of items.slice(0, SHOWN_PER_RULE))
      console.log(
        `  ${[...item.where].sort((a, b) => parseInt(b, 10) - parseInt(a, 10)).join(', ')}  ${item.selector ? `${short(item.selector)}${item.text ? ` "${item.text}"` : ''}  ` : ''}${item.measured}${item.others.size ? `  +${item.others.size} more like it` : ''}`,
      );
    if (items.length > SHOWN_PER_RULE) console.log(`  ${items.length - SHOWN_PER_RULE} more; use --json to list all`);
  }
  if (found.length === habits.length) console.log(`\n${habits.length ? 'No faults' : 'Nothing'} found by these checks.`);
  const accepted = report.list(true);
  if (accepted.length)
    console.log(
      `\nAccepted (${accepted.length}):\n${accepted.map((i) => `  ${i.rule}  ${i.selector || i.measured}  reason: ${i.accepted}`).join('\n')}`,
    );
  console.log(`\nChecked: ${report.notes(report.checked).join('; ')}.`);
  if (only)
    report.skip(
      `rules left out by --only: ${Object.keys(RULES)
        .filter((r) => !only.has(r))
        .join(', ')}`,
    );
  console.log(
    `Not checked: ${[...report.notes(report.missed), 'hover, menus, dialogs and anything behind a click; other states and data; a real phone; how it sounds in a screen reader; if it looks good'].join('; ')}.`,
  );
  if (report.shots.length)
    console.log(
      `Pictures (open them, these checks do not judge looks): ${dirname(report.shots[0])}\n  ${report.shots
        .map((f) => basename(f))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
        .join('  ')}`,
    );
}

function readAllow(file) {
  if (!file) return [];
  let list;
  try {
    list = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new CannotCheck(`Could not read --allow ${file}: ${error.message}`);
  }
  for (const entry of list)
    if (!RULES[entry.rule] || !entry.selector || !entry.reason)
      throw new CannotCheck(`Each entry in ${file} needs a known rule, a selector and a reason. Wrong: ${JSON.stringify(entry)}`);
  return list;
}

async function main() {
  const text = { type: 'string' };
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: text,
      widths: { ...text, default: '390,1440' },
      shots: text,
      wait: text,
      header: { ...text, multiple: true },
      storage: text,
      allow: text,
      browser: text,
      'no-sandbox': { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help || !positionals.length) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  const only = values.only && new Set(values.only.split(',').map((r) => r.trim()));
  for (const rule of only || []) if (!RULES[rule]) throw new CannotCheck(`Unknown rule "${rule}". Rules: ${Object.keys(RULES).join(', ')}`);
  const widths = [...new Set(values.widths.split(',').map(Number))].sort((a, b) => b - a);
  if (widths.some((w) => !(w >= 200 && w <= 3840))) throw new CannotCheck('--widths takes numbers from 200 to 3840, separated by commas.');
  const allow = readAllow(values.allow);
  const urls = positionals.map(toUrl);
  const root = resolve(values.shots ?? join(tmpdir(), 'vibe-ui-look', new Date().toISOString().slice(0, 19).replace(/\D/g, '')));

  const browser = await launch({ path: values.browser, noSandbox: values['no-sandbox'] });
  const output = [];
  let code = 0;
  try {
    for (const [i, url] of urls.entries()) {
      const start = Date.now();
      const { host, pathname } = new URL(url);
      const dir = join(
        root,
        `${urls.length > 1 ? `${i + 1}-` : ''}${(host || 'file') + pathname.split('/').slice(-2).join('-')}`
          .replace(/[^\w.-]+/g, '-')
          .replace(/-+$/, '')
          .slice(0, 60),
      );
      const shoot = !only || Boolean(values.shots);
      if (shoot) mkdirSync(dir, { recursive: true });
      if (i && !values.json) console.log(`\n${'='.repeat(60)}\n`);
      try {
        const report = await checkPage(browser, url, {
          ...values,
          header: values.header,
          want: (rule) => !only || only.has(rule),
          widths,
          dir,
          allow,
          shoot,
        });
        report.ms = Date.now() - start;
        if (report.list(false).some((item) => !HABITS[item.rule])) code = Math.max(code, 1);
        if (report.movedTo) code = 2; // another page was checked, such as a login page
        if (values.json)
          output.push({
            url: showUrl(url),
            status: report.status,
            title: report.title,
            ms: report.ms,
            times: report.times,
            movedTo: report.movedTo && showUrl(report.movedTo),
            findings: [...report.items.values()].map((item) => ({
              ...item,
              where: [...item.where],
              others: [...item.others],
              needed: RULES[item.rule][1],
              reference: RULES[item.rule][2],
            })),
            checked: report.notes(report.checked),
            notChecked: report.notes(report.missed),
            shots: report.shots,
          });
        else print(report, only);
      } catch (error) {
        code = 2;
        const why = error instanceof CannotCheck ? error.message : `The check broke: ${error.message}`;
        if (process.env.DEBUG) console.error(error);
        if (values.json) output.push({ url: showUrl(url), couldNotCheck: why });
        else console.log(`${showUrl(url)}\nCOULD NOT CHECK: ${why} This is not a pass.`);
      }
    }
  } finally {
    await browser.close();
  }
  const unused = allow.filter((a) => !a.used);
  if (values.json) console.log(JSON.stringify(output, null, 2));
  else if (unused.length) console.log(`\nExceptions that matched nothing: ${unused.map((a) => `${a.rule} ${a.selector}`).join('; ')}`);
  return code;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(`Could not check: ${error.message}`);
    if (process.env.DEBUG) console.error(error);
    process.exitCode = 2;
  },
);
