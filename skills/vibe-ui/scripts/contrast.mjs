#!/usr/bin/env node
// WCAG contrast for color pairs, with the nearest passing color of the same hue.
import { parseArgs } from 'node:util';
import { nearestPassing, over, parse, ratio, showOklch, showRatio, toHex, toOklch } from './lib/color.mjs';

const USAGE = `Usage: node contrast.mjs "<text> on <background>" [more pairs] [--for text|large|ui] [--under <color>] [--json]
  Any CSS color works: hex, names, rgb, hsl, hwb, lab, lch, oklab, oklch, color(display-p3 ...). Alpha is blended.
  --for     what must pass: text (4.5, default), large (3: 24px, or 18.67px at weight 700), ui (3: icons, borders, focus rings)
  --under   what lies under a see-through background (default white)
  Exit 0 all pass, 1 a pair fails, 2 a color could not be read.`;
const NEED = { text: 4.5, large: 3, ui: 3 };

function read(text) {
  const color = parse(text);
  if (color) return color;
  const why = /var\(|color-mix\(|from |light-dark\(|calc\(/.test(text) ? ' Give the computed value: a script cannot resolve it.' : '';
  throw new Error(`Not a color: "${text}".${why}`);
}

function check(pair, need, under) {
  const parts = pair.split(/\s+on\s+/i);
  if (parts.length !== 2) throw new Error(`Write a pair as "<text> on <background>", got "${pair}".`);
  const [front, back] = parts.map(read);
  const background = over(back, under);
  const text = over(front, background);
  const value = ratio(text, background);
  const fix = (color, against) => {
    const found = value < need && nearestPassing(color, against, need);
    return found
      ? {
          hex: toHex(found),
          oklch: showOklch(found),
          ratio: showRatio(ratio(found, against)),
          moved: Math.abs(toOklch(found).L - toOklch(color).L),
        }
      : null;
  };
  // Drop the silly half of the advice (turning a white page black) when the other color needs only a small move.
  let [textFix, backgroundFix] = [fix(text, background), fix(background, text)];
  if (textFix && backgroundFix) {
    if (backgroundFix.moved > 0.35 && textFix.moved < backgroundFix.moved) backgroundFix = null;
    else if (textFix.moved > 0.35 && backgroundFix.moved < textFix.moved) textFix = null;
  }
  return {
    pair,
    text: toHex(text),
    background: toHex(background),
    ratio: showRatio(value),
    needed: need,
    pass: value >= need,
    textUnder24px: value >= 4.5,
    text24pxOrBold: value >= 3,
    uiPart: value >= 3,
    clipped: Boolean(front.outside || back.outside),
    textFix,
    backgroundFix,
  };
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      for: { type: 'string', default: 'text' },
      under: { type: 'string', default: 'white' },
      json: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help || !positionals.length) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 2);
  }
  const need = NEED[values.for];
  if (!need) throw new Error('--for takes text, large or ui.');
  // Two bare colors are one pair.
  const pairs = positionals.length === 2 && !positionals.some((p) => /\son\s/i.test(p)) ? [positionals.join(' on ')] : positionals;
  const results = pairs.map((pair) => check(pair, need, over(read(values.under), parse('white'))));
  if (values.json) console.log(JSON.stringify(results, null, 2));
  else {
    const word = (ok) => (ok ? 'pass' : 'FAIL');
    for (const r of results) {
      console.log(
        `${r.pair}  ${r.ratio}:1  ${word(r.pass)} (needs ${r.needed})${/^#\w{3,6} on #\w{3,6}$/i.test(r.pair) ? '' : `  painted ${r.text} on ${r.background}`}`,
      );
      console.log(
        `  text under 24px: ${word(r.textUnder24px)} (4.5)   text 24px+, or 18.67px+ bold: ${word(r.text24pxOrBold)} (3)   icon, border, focus ring: ${word(r.uiPart)} (3)`,
      );
      if (r.clipped) console.log('  a color is outside sRGB; measured after clipping, as most screens show it');
      if (r.textFix) console.log(`  nearest text color:       ${r.textFix.hex}  ${r.textFix.oklch}  ${r.textFix.ratio}:1`);
      if (r.backgroundFix)
        console.log(`  nearest background color: ${r.backgroundFix.hex}  ${r.backgroundFix.oklch}  ${r.backgroundFix.ratio}:1`);
      if (!r.pass && !r.textFix && !r.backgroundFix) console.log('  no lightness of either color passes; change both');
    }
  }
  process.exitCode = results.every((r) => r.pass) ? 0 : 1;
} catch (error) {
  console.error(`Could not check: ${error.message}`);
  process.exitCode = 2;
}
