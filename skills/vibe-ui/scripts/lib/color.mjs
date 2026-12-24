// CSS colors as sRGB numbers, WCAG contrast, and the nearest passing color.
// parse() returns { r, g, b, a } with r, g, b from 0 to 1 (gamma encoded), or null when the text is not a color.

const NAMED = Object.fromEntries(
  'aliceblue f0f8ff antiquewhite faebd7 aqua 0ff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000 blanchedalmond ffebcd blue 00f blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 0ff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia f0f gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 789 lightslategrey 789 lightsteelblue b0c4de lightyellow ffffe0 lime 0f0 limegreen 32cd32 linen faf0e6 magenta f0f maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 639 red f00 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white fff whitesmoke f5f5f5 yellow ff0 yellowgreen 9acd32'
    .split(' ')
    .reduce((pairs, word, i, all) => (i % 2 ? [...pairs, [all[i - 1], word]] : pairs), []),
);

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const times = (m, [x, y, z]) => m.map(([a, b, c]) => a * x + b * y + c * z);
const signed = (fn) => (v) => Math.sign(v) * fn(Math.abs(v));

export const toLinear = signed((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const toGamma = signed((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));

// Matrices to linear sRGB (CSS Color 4). D50 input is adapted to D65.
const XYZ65 = [
  [3.2409699419, -1.5373831776, -0.4986107603],
  [-0.9692436363, 1.8759675015, 0.0415550574],
  [0.0556300797, -0.2039769589, 1.0569715142],
];
const D50_TO_D65 = [
  [0.9554734527, -0.0230985368, 0.0632593086],
  [-0.0283697069, 1.009995458, 0.021041399],
  [0.0123140016, -0.0205076964, 1.3303659366],
];
const SPACES = {
  srgb: { decode: toLinear },
  'srgb-linear': {},
  'display-p3': {
    decode: toLinear,
    m: [
      [0.4865709486, 0.2656676932, 0.1982172852],
      [0.2289745641, 0.6917385218, 0.0792869141],
      [0, 0.0451133819, 1.0439443689],
    ],
  },
  'a98-rgb': {
    decode: signed((c) => c ** (563 / 256)),
    m: [
      [0.5766690429, 0.1855582379, 0.1882286462],
      [0.2973449753, 0.6273635663, 0.0752914585],
      [0.0270313614, 0.0706888525, 0.9913375368],
    ],
  },
  rec2020: {
    decode: signed((c) => (c < 0.08124285829 ? c / 4.5 : ((c + 0.09929682681) / 1.09929682681) ** (1 / 0.45))),
    m: [
      [0.6369580483, 0.1446169036, 0.1688809752],
      [0.262700212, 0.6779980715, 0.0593017165],
      [0, 0.028072693, 1.0609850577],
    ],
  },
  'prophoto-rgb': {
    decode: signed((c) => (c <= 16 / 512 ? c / 16 : c ** 1.8)),
    m: [
      [0.7977604896, 0.1351858337, 0.0313493495],
      [0.2880711282, 0.7118432178, 0.000085654],
      [0, 0, 0.8251046026],
    ],
    d50: true,
  },
  xyz: { m: 'xyz' },
  'xyz-d65': { m: 'xyz' },
  'xyz-d50': { m: 'xyz', d50: true },
};

export function oklabToLinear([L, a, b]) {
  const lms = [
    L + 0.3963377774 * a + 0.2158037573 * b,
    L - 0.1055613458 * a - 0.0638541728 * b,
    L - 0.0894841775 * a - 1.291485548 * b,
  ].map((v) => v ** 3);
  return times(
    [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ],
    lms,
  );
}

export function toOklch({ r, g, b }) {
  const lms = times(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    [r, g, b].map(toLinear),
  ).map(Math.cbrt);
  const [L, A, B] = times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    lms,
  );
  const C = Math.hypot(A, B);
  return { L, C, H: C < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

const labToLinear = ([L, a, b]) => {
  const fy = (L + 16) / 116;
  const cube = (f) => (f ** 3 > 216 / 24389 ? f ** 3 : (116 * f - 16) / (24389 / 27));
  const xyz50 = [
    (cube(fy + a / 500) * 0.3457) / 0.3585,
    L > 8 ? fy ** 3 : L / (24389 / 27),
    (cube(fy - b / 200) * (1 - 0.3457 - 0.3585)) / 0.3585,
  ];
  return times(XYZ65, times(D50_TO_D65, xyz50));
};
const polar = (C, H) => [C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];
const hslToRgb = (h, s, l) =>
  [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });

const fromLinear = (rgb, a) => {
  const [r, g, b] = rgb.map(toGamma);
  const outside = [r, g, b].some((v) => v < -0.002 || v > 1.002);
  return { r: clamp(r), g: clamp(g), b: clamp(b), a, ...(outside && { outside: true }) };
};

export function parse(input) {
  const text = String(input).trim().toLowerCase();
  if (text === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = Object.hasOwn(NAMED, text) ? NAMED[text] : text.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/)?.[1];
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex;
    const [r, g, b, a = 1] = full.match(/../g).map((pair) => parseInt(pair, 16) / 255);
    return { r, g, b, a };
  }
  const call = text.match(/^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(([^()]*)\)$/);
  if (!call) return null;
  const name = call[1].replace(/^(rgb|hsl)a$/, '$1');
  const parts = call[2].replace(/[,/]/g, ' ').split(/\s+/).filter(Boolean);
  const space = name === 'color' ? SPACES[parts.shift()] : null;
  if ((name === 'color' && !space) || parts.length < 3 || parts.length > 4) return null;
  // One number: a percentage is taken of `whole`; angles are read in any CSS unit.
  const num = (part, whole = 1) => {
    if (part === undefined) return 1;
    if (part === 'none') return 0;
    const m = part.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/);
    if (!m) return NaN;
    const unit = { '%': whole / 100, grad: 0.9, rad: 180 / Math.PI, turn: 360 }[m[2]] ?? 1;
    return m[1] * unit;
  };
  const [p, q, s] = parts;
  const a = clamp(num(parts[3]));
  const hue = (v) => ((num(v) % 360) + 360) % 360;
  const percent = (v) => clamp(num(v.endsWith('%') ? v : `${v}%`));
  let color;
  if (name === 'rgb') color = { ...Object.fromEntries([p, q, s].map((v, i) => ['rgb'[i], clamp(num(v, 255) / 255)])), a };
  else if (name === 'hsl') color = { ...Object.fromEntries(hslToRgb(hue(p), percent(q), percent(s)).map((v, i) => ['rgb'[i], v])), a };
  else if (name === 'hwb') {
    const [w, k] = [percent(q), percent(s)];
    const mix = (v) => (w + k >= 1 ? w / (w + k) : v * (1 - w - k) + w);
    color = { ...Object.fromEntries(hslToRgb(hue(p), 1, 0.5).map((v, i) => ['rgb'[i], mix(v)])), a };
  } else if (name === 'lab') color = fromLinear(labToLinear([num(p, 100), num(q, 125), num(s, 125)]), a);
  else if (name === 'lch') color = fromLinear(labToLinear([num(p, 100), ...polar(num(q, 150), hue(s))]), a);
  else if (name === 'oklab') color = fromLinear(oklabToLinear([num(p), num(q, 0.4), num(s, 0.4)]), a);
  else if (name === 'oklch') color = fromLinear(oklabToLinear([num(p), ...polar(num(q, 0.4), hue(s))]), a);
  else {
    let rgb = [p, q, s].map((v) => num(v)).map(space.decode ?? ((v) => v));
    if (Array.isArray(space.m)) rgb = times(space.m, rgb);
    if (space.d50) rgb = times(D50_TO_D65, rgb);
    color = fromLinear(space.m ? times(XYZ65, rgb) : rgb, a);
  }
  return [color.r, color.g, color.b, color.a].some(Number.isNaN) ? null : color;
}

