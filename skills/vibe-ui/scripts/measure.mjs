#!/usr/bin/env node
// Measures how a live page is styled, by use: type by characters, color by painted area, the rest by count.
// The idea of weighing styles by use comes from extract-taste by Julien Thibeaut (ibelick), MIT License.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CannotCheck, isLocal, launch, samePage, showUrl, signIn, sleep, toUrl } from './lib/browser.mjs';
import { parse, showOklch, toHex } from './lib/color.mjs';
import { decode } from './lib/png.mjs';

const USAGE = `Usage: node measure.mjs <url or file.html> [--width 1440] [--out <file>] [--json] [--wait <selector>] [--header "Name: env:VARIABLE"] [--storage <file>] [--browser <path>]
  Prints Markdown: type styles, colors, radius, borders, shadows, spacing, widths, motion. Exit 2 when the page could not be measured.
  Numbers describe one page at one width. Copy the decisions, never the fonts, logos, pictures or text.`;
const HEIGHT_LIMIT = 12_000;

// Runs in the page. Returns plain lists of [value, weight, example].
function tally() {
  const maps = Object.fromEntries(
    ['type', 'ink', 'radius', 'border', 'shadow', 'space', 'maxWidth', 'motion', 'curve', 'animation', 'gradient'].map((k) => [
      k,
      new Map(),
    ]),
  );
  const add = (name, value, weight, example = '') => {
    const known = maps[name].get(value) ?? [value, 0, example];
    known[1] += weight;
    maps[name].set(value, known);
  };
  const clear = (c) => /^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(c);
  const lines = (text) => text.replace(/\s+/g, ' ').trim();
  const first = (list) => list.split(/,(?![^(]*\))/).map((s) => s.trim());
  const nodes = [...document.body.querySelectorAll('*')].filter(
    (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 1,
  );
  for (const el of nodes) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const name = el.localName;
    const words = lines(
      [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.data)
        .join(' '),
    );
    if (words && !el.ownerSVGElement) {
      const size = parseFloat(cs.fontSize);
      const leading = cs.lineHeight === 'normal' ? 'normal' : (parseFloat(cs.lineHeight) / size).toFixed(2);
      const spacing =
        cs.letterSpacing === 'normal' || !parseFloat(cs.letterSpacing) ? '0' : `${(parseFloat(cs.letterSpacing) / size).toFixed(3)}em`;
      add(
        'type',
        [
          first(cs.fontFamily)[0].replace(/["']/g, ''),
          `${Math.round(size * 10) / 10}px`,
          cs.fontWeight,
          leading,
          spacing,
          cs.textTransform === 'none' ? '' : cs.textTransform,
        ].join('|'),
        words.length,
        words.slice(0, 40),
      );
      add('ink', cs.webkitTextFillColor, words.length, name);
    }
    if (el.ownerSVGElement) continue;
    if (parseFloat(cs.borderTopLeftRadius))
      add(
        'radius',
        parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 - 0.5 ? 'full (pill or circle)' : cs.borderTopLeftRadius,
        1,
        name,
      );
    const side = ['Top', 'Bottom', 'Left', 'Right'].find(
      (s) => cs[`border${s}Style`] !== 'none' && parseFloat(cs[`border${s}Width`]) && !clear(cs[`border${s}Color`]),
    );
    if (side) add('border', `${cs[`border${side}Width`]} ${cs[`border${side}Color`]}`, 1, name);
    const shadow = first(cs.boxShadow)
      .filter((s) => s !== 'none' && !/rgba\([^)]*, 0\)|\/ 0\)/.test(s))
      .join(', ');
    if (shadow) add('shadow', shadow, 1, name);
    for (const p of ['paddingTop', 'paddingLeft', 'rowGap', 'columnGap', 'marginTop', 'marginBottom']) {
      const v = Math.round(parseFloat(cs[p]));
      if (v > 0 && v <= 400) add('space', v, 1, p);
    }
    if (/px$/.test(cs.maxWidth) && r.width > 200) add('maxWidth', cs.maxWidth, 1, words ? 'text' : name);
    const times = first(cs.transitionDuration);
    if (times.some((t) => parseFloat(t) > 0)) {
      add(
        'motion',
        `${Math.round(Math.max(...times.map(parseFloat)) * 1000)}ms ${[...new Set(first(cs.transitionProperty))]
          .filter((p) => !p.startsWith('--'))
          .slice(0, 4)
          .join(', ')}`,
        1,
        name,
      );
      add('curve', first(cs.transitionTimingFunction)[0], 1, name);
    }
    if (cs.animationName !== 'none')
      add(
        'animation',
        `${cs.animationName} ${cs.animationDuration} ${first(cs.animationTimingFunction)[0]} ${cs.animationIterationCount === 'infinite' ? 'infinite' : ''}`.trim(),
        1,
        name,
      );
    if (/gradient/.test(cs.backgroundImage)) add('gradient', cs.backgroundImage.slice(0, 160), Math.round(r.width * r.height), name);
  }
  // A paragraph's line length, in real characters.
  const measures = [...document.querySelectorAll('p')]
    .filter((p) => p.innerText.length > 150 && p.getBoundingClientRect().height > 40)
    .map((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return Math.round(p.innerText.length / new Set([...range.getClientRects()].map((q) => Math.round(q.top / 8))).size);
    })
    .sort((a, b) => a - b);
  return {
    ...Object.fromEntries(Object.entries(maps).map(([k, m]) => [k, [...m.values()].sort((a, b) => b[1] - a[1])])),
    charactersPerLine: measures[Math.floor(measures.length / 2)] ?? null,
    elements: nodes.length,
    fonts: [
      ...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/["']/g, '')} ${f.weight}`)),
    ].slice(0, 20),
    drawn: Math.round(
      nodes
        .filter((el) => /^(canvas|video|iframe)$/.test(el.localName))
        .reduce((sum, el) => sum + el.getBoundingClientRect().width * el.getBoundingClientRect().height, 0),
    ),
  };
}
// Cookie bars cover the page and are not its style. They are hidden, never accepted.
function hideConsent() {
  const bars = [...document.querySelectorAll('body *')].filter((el) => {
    const name = `${el.id} ${el.getAttribute('class')} ${el.getAttribute('aria-label')}`;
    const named = /(cookie|consent|gdpr)[\w-]*(banner|bar|notice|message|popup|modal)/i.test(name);
    return (
      (named ||
        (/fixed|sticky/.test(getComputedStyle(el).position) && /cookie|consent|gdpr/i.test(`${name} ${el.innerText?.slice(0, 400)}`))) &&
      !el.querySelector('h1, main')
    );
  });
  bars.forEach((el) => el.style.setProperty('display', 'none', 'important'));
  return bars.length;
}

const hex = (css) => {
  const c = parse(css);
  return c
    ? toHex(c) +
        (c.a < 1
          ? Math.round(c.a * 255)
              .toString(16)
              .padStart(2, '0')
          : '')
    : css;
};
const hexInside = (text) => text.replace(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)/g, (c) => hex(c));
// Merges entries that print the same, then keeps the common ones.
function top(list, count, show = (v) => v) {
  const merged = new Map();
  for (const [value, weight, example] of list) {
    const key = show(value);
    const known = merged.get(key) ?? { value: key, weight: 0, example };
    known.weight += weight;
    merged.set(key, known);
  }
  const total = [...merged.values()].reduce((sum, e) => sum + e.weight, 0) || 1;
  return [...merged.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, count)
    .map((e) => ({ ...e, share: Math.round((e.weight / total) * 100) }));
}

