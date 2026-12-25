// Minimalist remote control icon artwork matching the warm rice-paper palette.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function inRoundRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r);
  const qy = Math.abs(y - cy) - (hh - r);
  const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) <= r;
}

function dist(x, y, cx, cy) {
  return Math.hypot(x - cx, y - cy);
}

mkdirSync('icons', { recursive: true });
const bg = 0xf5f3ec;
const body = 0x345747;
const power = 0xc94135;
const keyMuted = 0xe8e5d8;
const keyLight = 0xfffef9;

for (const n of [180, 192, 512]) {
  const stride = n * 3 + 1;
  const data = Buffer.alloc(stride * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      let color = bg;
      if (inRoundRect(u, v, 0.5, 0.51, 0.215, 0.36, 0.085)) {
        color = body;
        // Highlighted power button (the hero callout motif)
        if (dist(u, v, 0.415, 0.285) <= 0.058) {
          color = keyLight;
          if (dist(u, v, 0.415, 0.285) <= 0.044) color = power;
        }
        // Small secondary dot
        else if (dist(u, v, 0.585, 0.285) <= 0.028) {
          color = keyMuted;
        }
        // Two clean rocker/grid strips (Muji simplicity)
        else if (inRoundRect(u, v, 0.5, 0.46, 0.125, 0.055, 0.026)) {
          color = keyLight;
        }
        else if (inRoundRect(u, v, 0.5, 0.615, 0.125, 0.036, 0.018)) {
          color = keyMuted;
        }
        else if (inRoundRect(u, v, 0.5, 0.72, 0.125, 0.036, 0.018)) {
          color = keyMuted;
        }
      }
      // Subtle callout ring & pointer line echoing the annotated card
      if (dist(u, v, 0.415, 0.285) > 0.072 && dist(u, v, 0.415, 0.285) < 0.088 && u < 0.415) {
        color = power;
      }
      if (u >= 0.16 && u <= 0.335 && Math.abs(v - 0.285) <= 0.014) {
        color = power;
      }
      if (dist(u, v, 0.16, 0.285) <= 0.032) {
        color = power;
      }
      data.writeUIntBE(color, y * stride + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-{180,192,512}.png');