export const over = (top, under) => ({
  ...Object.fromEntries(['r', 'g', 'b'].map((k) => [k, top[k] * top.a + under[k] * (1 - top.a)])),
  a: 1,
});
export const luminance = ({ r, g, b }) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// Never rounds up: 4.499 prints as 4.49 and stays a failure.
export const showRatio = (value) => (Math.floor(value * 100 + 1e-9) / 100).toFixed(2);
export const toHex = ({ r, g, b }) =>
  `#${[r, g, b]
    .map((v) =>
      Math.round(clamp(v) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
export const showOklch = (color) => {
  const { L, C, H } = toOklch(color);
  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${H.toFixed(1)})`;
};

// WCAG 1.4.3 counts points: large text is 18pt (24px), or 14pt (18.67px) at weight 700 or more.
export const isLarge = (px, weight) => px >= 24 || (px >= 18.66 && weight >= 700);
export const textNeed = (px, weight) => (isLarge(px, weight) ? 3 : 4.5);

// Moves only lightness (chroma drops where sRGB cannot hold it), so the hue stays. Returns null when no step passes.
export function nearestPassing(color, against, need) {
  const { L, C, H } = toOklch(color);
  const at = (light) => {
    for (let chroma = C; ; chroma -= 0.002) {
      const made = fromLinear(oklabToLinear([light, ...polar(Math.max(chroma, 0), H)]), 1);
      if (!made.outside || chroma <= 0) return parse(toHex(made));
    }
  };
  for (let step = 0.001; step <= 1; step += 0.001) {
    for (const light of [L - step, L + step]) {
      if (light < 0 || light > 1) continue;
      const candidate = at(light);
      if (ratio(candidate, against) >= need) return candidate;
    }
  }
  return null;
}