// Real painted area, counted in the picture: what is covered or see-through is counted as people see it.
function paintedColors(image) {
  const counts = new Map();
  let total = 0;
  for (let at = 0; at < image.data.length; at += 12) {
    const key = image.data.readUIntBE(at, 3);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    total += 1;
  }
  // Shades within 3 steps of a larger color (gradients, picture noise) are counted with it.
  const kept = [];
  for (const [key, n] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 400)) {
    const near = kept.find(([k]) => [16, 8, 0].every((shift) => Math.abs(((k >> shift) & 255) - ((key >> shift) & 255)) <= 3));
    if (near) near[1] += n;
    else kept.push([key, n]);
  }
  return kept
    .sort((a, b) => b[1] - a[1])
    .filter(([, n]) => n / total >= 0.002)
    .slice(0, 12)
    .map(([key, n]) => {
      const value = `#${key.toString(16).padStart(6, '0')}`;
      return { value, oklch: showOklch(parse(value)), share: Math.round((n / total) * 1000) / 10 };
    });
}

function markdown(d) {
  const section = (title, rows) => (rows.length ? `\n## ${title}\n${rows.join('\n')}` : '');
  const plain = (e) => `- ${e.value}  x${e.weight}`;
  return [
    `# ${d.title}\n${d.url}, ${d.width}px wide, ${d.height}px tall${d.height > HEIGHT_LIMIT ? ` (colors from the first ${HEIGHT_LIMIT}px)` : ''}. ${d.elements} visible elements. Light scheme.`,
    d.drawnShare > 15 ? `About ${d.drawnShare}% of the page is canvas, video or iframe. This cannot see inside them.\n` : '',
    section('Type, by characters', [
      '| share | size | weight | line height | spacing | family | example |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...d.type.map((t) => {
        const [family, size, weight, leading, spacing, upper] = t.value.split('|');
        return `| ${t.share}% | ${size} | ${weight} | ${leading} | ${spacing} | ${family}${upper ? `, ${upper}` : ''} | ${t.example.replace(/\|/g, '/')} |`;
      }),
    ]),
    `\n${d.charactersPerLine ? `Paragraph lines hold about ${d.charactersPerLine} characters. ` : ''}Fonts loaded: ${d.fonts.join(', ') || 'none, system fonts only'}.`,
    section(
      'Colors, by painted area',
      d.painted.map((c) => `- ${c.value}  ${c.share}%  ${c.oklch}`),
    ),
    section(
      'Text colors, by characters',
      d.ink.map((c) => `- ${c.value}  ${c.share}%`),
    ),
    section(
      'Gradients',
      d.gradient.map((g) => `- ${g.value}`),
    ),
    section(
      'Radius',
      d.radius.map((e) => `- ${e.value}  x${e.weight}  (${e.example})`),
    ),
    section('Borders', d.border.map(plain)),
    section(
      'Shadows',
      d.shadow.map((e) => `- ${e.value}  x${e.weight}  (${e.example})`),
    ),
    section('Spacing steps', [
      `${d.space.map((s) => `${s.value}px x${s.weight}`).join(', ')}`,
      `${d.onFour}% of uses are a multiple of 4px, ${d.onEight}% of 8px.`,
    ]),
    section('Max widths', d.maxWidth.map(plain)),
    section('Transitions', d.motion.map(plain)),
    section('Curves', d.curve.map(plain)),
    section('Animations', d.animation.map(plain)),
    '\nNot measured: hover and open states, other pages and widths, the dark theme, inside pictures. Look at the page too: numbers do not show composition.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function main() {
  const text = { type: 'string' };
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      width: { ...text, default: '1440' },
      out: text,
      wait: text,
      header: { ...text, multiple: true },
      storage: text,
      browser: text,
      'no-sandbox': { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help || positionals.length !== 1) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  const width = Number(values.width);
  if (!(width >= 200 && width <= 3840)) throw new CannotCheck('--width takes a number from 200 to 3840.');
  const url = toUrl(positionals[0]);
  const browser = await launch({ path: values.browser, noSandbox: values['no-sandbox'] });
  try {
    const page = await browser.newPage(
      `${readFileSync(new URL('./lib/in-page.js', import.meta.url), 'utf8')}\n__vibe.tally = ${tally}; __vibe.hideConsent = ${hideConsent};`,
    );
    if (isLocal(url)) await page.send('Security.setIgnoreCertificateErrors', { ignore: true });
    await signIn(page, { ...values, url });
    await page.viewport(width, width < 700 ? 844 : 900, width < 700);
    const { status } = await page.goto(url);
    if (status >= 400) throw new CannotCheck(`The server answered with status ${status}.`);
    for (let i = 0; values.wait && !(await page.call('count', values.wait)); i += 1) {
      if (i > 75) throw new CannotCheck(`"${values.wait}" did not appear within 15 seconds.`);
      await sleep(200);
    }
    const state = await page.call('state');
    if (!state.text && !state.media) throw new CannotCheck('The page is empty.');
    if (!samePage(state.url, url))
      throw new CannotCheck(`The server sent the browser to ${showUrl(state.url)}. Give that address if it is the page you want.`);
    await page.call('settle', HEIGHT_LIMIT);
    await page.call('hideConsent');
    const { height, page: scrolls } = await page.call('extent');
    const raw = await page.call('tally');
    const image = decode(await page.shot({ x: 0, y: 0, width, height: scrolls ? Math.min(height, HEIGHT_LIMIT) : 900, beyond: scrolls }));
    const uses = raw.space.reduce((sum, [, n]) => sum + n, 0) || 1;
    const onStep = (step) => Math.round((raw.space.filter(([v]) => v % step === 0).reduce((sum, [, n]) => sum + n, 0) / uses) * 100);
    const data = {
      title: state.title,
      url: showUrl(state.url),
      width,
      height,
      elements: raw.elements,
      fonts: raw.fonts,
      charactersPerLine: raw.charactersPerLine,
      drawnShare: Math.min(100, Math.round((raw.drawn / (width * height)) * 100)),
      type: top(raw.type, 14),
      painted: paintedColors(image),
      ink: top(raw.ink, 8, hex),
      gradient: top(raw.gradient, 4, hexInside),
      radius: top(raw.radius, 8),
      border: top(raw.border, 6, hexInside),
      shadow: top(raw.shadow, 6, hexInside),
      space: top(raw.space, 14),
      onFour: onStep(4),
      onEight: onStep(8),
      maxWidth: top(raw.maxWidth, 6),
      motion: top(raw.motion, 8),
      curve: top(raw.curve, 5),
      animation: top(raw.animation, 6),
    };
    const output = values.json ? JSON.stringify(data, null, 2) : markdown(data);
    if (values.out) {
      writeFileSync(values.out, output);
      console.log(`Written: ${values.out}`);
    } else console.log(output);
    return 0;
  } finally {
    await browser.close();
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(`Could not measure: ${error.message}`);
    process.exitCode = 2;
  },
);
