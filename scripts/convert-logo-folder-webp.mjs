/**
 * assets/img/logo 下所有 PNG → WebP q=85，删除原 PNG
 * node scripts/convert-logo-folder-webp.mjs
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "assets", "img", "logo");

async function main() {
  const names = fs.readdirSync(dir);
  for (const name of names) {
    if (!/\.png$/i.test(name)) continue;
    const input = path.join(dir, name);
    const base = name.replace(/\.png$/i, "");
    const output = path.join(dir, `${base}.webp`);
    await sharp(input).webp({ quality: 85 }).toFile(output);
    fs.unlinkSync(input);
    console.log("OK", name, "→", `${base}.webp`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
