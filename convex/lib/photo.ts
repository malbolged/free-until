"use node";
import { crc32, deflateSync } from "node:zlib";
import { encode } from "jpeg-js";

export const PHOTO = { width: 1200, height: 900 };
/** Small enough that anyone would want it bigger. */
export const SMALL_PHOTO = { width: 800, height: 600 };

/** Writes raw pixels as a PNG. One channel is grey, three are red, green and blue. */
function png(pixels: Buffer, channels: 1 | 3, { width, height } = PHOTO): Buffer {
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
function draw(size: { width: number; height: number }, grain = 0) {
  const { width, height } = size;
  const zoom = PHOTO.width / width;
  const photo = Buffer.alloc(width * height * 3);
  const subject = Buffer.alloc(width * height);
  const corners = [0.25, 0.75];
  let seed = 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      let covered = 0;
      const sum = [0, 0, 0];
      for (const dy of corners) {
        for (const dx of corners) {
          const [left, top] = [(x + dx) * zoom, (y + dy) * zoom];
          const colour = mug(left, top);
          if (colour) covered++;
          const shown = colour ?? room(left, top);
          for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (shown[c] ?? 0) / 4;
        }
      }
      for (let c = 0; c < 3; c++) {
        // The same speckles every time, like a camera makes in poor light. They are what is heavy.
        seed = Math.imul(seed ^ (seed >>> 13), 1_540_483_477) + 1;
        const speck = grain * (((seed >>> 16) & 255) / 128 - 1);
        photo[at * 3 + c] = Math.max(0, Math.min(255, (sum[c] ?? 0) + speck));
      }
      subject[at] = Math.min(255, covered * 64);
    }
  }
  return { photo, subject };
}

export function samplePhoto(): { photo: Buffer; subject: Buffer } {
  const { photo, subject } = draw(PHOTO);
  return { photo: png(photo, 3), subject: png(subject, 1) };
}

/** A camera saves photos as JPG, so that is what people have when they want one lighter or bigger. */
function jpg(
  size: { width: number; height: number },
  grain: number,
  quality: number,
  swap = 0,
): Buffer {
  const { photo } = draw(size, grain);
  const data = Buffer.alloc((photo.length / 3) * 4, 255);
  for (let at = 0; at < photo.length / 3; at++) {
    for (let c = 0; c < 3; c++) data[at * 4 + c] = photo[at * 3 + ((c + swap) % 3)] ?? 0;
  }
  return encode({ data, ...size }, quality).data;
}

/** The same picture with camera grain, saved at the best quality, as a phone would. */
export const heavyPhoto = () => jpg(PHOTO, 9, 98);
export const smallPhoto = () => jpg(SMALL_PHOTO, 0, 92);
/** The same mug in three colours, so nobody can mix the photos up. */
export const threePhotos = () => [0, 1, 2].map((swap) => jpg(SMALL_PHOTO, 0, 85, swap));
