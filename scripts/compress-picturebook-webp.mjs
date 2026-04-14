/**
 * Re-encode picturebook/*.webp so each file is < 1 MiB, same pixel dimensions.
 * Run: npx --yes -p sharp node scripts/compress-picturebook-webp.mjs
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "assets", "img", "picturebook");
const maxBytes = 1024 * 1024; // 1 MiB

async function encodeUnderLimit(inputBuffer) {
  let lo = 1;
  let hi = 90;
  let best = null;
  let bestQ = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const out = await sharp(inputBuffer)
      .webp({ quality: mid, effort: 6, smartSubsample: true })
      .toBuffer();
    if (out.length <= maxBytes) {
      best = out;
      bestQ = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best) return { buffer: best, quality: bestQ, resized: false };

  let meta = await sharp(inputBuffer).metadata();
  let width = meta.width;
  const minW = 800;
  let last = await sharp(inputBuffer).webp({ quality: 60, effort: 6 }).toBuffer();
  while (last.length > maxBytes && width > minW) {
    width = Math.floor(width * 0.9);
    last = await sharp(inputBuffer)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 72, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (last.length > maxBytes) {
    last = await sharp(inputBuffer)
      .resize({ width: minW, withoutEnlargement: true })
      .webp({ quality: 50, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  return { buffer: last, quality: null, resized: true };
}

const names = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".webp"));
if (!names.length) {
  console.error("No .webp files in", dir);
  process.exit(1);
}

let ok = 0;
for (const name of names) {
  const fp = path.join(dir, name);
  const inputBuffer = fs.readFileSync(fp);
  const { buffer, quality, resized } = await encodeUnderLimit(inputBuffer);
  fs.writeFileSync(fp, buffer);
  const mb = (buffer.length / (1024 * 1024)).toFixed(3);
  console.log(
    `${name}\t${buffer.length} bytes (${mb} MiB)\tq=${quality ?? "n/a"}${resized ? "\t[also resized — see script]" : ""}`,
  );
  if (buffer.length < maxBytes) ok++;
}

console.log(`\nDone: ${ok}/${names.length} under 1 MiB.`);
