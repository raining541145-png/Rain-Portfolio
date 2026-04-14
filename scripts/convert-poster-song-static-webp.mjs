/**
 * 宋时意蕴静态海报：JPG → WebP q=85，删除原 JPG
 * node scripts/convert-poster-song-static-webp.mjs
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const posterDir = path.join(__dirname, "..", "assets", "img", "poster");

const files = ["梅花改-100.jpg", "桂花-100.jpg", "新荷花-100.jpg"];

async function main() {
  for (const name of files) {
    const input = path.join(posterDir, name);
    if (!fs.existsSync(input)) {
      console.error("Missing:", input);
      process.exitCode = 1;
      continue;
    }
    const base = name.replace(/\.(jpe?g)$/i, "");
    const output = path.join(posterDir, `${base}.webp`);
    await sharp(input).webp({ quality: 85 }).toFile(output);
    fs.unlinkSync(input);
    console.log("OK", name, "→", path.basename(output), "(jpg removed)");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
