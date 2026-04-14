/**
 * 星次系列海报：JPG → WebP quality 85
 * 用法：node scripts/convert-poster-star-webp.mjs
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const posterDir = path.join(__dirname, "..", "assets", "img", "poster");

const files = ["玄枵2.jpg", "娵訾2.jpg", "1降娄1.jpg", "2实沈1.jpg", "3鹑尾1.jpg"];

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
    console.log("OK", path.relative(posterDir, output));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
