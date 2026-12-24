// Just enough PNG for browser screenshots: 8-bit RGB or RGBA, not interlaced.
import { crc32, deflateSync, inflateSync } from 'node:zlib';

// Returns { width, height, data } with four bytes (RGBA) per pixel.
export function decode(file) {
  let [width, height, channels] = [0, 0, 0];
  const packed = [];
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      [width, height, channels] = [body.readUInt32BE(0), body.readUInt32BE(4), { 2: 3, 6: 4 }[body[9]]];
      if (body[8] !== 8 || !channels || body[12]) throw new Error('This PNG kind is not supported.');
    } else if (type === 'IDAT') packed.push(body);
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(packed));
  const row = width * channels;
  const data = Buffer.alloc(width * height * 4, 255);
  let above = Buffer.alloc(row);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (row + 1)];
    const line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let x = 0; filter && x < row; x += 1) {
      const left = x >= channels ? line[x - channels] : 0;
      const up = above[x];
      let guess = left;
      if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const corner = x >= channels ? above[x - channels] : 0;
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      line[x] = (line[x] + guess) & 255;
    }
    if (channels === 4) line.copy(data, y * width * 4);
    else
      for (let x = 0, to = y * width * 4; x < row; x += 3, to += 4) {
        data[to] = line[x];
        data[to + 1] = line[x + 1];
        data[to + 2] = line[x + 2];
      }
    above = line;
  }
  return { width, height, data };
}

export function encode({ width, height, data }) {
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'latin1');
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 4 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Cuts a tall page into pieces and sets them side by side, left to right, so each picture stays readable.
export function sheets(image, { pieceHeight, columns, gap = 24 }) {
  const pieces = Math.ceil(image.height / pieceHeight);
  const out = [];
  for (let first = 0; first < pieces; first += columns) {
    const count = Math.min(columns, pieces - first);
    const width = count * image.width + (count - 1) * gap;
    const height = Math.min(pieceHeight, image.height - first * pieceHeight);
    const data = Buffer.alloc(width * height * 4, 128);
    for (let i = 0; i < count; i += 1) {
      const top = (first + i) * pieceHeight;
      for (let y = 0; y < Math.min(pieceHeight, image.height - top); y += 1) {
        const from = (top + y) * image.width * 4;
        image.data.copy(data, (y * width + i * (image.width + gap)) * 4, from, from + image.width * 4);
      }
    }
    out.push({ width, height, data });
  }
  return out;
}
