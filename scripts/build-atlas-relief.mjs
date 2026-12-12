import { resolve } from "node:path";
import sharp from "sharp";

const [, , tileDir, output] = process.argv;
if (!tileDir || !output) throw new Error("Usage: node scripts/build-atlas-relief.mjs <tile-directory> <output.webp>");

const tileSize = 256;
const stride = 16 * tileSize;
const heights = new Float32Array(stride * 15 * tileSize);
for (let row = 8; row <= 22; row++) {
  await Promise.all(Array.from({ length: 16 }, async (_, col) => {
    const tile = resolve(tileDir, `${col + 16}-${row}.png`);
    const { data, info } = await sharp(tile).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== tileSize || info.height !== tileSize || info.channels !== 3) throw new Error(tile);
    for (let index = 0; index < tileSize ** 2; index++) {
      const offset = ((row - 8) * tileSize + Math.floor(index / tileSize)) * stride + col * tileSize;
      heights[offset + index % tileSize] = data[index * 3] * 256 + data[index * 3 + 1] + data[index * 3 + 2] / 256 - 32768;
    }
  }));
}

const width = 3600;
const height = 2400;
const terrain = new Float32Array(width * height);
const water = new Uint8Array(terrain.length);
for (let row = 0; row < height; row++) {
  const latitude = (66 - (row + .5) / 20) * Math.PI / 180;
  const sourceRow = Math.floor((.5 - Math.asinh(Math.tan(latitude)) / (2 * Math.PI)) * 32 * tileSize) - 8 * tileSize;
  for (let col = 0; col < width; col++) {
    const index = row * width + col;
    const elevation = heights[sourceRow * stride + Math.floor((col + .5) * stride / width)];
    water[index] = Number(elevation <= 0);
    terrain[index] = Math.sqrt(Math.max(0, elevation));
  }
}

const scratch = new Float32Array(terrain.length);
function smooth(input, result, step, length) {
  for (let index = 0; index < input.length; index++) {
    const position = Math.floor(index / step) % length;
    result[index] = position < 2 || position >= length - 2 ? input[index] :
      (input[index - 2 * step] + input[index - step] * 2 + input[index] * 3
        + input[index + step] * 2 + input[index + 2 * step]) / 9;
  }
}
for (let pass = 0; pass < 14; pass++) {
  smooth(terrain, scratch, 1, width);
  smooth(scratch, terrain, width, height);
}

const relief = Buffer.alloc(terrain.length);
for (let row = 1; row < height - 1; row++) {
  for (let col = 1; col < width - 1; col++) {
    const index = row * width + col;
    if (water[index]) continue;
    const elevation = terrain[index];
    const east = (terrain[index + 1] - terrain[index - 1]) / 2;
    const south = (terrain[index + width] - terrain[index - width]) / 2;
    const slope = Math.hypot(east, south);
    const light = (.58 * east + .81 * south + .08) / Math.hypot(.58, slope);
    const coast = water[index - 1] || water[index - width] || water[index + 1] || water[index + width];
    const contour = elevation / 3.6;
    const edge = Math.abs(contour - Math.round(contour)) * 3.6 / Math.max(.04, slope);
    const line = Math.max(0, 1 - edge * .88) * Math.min(1, slope * 5);
    const reflect = Math.max(0, light);
    const shade = 13 + elevation * .18 + light * 29 + reflect ** 4 * 98;
    const luminance = shade + line * (88 + reflect * 158);
    const target = index - Math.min(row, Math.round(contour) * 2) * width;
    relief[target] = Math.max(6, Math.min(255, luminance));
    if (water[index + width] || Math.round(contour) > Math.round(terrain[index + width] / 3.6)) {
      relief[target] = Math.max(relief[target], 99 + reflect * 110);
      relief[target + width] = 5;
      relief[target + 2 * width] = 13;
    }
    if (coast) relief[index] = 185;
  }
}

const asset = await sharp(relief, { raw: { width, height, channels: 1 } })
  .resize(2520, 1680).webp({ quality: 74, effort: 6 }).toFile(output);
console.log(`Relief 0°–180° E, 66° N–54° S, ${asset.width} × ${asset.height}, ${asset.size} bytes`);
