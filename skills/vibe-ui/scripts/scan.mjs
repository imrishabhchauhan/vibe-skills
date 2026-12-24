#!/usr/bin/env node
// Searches source files of any stack for interface traps. Few rules, each meant to be right when it speaks.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const STYLE = new Set(['.css', '.scss', '.less', '.pcss', '.postcss']);
const SCRIPT = new Set(['.jsx', '.tsx', '.js', '.ts', '.mjs', '.cjs', '.mts', '.cts', '.mdx', '.marko']);
const MARKUP = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.vue',
  '.svelte',
  '.astro',
  '.erb',
  '.php',
  '.twig',
  '.liquid',
  '.hbs',
  '.handlebars',
  '.mustache',
  '.ejs',
  '.njk',
  '.jinja',
  '.jinja2',
  '.j2',
  '.cshtml',
  '.razor',
  '.jsp',
  '.heex',
  '.eex',
  '.leex',
  '.gohtml',
  '.tmpl',
  '.templ',
]);
// Generated or outside code. Hidden folders are skipped too, except the few that hold interface code.
const HIDDEN_BUT_READ = new Set(['.storybook', '.vitepress', '.vuepress']);
const SKIPPED_FOLDERS = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  'coverage',
  'vendor',
  'storybook-static',
  'bower_components',
  '__pycache__',
  'venv',
  'target',
  'tmp',
]);
const MAX_BYTES = 1_000_000;

// ---------- reading a file ----------

const spaces = (text) => text.replace(/[^\n]/g, ' ');
const withoutComments = (text, ext) => {
  const styles = /^\.(css|scss|sass|less)$/.test(ext);
  // In code, "image/*" and 'src/**' are texts, not the start of a comment.
  const blocks = styles ? /\/\*[\s\S]*?\*\//g : /(?<![\w"'`.*-])\/\*[\s\S]*?\*\//g;
  const clean = text
    .replace(blocks, spaces)
    .replace(
      /<!--[\s\S]*?-->|\{\{!--[\s\S]*?--\}\}|\{\{--[\s\S]*?--\}\}|<%#[\s\S]*?%>|\{#(?!if|each|await|key|snippet)[\s\S]*?#\}/g,
      spaces,
    );
  return ext === '.css' ? clean : clean.replace(/^[ \t]*\/\/.*$/gm, spaces);
};

// Style rules with their nesting. Works for CSS, SCSS, Less and styles inside template strings.
function styleBlocks(text, offset = 0) {
  const blocks = [];
  const stack = [];
  let start = 0;
  const declare = (end) => {
    const part = text.slice(start, end);
    const m = part.match(/^\s*([a-z-]+)\s*:\s*([\s\S]+)$/i);
    if (m && stack.length)
      stack.at(-1).decls.push({ prop: m[1].toLowerCase(), value: m[2].trim().toLowerCase(), index: offset + start + part.search(/\S/) });
  };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"' || c === "'") {
      const end = text.indexOf(c, i + 1);
      if (end > 0 && !text.slice(i, end).includes('\n')) i = end;
    } else if (c === '#' && text[i + 1] === '{') i = Math.max(i, text.indexOf('}', i));
    else if (c === '(' && /url$/i.test(text.slice(i - 3, i))) i = Math.max(i, text.indexOf(')', i));
    else if (c === '{') {
      const selector = text.slice(start, i).replace(/\s+/g, ' ').trim();
      const block = {
        selector,
        path: [...stack.map((b) => b.selector), selector],
        decls: [],
        index: offset + start + Math.max(0, text.slice(start, i).search(/\S/)),
      };
      stack.push(block);
      blocks.push(block);
      start = i + 1;
    } else if (c === ';') {
      declare(i);
      start = i + 1;
    } else if (c === '}') {
      declare(i);
      stack.pop();
      start = i + 1;
    }
  }
  return blocks;
}

