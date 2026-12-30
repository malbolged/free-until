"use node";
import { crc32, deflateSync } from "node:zlib";

export const PHOTO = { width: 1200, height: 900 };

/** Writes raw pixels as a PNG. One channel is grey, three are red, green and blue. */
function png(pixels: Buffer, channels: 1 | 3): Buffer {
  const { width, height } = PHOTO;
  const row = width * channels;
  const lines = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++) pixels.copy(lines, y * (row + 1) + 1, y * row, (y + 1) * row);

  const chunk = (name: string, body: Buffer) => {
    const named = Buffer.concat([Buffer.from(name), body]);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(named));
    return Buffer.concat([size, named, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, channels === 1 ? 0 : 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(lines)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const LEFT = 400;
const RIGHT = 700;
const inOval = (x: number, y: number, cy: number, ry: number) =>
  ((x - 550) / 150) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** The mug's colour at one point, or null where the background shows. */
function mug(x: number, y: number): [number, number, number] | null {
  if (inOval(x, y, 270, 34)) {
    return inOval(x, y, 273, 25) ? [92, 30, 24] : [236, 122, 92];
  }
  const light = 0.62 + 0.5 * Math.exp(-(((x - 480) / 80) ** 2)) - 0.12 * ((x - LEFT) / 300);
  const body = x >= LEFT && x <= RIGHT && y >= 270 && (y <= 670 || inOval(x, y, 670, 34));
  if (body) return [226 * light, 84 * light, 58 * light];
  const ring = Math.hypot((x - 705) / 0.85, y - 460);
  if (x > RIGHT - 5 && ring >= 82 && ring <= 122) {
    const round = 0.6 + 0.35 * Math.cos((ring - 98) / 22);
    return [226 * round, 84 * round, 58 * round];
  }
  return null;
}

function room(x: number, y: number): [number, number, number] {
  if (y < 600) {
    const glow = 34 * Math.exp(-(((x - 300) / 420) ** 2 + ((y - 180) / 300) ** 2));
    return [112 + glow, 150 + glow, 158 + glow];
  }
  const grain = 7 * Math.sin(y / 5 + 2 * Math.sin(x / 140)) + 4 * Math.sin(y / 1.9 + x / 300);
  const near = (y - 600) / 12;
  return [168 + grain + near, 132 + grain + near, 94 + grain + near];
}

/**
 * A picture of a mug on a table that we drew ourselves, so it belongs to nobody else. We also know
 * exactly which pixels are the mug, so a returned file can be measured and not just looked at.
 */
export function samplePhoto(): { photo: Buffer; subject: Buffer } {
  const { width, height } = PHOTO;
  const photo = Buffer.alloc(width * height * 3);
  const subject = Buffer.alloc(width * height);
  const corners = [0.25, 0.75];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      let covered = 0;
      const sum = [0, 0, 0];
      for (const dy of corners) {
        for (const dx of corners) {
          const colour = mug(x + dx, y + dy);
          if (colour) covered++;
          const shown = colour ?? room(x + dx, y + dy);
          for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (shown[c] ?? 0) / 4;
        }
      }
      for (let c = 0; c < 3; c++) photo[at * 3 + c] = Math.max(0, Math.min(255, sum[c] ?? 0));
      subject[at] = Math.min(255, covered * 64);
    }
  }
  return { photo: png(photo, 3), subject: png(subject, 1) };
}