function findStyles(text, ext) {
  if (STYLE.has(ext)) return styleBlocks(text);
  const parts = [...text.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)]
    .filter((m) => !/sass|stylus/.test(m[1]))
    .map((m) => [m[2], m.index + m[0].indexOf('>') + 1]);
  if (SCRIPT.has(ext)) {
    for (const m of text.matchAll(
      /(?:\bstyled(?:\.\w+|\([^)]*\))(?:\.attrs\([\s\S]{0,300}?\))?|\bcss|\bcreateGlobalStyle|\bkeyframes)(?:<[^`]{0,200}>)?`((?:\\.|[^`\\])*)`/g,
    )) {
      const body = m[1].replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, (hole) => 'x'.repeat(hole.length));
      parts.push([`&{${body}}`, m.index + m[0].length - 1 - m[1].length - 2]);
    }
  }
  return parts.flatMap(([body, at]) => styleBlocks(body, at));
}

// Tags with their attributes. Knows that ">" inside quotes, braces and template code does not end a tag.
function findTags(text) {
  const tags = [];
  const jump = (i) => {
    for (const [open, close] of [
      ['<?', '?>'],
      ['<%', '%>'],
      ['{{', '}}'],
      ['{%', '%}'],
    ])
      if (text.startsWith(open, i)) {
        const end = text.indexOf(close, i + 2);
        if (end > 0) return end + 1;
      }
    return i;
  };
  const string = (i) => {
    const q = text[i];
    for (let j = i + 1; j < text.length; j += 1) {
      if (text[j] === '\\') j += 1;
      else if (text[j] === q) return j;
    }
    return i;
  };
  const braces = (i) => {
    let depth = 0;
    for (let j = i; j < text.length; j += 1) {
      const c = text[j];
      if (c === '"' || c === "'" || c === '`') j = string(j);
      else if (c === '{') depth += 1;
      else if (c === '}' && (depth -= 1) === 0) return j;
    }
    return text.length;
  };
  for (const m of text.matchAll(/<(\/?)([A-Za-z][\w.:-]*)(?=[\s/>])/g)) {
    const tag = { name: m[2], close: Boolean(m[1]), index: m.index, attrs: new Map(), selfClosing: false };
    let i = m.index + m[0].length;
    const limit = Math.min(text.length, i + 6000);
    while (i < limit && text[i] !== '>') {
      const skipped = jump(i);
      if (skipped !== i) {
        tag.attrs.set('{...}', '');
        i = skipped + 1;
        continue;
      }
      if (/\s/.test(text[i])) {
        i += 1;
        continue;
      }
      if (text[i] === '/') {
        tag.selfClosing = text[i + 1] === '>';
        i += 1;
        continue;
      }
      if (text[i] === '{') {
        const end = braces(i);
        tag.attrs.set('{...}', text.slice(i, end + 1));
        i = end + 1;
        continue;
      }
      const name = text.slice(i).match(/^[^\s=/>{]+/)?.[0];
      if (!name) {
        i += 1;
        continue;
      }
      i += name.length;
      const equals = text.slice(i, i + 20).match(/^\s*=\s*/)?.[0];
      if (!equals) {
        tag.attrs.set(name, '');
        continue;
      }
      i += equals.length;
      const from = i;
      if (text[i] === '"' || text[i] === "'") {
        const end = text.indexOf(text[i], i + 1);
        i = (end < 0 ? limit : end) + 1;
        tag.attrs.set(name, text.slice(from + 1, i - 1));
      } else if (text[i] === '{') {
        i = braces(i) + 1;
        tag.attrs.set(name, text.slice(from, i));
      } else {
        while (i < limit && !/[\s>]/.test(text[i])) i = jump(i) + 1;
        tag.attrs.set(name, text.slice(from, i));
      }
    }
    if (i >= limit) continue;
    tag.end = i + 1;
    tags.push(tag);
  }
  return tags;
}
const has = (tag, ...names) => names.some((n) => tag.attrs.has(n));
const get = (tag, ...names) => names.map((n) => tag.attrs.get(n)).find((v) => v !== undefined);
const spread = (tag) =>
  /\.\.\./.test(tag.attrs.get('{...}') ?? '') || tag.attrs.get('{...}') === '' || has(tag, 'v-bind', '$$props', '$$restProps');
// Class names, also out of code such as {cn("a", x && "b")}. Square brackets hold together: h-[calc(100vh-4rem)].
const words = (value = '') => value.match(/(?:\[[^\]\s]*\]|[^\s"'`{}(),])+/g) ?? [];
const classes = (tag) => words(get(tag, 'class', 'className', ':class', 'class:list') ?? '');

// Class lists: every class attribute, and in scripts every string, because classes often live in helpers such as cn() or cva().
function findClassLists(text, ext, tags) {
  if (!SCRIPT.has(ext))
    return tags.filter((t) => has(t, 'class', ':class', 'class:list')).map((t) => ({ index: t.index, list: classes(t), tag: t }));
  return [...text.matchAll(/"([^"\n]{3,2000})"|'([^'\n]{3,2000})'|`([^`]{3,2000})`/g)].map((m) => ({
    index: m.index,
    list: (m[1] ?? m[2] ?? m[3]).split(/\s+/).filter(Boolean),
  }));
}
function inside(tag, text, tags) {
  if (tag.selfClosing) return '';
  let depth = 0;
  for (const t of tags) {
    if (t.index <= tag.index || t.name !== tag.name) continue;
    if (!t.close && !t.selfClosing) depth += 1;
    else if (t.close && depth === 0) return text.slice(tag.end, t.index);
    else if (t.close) depth -= 1;
  }
  return null;
}

// ---------- rules ----------

const base = (name) =>
  name
    .split(/:(?![^[]*\])/)
    .at(-1)
    .replace(/^!|!$/g, '');
const prefix = (name) => name.slice(0, name.length - name.split(/:(?![^[]*\])/).at(-1).length);
const wide = (path) =>
  path.some((p) => /@media[^{]*(min-width|width\s*>)/.test(p) || /@include\s+(md|lg|xl|desktop|tablet|from|up|min)/i.test(p));
const lessMotion = (path) => path.some((p) => /prefers-reduced-motion/.test(p));
const SPINNER = /spin|load|pulse|skelet|shimmer|progress|blink|caret|cursor|typing/i;
const VISIBLE_ON_FOCUS = (d) =>
  (/^outline(-style|-color|-width)?$/.test(d.prop) && !/^(none|0)/.test(d.value)) ||
  (/^(box-shadow|border(-\w+)*|background(-\w+)?|text-decoration(-\w+)*)$/.test(d.prop) && d.value !== 'none');
const FIELD_TYPES = /^(checkbox|radio|hidden|submit|button|reset|range|color|file|image)$/;
const eachDecl = (file, visit) => {
  for (const block of file.styles) for (const decl of block.decls) visit(decl, block);
};
const eachClass = (file, visit) => {
  for (const list of file.classLists)
    for (const name of list.list) if (/^[\w!@[-][^\s;{}]*$/.test(name)) visit(base(name), prefix(name), list);
};

// id: [reference file, what is wrong, check(file, hit, project)]
const RULES = {
  'transition-all': [
    'motion',
    'animates every property, also layout and later additions: list the properties',
    (f, hit) => {
      eachDecl(f, (d) => {
        if ((d.prop === 'transition' && /(^|[\s,])all\b/.test(d.value)) || (d.prop === 'transition-property' && d.value === 'all'))
          hit(d.index);
      });
      eachClass(f, (name, _, list) => {
        if (name === 'transition-all') hit(list.index, name);
      });
      for (const m of f.scripts.matchAll(/\btransition:\s*["'`]all\b/g)) hit(m.index);
    },
  ],
  'outline-none': [
    'accessibility',
    'removes the focus outline and no replacement was found',
    (f, hit, p) => {
      if (p.focusEverywhere) return;
      eachDecl(f, (d, block) => {
        if (!/^outline(-style|-width)?$/.test(d.prop) || !/^(none|0(px)?)(\s*!important)?$/.test(d.value)) return;
        const selector = block.path.filter((s) => !s.startsWith('@')).join(' ');
        if (/:not\(:focus-visible\)|tabindex=["']?-1|focus-inner|dialog/.test(selector)) return;
        if (/:focus/.test(selector) && block.decls.some((o) => o !== d && VISIBLE_ON_FOCUS(o))) return;
        const last = selector
          .split(',')[0]
          .replace(/::?[\w-]+(\([^)]*\))?/g, '')
          .trim()
          .split(/[\s>+~&]+/)
          .filter(Boolean)
          .at(-1);
        if (
          last &&
          f.styles.some(
            (b) => b !== block && /:focus/.test(b.path.join(' ')) && b.path.join(' ').includes(last) && b.decls.some(VISIBLE_ON_FOCUS),
          )
        )
          return;
        hit(d.index);
      });
      for (const { index, list, tag } of f.classLists) {
        const off = list.find(
          (c) => /^(outline-none|outline-hidden|outline-0)$/.test(base(c)) && /^(|focus:|focus-visible:)$/.test(prefix(c)),
        );
        if (!off || (tag && /-1/.test(get(tag, 'tabindex', 'tabIndex') ?? ''))) continue;
        // Helpers such as cn() split one element's classes over several strings, so look around the string too.
        const near =
          SCRIPT.has(f.ext) &&
          /focus(-visible|-within)?:(outline-(?!none|hidden|0\b)|ring|border|bg|shadow|underline|text)/.test(
            f.text.slice(Math.max(0, index - 500), index + 700),
          );
        const replaced =
          near ||
          list.some(
            (c) =>
              /focus|highlighted|selected|active-item/.test(prefix(c)) &&
              !/^(outline-none|outline-hidden|outline-0|ring-0|z-\d+)$/.test(base(c)),
          );
        const layer = list.some((c) => /^(fixed|z-\d+|z-\[.*|overflow-y-auto|overflow-auto|origin-.*)$/.test(c)); // dialogs and menus get focus from a script
        if (!replaced && !layer) hit(index, off);
      }
    },
  ],
  'full-vh': [
    'mobile',
    '100vh is taller than the visible screen on phones: use svh for sections, dvh for a full-screen shell',
    (f, hit) => {
      eachDecl(f, (d, block) => {
        if (
          /^(min-)?height$/.test(d.prop) &&
          /\b100vh\b/.test(d.value.replace(/var\([^()]*\)/g, '')) &&
          !wide(block.path) &&
          !block.decls.some((o) => o.prop === d.prop && /[sdl]vh|fill-available/.test(o.value))
        )
          hit(d.index);
      });
      eachClass(f, (name, before, list) => {
        if (
          /^(min-)?h-(screen|\[.*100vh.*\])$/.test(name) &&
          !/(sm|md|lg|xl|min-\[.*\]):/.test(before) &&
          !list.list.some((c) => /[sdl]vh/.test(c))
        )
          hit(list.index, name);
      });
    },
  ],
  'zoom-blocked': [
    'mobile',
    'people who need larger text cannot zoom',
    (f, hit) => {
      for (const t of f.tags)
        if (
          t.name === 'meta' &&
          /^viewport$/i.test(get(t, 'name') ?? '') &&
          /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*(0|1(\.\d+)?)(?![\d.])/i.test(get(t, 'content') ?? '')
        )
          hit(t.index);
      for (const m of f.scripts.matchAll(/\buserScalable\s*:\s*false|\bmaximumScale\s*:\s*1(?![\d.])/g)) hit(m.index);
    },
  ],
  'paste-blocked': [
    'forms',
    'blocks paste, which breaks password managers and codes',
    (f, hit) => {
      for (const t of f.tags)
        for (const [name, value] of t.attrs) {
          if (/^(on:?paste\|preventDefault|@paste\.prevent)$/i.test(name) && !value) hit(t.index, name);
          else if (
            /^(onpaste|@paste|on:paste|\(paste\))$/i.test(name) &&
            /preventDefault|return false/.test(value) &&
            !/clipboardData|getData/.test(value)
          )
            hit(t.index, name);
        }
    },
  ],
  'hover-unguarded': [
    'mobile',
    'moves or reveals on :hover; on touch it sticks after a tap or never shows: wrap in @media (hover: hover)',
    (f, hit) => {
      const found = f.styles.filter(
        (b) =>
          /:hover/.test(b.selector) &&
          !b.path.some((s) => /\((any-)?(hover|pointer)|@include[^{]*(hover|pointer)/i.test(s)) &&
          b.decls.some((d) => /^(transform|translate|scale|opacity|visibility|display)$/.test(d.prop)),
      );
      if (found.length) hit(found[0].index, `${found[0].selector}${found.length > 1 ? ` and ${found.length - 1} more in this file` : ''}`);
    },
  ],
  'small-field-text': [
    'mobile',
    'field text under 16px makes iPhones zoom in on focus',
    (f, hit) => {
      eachDecl(f, (d, block) => {
        const m = d.prop === 'font-size' && d.value.match(/^([\d.]+)(px|rem)/);
        if (!m || m[1] * (m[2] === 'rem' ? 16 : 1) >= 16 || wide(block.path) || block.path.some((s) => /pointer:\s*fine/.test(s))) return;
        if (
          block.selector
            .split(',')
            .some(
              (s) =>
                /(^|[\s>+~])(input|textarea|select)(?![\w-])[^\s>+~]*$/.test(s.trim()) &&
                !/type=["']?(checkbox|radio|submit|button|reset|range|color|file)|::(?!placeholder)/.test(s),
            )
        )
          hit(d.index);
      });
      for (const t of f.tags)
        if (/^(input|textarea|select)$/.test(t.name) && !t.close && !FIELD_TYPES.test(get(t, 'type') ?? '')) {
          const small = classes(t).find((c) => /^text-(xs|sm|\[(\d|1[0-5])(\.\d+)?px\])$/.test(c));
          if (small && !classes(t).includes('text-base')) hit(t.index, small);
        }
    },
  ],
  'page-overflow-hidden': [
    'layout',
    'hides what is too wide and stops position: sticky: fix the wide element, or use overflow-x: clip',
    (f, hit) => {
      eachDecl(f, (d, block) => {
        if (
          d.prop === 'overflow-x' &&
          /^hidden/.test(d.value) &&
          block.selector.split(',').some((s) => /^(html|body|:root|main|#root|#app|#__next)$/.test(s.trim()))
        )
          hit(d.index);
      });
      for (const t of f.tags)
        if (/^(html|body|main)$/i.test(t.name) && classes(t).includes('overflow-x-hidden')) hit(t.index, 'overflow-x-hidden');
    },
  ],
  'positive-tabindex': [
    'accessibility',
    'jumps ahead of the whole page in the Tab order: use 0 and fix the order in the markup',
    (f, hit) => {
      for (const t of f.tags) if (/^\{?["']?[1-9]\d*["']?\}?$/.test(get(t, 'tabindex', 'tabIndex') ?? '')) hit(t.index);
    },
  ],
  'title-only-label': [
    'accessibility',
    'the title is the only label: touch and keyboard users never see it',
    (f, hit) => {
      for (const t of f.tags) {
        if (
          t.close ||
          !/^(button|a)$/.test(t.name) ||
          !has(t, 'title', ':title') ||
          has(t, 'aria-label', ':aria-label', 'aria-labelledby') ||
          spread(t)
        )
          continue;
        const inner = inside(t, f.text, f.tags);
        if (inner === null || /sr-only|visually-hidden|<(\w*(Trans|Message|Text|Label|Format)\w*|T|slot)\b/i.test(inner)) continue;
        const parts = f.tags.filter((o) => o.index >= t.end && o.index < t.end + inner.length);
        let rest = inner;
        for (const o of parts.toReversed()) rest = rest.slice(0, o.index - t.end) + rest.slice(o.end - t.end);
        if (!rest.trim() && !parts.some((o) => has(o, 'alt', 'aria-label') && get(o, 'alt', 'aria-label'))) hit(t.index);
      }
    },
  ],
  'string-plural': [
    'words',
    'builds a plural by hand, which breaks in other languages: use one message with plural rules (Intl.PluralRules)',
    (f, hit) => {
      for (const m of f.text.matchAll(/(?:[!=]==?|[<>]=?)\s*1\s*\)?\s*\?\s*(["'`])(\w{0,3})\1\s*:\s*(["'`])(\w{0,3})\3/g))
        if (
          /^(,e?s|e?s,|y,ies|ies,y)$/.test(`${m[2]},${m[4]}`) &&
          !/console\.|\.write\(|new Error/.test(f.text.slice(f.text.lastIndexOf('\n', m.index), m.index))
        )
          hit(m.index, m[0]);
    },
  ],
  'hidden-heading': [
    'motion',
    'the main heading starts hidden and waits for a script or an animation: show it at once',
    (f, hit) => {
      const starts = (t) => /opacity\s*:\s*0(?![.\d])/.test(get(t, 'initial', ':initial') ?? '');
      f.tags.forEach((t, i) => {
        if (t.close || !/(^|\.)h1$/.test(t.name)) return;
        const before = f.tags[i - 1];
        if (
          starts(t) ||
          classes(t).some((c) => /^(opacity-0|invisible)$/.test(c)) ||
          has(t, 'data-aos') ||
          (before && !before.close && !before.selfClosing && (starts(before) || has(before, 'data-aos')))
        )
          hit(t.index);
      });
      eachDecl(f, (d, block) => {
        if (
          /^(opacity|visibility)$/.test(d.prop) &&
          /^(0|hidden)$/.test(d.value) &&
          /(^|[\s,>])h1([.:#[][\w-]*)?$/.test(block.selector) &&
          !block.path.some((s) => /@keyframes|@starting-style|scripting/.test(s))
        )
          hit(d.index);
      });
    },
  ],
  'endless-motion': [
    'motion',
    'moves without end and nothing stops it for people who ask for less motion',
    (f, hit, p) => {
      if (p.motionReset) return;
      if (!/prefers-reduced-motion/.test(f.text))
        eachDecl(f, (d, block) => {
          if (!/^animation(-iteration-count)?$/.test(d.prop) || !/\binfinite\b/.test(d.value) || SPINNER.test(d.value + block.selector))
            return;
          const frames = p.keyframes.find((k) => d.value.split(/[\s,]+/).includes(k.name));
          if (!frames || frames.moves) hit(d.index);
        });
      for (const { index, list } of f.classLists) {
        const found = list.find((c) => /^animate-(bounce|ping|\[.*infinite.*\])$/.test(c) && !SPINNER.test(c));
        if (found && !list.some((c) => /^motion-(safe|reduce):/.test(c))) hit(index, found);
      }
    },
  ],
  'click-no-role': [
    'accessibility',
    'click handler on an element the keyboard cannot reach: use a button or a link',
    (f, hit) => {
      for (const t of f.tags) {
        if (
          t.close ||
          !/^(div|span|li|td|tr|p|img|section|article|i|svg|h[1-6])$/.test(t.name) ||
          has(t, 'role', ':role') ||
          get(t, 'aria-hidden') !== undefined ||
          spread(t)
        )
          continue;
        const handler = [...t.attrs].find(([n]) =>
          /^(onclick|@click|v-on:click|on:click|\(click\)|ng-click|x-on:click|wire:click|phx-click)(\.(?!outside|away|window|document)\w+)*$/i.test(
            n,
          ),
        );
        if (!handler || (has(t, 'tabindex', 'tabIndex') && [...t.attrs.keys()].some((n) => /key/i.test(n)))) continue;
        // A real control inside gives the keyboard a way in; the click only bubbles up here. A slot may hold one.
        if (
          /<(button|a|input|select|slot|\w*(Button|Link|Toggle|Switch|Checkbox|Radio))\b|\{\s*(props\.)?children|\{\{\s*\$\w+\s*\}\}|\{@render/.test(
            inside(t, f.text, f.tags) ?? '',
          )
        )
          continue;
        if (
          /^\{?\s*(\(?\w*\)?\s*=>\s*)?\{?\s*\w*\.?(stopPropagation|preventDefault)\(\);?\s*\}?\s*\}?$/.test(handler[1]) ||
          classes(t).some((c) => /overlay|backdrop|scrim|^inset-0$/i.test(c))
        )
          continue;
        hit(t.index);
      }
    },
  ],
  'huge-z-index': [
    'layout',
    'an arbitrary large z-index starts a race: use a short named scale, or isolation: isolate',
    (f, hit) => {
      eachDecl(f, (d) => {
        if (d.prop === 'z-index' && Number.parseInt(d.value, 10) >= 999) hit(d.index);
      });
      eachClass(f, (name, _, list) => {
        if (
          Number(
            name
              .match(/^z-(?:\[(\d+)\]|(\d{3,}))$/)
              ?.slice(1)
              .find(Boolean),
          ) >= 999
        )
          hit(list.index, name);
      });
      for (const m of f.scripts.matchAll(/\bzIndex:\s*["']?(\d+)/g)) if (Number(m[1]) >= 999) hit(m.index);
    },
  ],
  'placeholder-label': [
    'forms',
    'the placeholder is the only label and it disappears while typing',
    (f, hit) => {
      const labels = f.tags.filter((t) => t.name.toLowerCase() === 'label');
      for (const t of f.tags) {
        if (
          !/^(input|textarea)$/.test(t.name) ||
          t.close ||
          !has(t, 'placeholder', ':placeholder') ||
          FIELD_TYPES.test(get(t, 'type') ?? '') ||
          has(t, 'aria-label', ':aria-label', 'aria-labelledby', ':aria-labelledby', 'title') ||
          spread(t)
        )
          continue;
        const id = get(t, 'id', ':id');
        if (id !== undefined && (!/^[\w-]+$/.test(id) || new RegExp(`(for|htmlFor)=["'{]*${id}["'}]`).test(f.text) || SCRIPT.has(f.ext)))
          continue;
        const open = labels.filter((l) => l.index < t.index && !l.selfClosing).reduce((n, l) => n + (l.close ? -1 : 1), 0);
        if (open <= 0) hit(t.index);
      }
    },
  ],
  'lorem-ipsum': [
    'words',
    'filler text',
    (f, hit) => {
      const m = !f.isSample && f.text.match(/lorem ipsum|dolor sit amet/i);
      if (m) hit(m.index);
    },
  ],
  'placeholder-asset': [
    'landing',
    'stand-in picture, logo or name',
    (f, hit) => {
      if (f.isSample) return;
      for (const m of f.text.matchAll(
        /\b(?:via\.placeholder\.com|placehold\.co|placeholder\.com|placekitten\.com|dummyimage\.com|picsum\.photos|i?\.?pravatar\.cc|randomuser\.me|logoipsum)\b|\b(?:John|Jane) Doe\b/g,
      ))
        if (!/placeholder\s*[=:]\s*[{"'`]*[^"'`\n]*$/i.test(f.text.slice(Math.max(0, m.index - 60), m.index))) hit(m.index, m[0]);
    },
  ],
  'number-claim': [
    'landing',
    'a number that sells: keep it only with a source the owner confirms',
    (f, hit) => {
      if (f.isSample || STYLE.has(f.ext)) return;
      for (const m of f.text.matchAll(
        /\b\d[\d,.]*[kKmMbB]?\+\s+(?:[a-z]+\s){0,2}(?:users|customers|teams|companies|developers|businesses|creators|downloads|students|brands|clients)\b|\b\d{2,3}(?:\.\d+)?%\s+(?:uptime|satisfaction|customer satisfaction|faster|more productive)\b/g,
      ))
        hit(m.index, m[0]);
    },
  ],
  'raw-font-features': [
    'type',
    'replaces every other font feature on the element: use font-variant-numeric and its relatives',
    (f, hit) => {
      eachDecl(f, (d) => {
        if (d.prop === 'font-feature-settings' && /["'](tnum|pnum|lnum|onum|zero|frac|smcp|c2sc|ordn|liga|clig)["']/.test(d.value))
          hit(d.index);
      });
    },
  ],
  'vw-width': [
    'layout',
    '100vw includes the scrollbar, so the page scrolls sideways on Windows and Linux: use 100%',
    (f, hit) => {
      eachDecl(f, (d, block) => {
        if (/^(min-)?width$/.test(d.prop) && d.value === '100vw' && !block.decls.some((o) => o.prop === 'position' && o.value === 'fixed'))
          hit(d.index);
      });
      eachClass(f, (name, _, list) => {
        if (/^(min-)?w-(screen|\[100vw\])$/.test(name) && !list.list.includes('fixed')) hit(list.index, name);
      });
    },
  ],
  'safe-area-off': [
    'mobile',
    'env(safe-area-inset-*) is 0 until the viewport tag has viewport-fit=cover',
    (f, hit, p) => {
      const at = f.text.search(/env\(\s*safe-area-inset/);
      if (at >= 0 && p.viewportTag && !p.viewportCover) hit(at);
    },
  ],
  'smooth-scroll': [
    'motion',
    'smooth scrolling for the whole page, also for people who ask for less motion',
    (f, hit, p) => {
      if (p.motionReset) return;
      if (!/prefers-reduced-motion/.test(f.text))
        eachDecl(f, (d, block) => {
          if (
            d.prop === 'scroll-behavior' &&
            d.value === 'smooth' &&
            block.selector.split(',').some((s) => /^(html|:root|body|\*)$/.test(s.trim()))
          )
            hit(d.index);
        });
      for (const t of f.tags) if (t.name === 'html' && classes(t).includes('scroll-smooth')) hit(t.index, 'scroll-smooth');
    },
  ],
  'nested-control': [
    'accessibility',
    'a control inside a control: browsers and screen readers break it apart',
    (f, hit) => {
      const open = [];
      for (const t of f.tags) {
        if (!/^(a|button)$/.test(t.name)) continue;
        if (t.close) {
          const at = open.findLastIndex((o) => o.name === t.name);
          if (at >= 0) open.length = at;
          continue;
        }
        const outer = open.at(-1);
        if (outer && !/<%|<\?|\{%|@(if|else|case)|\?|v-(if|else)|\{[#:]/.test(f.text.slice(outer.end, t.index)))
          hit(t.index, `${t.name} inside ${outer.name}`);
        if (!t.selfClosing) open.push(t);
      }
    },
  ],
};

// ---------- files ----------

function collect(roots) {
  const files = [];
  const skipped = { types: new Map(), folders: new Map(), minified: 0, large: 0 };
  const count = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  // Paths are printed from the current folder, or from the scanned folder when that is somewhere else.
  const shown = (path) => {
    const here = relative(process.cwd(), path);
    const root = roots.find((r) => path.startsWith(r));
    return (/^(\.\.|[A-Z]:|\/)/i.test(here) ? relative(root, path) || basename(path) : here).replaceAll('\\', '/');
  };
  const take = (path) => {
    const ext = extname(path).toLowerCase();
    if (!STYLE.has(ext) && !SCRIPT.has(ext) && !MARKUP.has(ext)) return count(skipped.types, ext || basename(path));
    if (/\.d\.[mc]?ts$/.test(path)) return count(skipped.types, '.d.ts');
    if (/\.(test|spec|cy)\.\w+$|[\\/]__tests__[\\/]/.test(path)) return count(skipped.types, 'tests');
    if (statSync(path).size > MAX_BYTES) {
      skipped.large += 1;
      return undefined;
    }
    const text = readFileSync(path, 'utf8');
    const lines = text.split('\n');
    if (/[.-]min\.\w+$/.test(path) || (text.length > 3000 && text.length / lines.length > 400 && STYLE.has(ext) | SCRIPT.has(ext))) {
      skipped.minified += 1;
      return undefined;
    }
    return files.push({ path, shown: shown(path), ext, raw: text });
  };
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIPPED_FOLDERS.has(entry.name) || (entry.name.startsWith('.') && !HIDDEN_BUT_READ.has(entry.name)))
          count(skipped.folders, entry.name);
        else walk(path);
      } else if (entry.isFile()) take(path);
    }
  };
  for (const root of roots)
    if (statSync(root).isDirectory()) walk(root);
    else take(root);
  return { files, skipped };
}

function prepare(file) {
  const text = withoutComments(file.raw, file.ext);
  const tags = STYLE.has(file.ext) || /^\.[mc]?ts$/.test(file.ext) ? [] : findTags(text); // plain TypeScript cannot hold tags
  return Object.assign(file, {
    text,
    tags,
    styles: findStyles(text, file.ext),
    classLists: STYLE.has(file.ext) ? [] : findClassLists(text, file.ext, tags),
    scripts: SCRIPT.has(file.ext) || MARKUP.has(file.ext) ? text : '',
    isSample: /(^|[\\/])(__mocks__|tests?|fixtures|stories|e2e)[\\/]|\.(stories|story)\./.test(file.shown),
  });
}

// Facts from all files together, so a guard in one file keeps the others quiet.
function overview(files) {
  const styles = files.flatMap((f) => f.styles);
  const all = (selector) => selector.split(',').some((s) => /^(\*|html|:root|:where\(.*\)|\*::?(before|after))$/.test(s.trim()));
  return {
    focusEverywhere: styles.some(
      (b) =>
        b.selector.split(',').some((s) => /^(\*|:where\([^)]*\)|:is\([^)]*\))?:focus(-visible)?$/.test(s.trim())) &&
        b.decls.some(VISIBLE_ON_FOCUS),
    ),
    motionReset: styles.some(
      (b) =>
        lessMotion(b.path) &&
        b.path.some((s) => /reduce/.test(s)) &&
        all(b.selector) &&
        b.decls.some((d) => /^(animation|transition|scroll-behavior)/.test(d.prop)),
    ),
    keyframes: styles
      .filter((b) => /^@keyframes/.test(b.selector))
      .map((b) => ({
        name: b.selector.split(/\s+/)[1]?.toLowerCase(),
        moves: styles.some(
          (s) =>
            s.path.length > 1 &&
            s.path.at(-2) === b.selector &&
            s.decls.some((d) =>
              /^(transform|translate|scale|rotate|left|right|top|bottom|margin|width|height|background-position|offset)/.test(d.prop),
            ),
        ),
      })),
    viewportTag: files.some((f) => f.tags.some((t) => t.name === 'meta' && /viewport/i.test(get(t, 'name') ?? ''))),
    viewportCover: files.some((f) => /viewport-fit\s*=\s*cover|viewportFit\s*:\s*["']cover/.test(f.text)),
  };
}

function scan(roots, only) {
  const { files, skipped } = collect(roots);
  files.forEach(prepare);
  const project = overview(files);
  const [findings, accepted, noReason] = [[], [], []];
  for (const file of files) {
    const lines = file.raw.split('\n');
    const starts = [0];
    for (const line of lines) starts.push(starts.at(-1) + line.length + 1);
    const seen = new Set();
    for (const [rule, [reference, why, check]] of Object.entries(RULES)) {
      if (only && !only.has(rule)) continue;
      check(
        file,
        (index, what) => {
          const line = starts.findIndex((s) => s > index);
          if (seen.has(`${rule}${line}`)) return;
          seen.add(`${rule}${line}`);
          const source = lines[line - 1];
          const finding = {
            rule,
            file: file.shown,
            line,
            text: (what ?? source.slice(source.trim().length > 110 ? index - starts[line - 1] : 0))
              .trim()
              .replace(/\s+/g, ' ')
              .slice(0, 110),
            why,
            reference,
          };
          const note = [lines[line - 1], lines[line - 2] ?? '']
            .map(
              (l) =>
                l.match(/vibe-ui-ignore\s+([\w-]+)(?:\s*:\s*(.*?))?\s*(?:\*\/\}?|-->|--\}\}|%>|#\})?\s*$/) ??
                l.match(/vibe-ui-ignore\s+([\w-]+)\s*:\s*(.*?)\s*(?:\*\/|-->|--\}\})/),
            )
            .find((m) => m?.[1] === rule);
          if (note?.[2]) accepted.push({ ...finding, reason: note[2] });
          else {
            findings.push(finding);
            if (note) noReason.push(finding);
          }
        },
        project,
      );
    }
  }
  return { files, skipped, findings, accepted, noReason };
}

// ---------- output ----------

const USAGE = `Usage: node scan.mjs [files or folders, default "."] [--only <rules>] [--json]
  Accept a finding in the code, on its line or the line above:  vibe-ui-ignore <rule>: reason
  Exit 0 nothing found, 1 findings, 2 nothing could be read.
Rules: ${Object.keys(RULES).join(', ')}`;
const PER_RULE = 8;
const tally = (map) => [...map].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`);

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { only: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' } },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const only = values.only && new Set(values.only.split(',').map((r) => r.trim()));
  for (const rule of only || []) if (!RULES[rule]) throw new Error(`Unknown rule "${rule}". Rules: ${Object.keys(RULES).join(', ')}`);
  const roots = (positionals.length ? positionals : ['.']).map((p) => resolve(p));
  for (const root of roots) if (!existsSync(root)) throw new Error(`No such file or folder: ${root}`);
  const { files, skipped, findings, accepted, noReason } = scan(roots, only);
  const read = new Map();
  for (const f of files) read.set(f.ext, (read.get(f.ext) ?? 0) + 1);
  if (values.json) {
    console.log(
      JSON.stringify(
        {
          findings,
          accepted,
          read: Object.fromEntries(read),
          skipped: {
            types: Object.fromEntries(skipped.types),
            folders: Object.fromEntries(skipped.folders),
            minified: skipped.minified,
            large: skipped.large,
          },
        },
        null,
        2,
      ),
    );
    return files.length ? Number(findings.length > 0) : 2;
  }
  for (const [rule, [reference, why]] of Object.entries(RULES)) {
    const hits = findings.filter((f) => f.rule === rule);
    if (!hits.length) continue;
    console.log(`${rule} (${hits.length}): ${why}. See ${reference}.`);
    for (const h of hits.slice(0, PER_RULE)) console.log(`  ${h.file}:${h.line}  ${h.text}`);
    if (hits.length > PER_RULE) console.log(`  ${hits.length - PER_RULE} more; use --json to list all`);
    console.log('');
  }
  if (accepted.length)
    console.log(
      `Accepted (${accepted.length}):\n${accepted.map((a) => `  ${a.rule}  ${a.file}:${a.line}  reason: ${a.reason}`).join('\n')}\n`,
    );
  if (noReason.length) console.log(`An ignore without a reason does not count: ${noReason.map((f) => `${f.file}:${f.line}`).join(', ')}\n`);
  const types = tally(skipped.types);
  console.log(`Read ${files.length} files${files.length ? ` (${tally(read).join(', ')})` : ''}.`);
  console.log(
    `Skipped: ${[types.length && `other types: ${types.slice(0, 12).join(', ')}${types.length > 12 ? ` and ${types.length - 12} more types` : ''}`, skipped.folders.size && `folders: ${[...skipped.folders.keys()].join(', ')}`, skipped.minified && `${skipped.minified} minified`, skipped.large && `${skipped.large} over 1 MB`].filter(Boolean).join('; ') || 'nothing'}.`,
  );
  if (!files.length) {
    console.log('COULD NOT CHECK: no file of a known type. This is not a pass.');
    return 2;
  }
  console.log(
    `${findings.length ? '' : 'Nothing found. '}This searches for ${only ? only.size : Object.keys(RULES).length} known traps. It is not a review, and it does not see styles made at run time or the result on the screen: use look.mjs for that.`,
  );
  return findings.length ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`Could not check: ${error.message}`);
  process.exitCode = 2;
}
