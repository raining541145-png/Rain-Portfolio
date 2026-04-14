/**
 * Recursively convert raster images under assets/img to WebP (quality ~85),
 * delete originals. Skip .webp and .svg. Detect basename collisions.
 * Then update references in HTML/CSS/JS (excluding node_modules / .git).
 *
 * Run from project root: node scripts/convert-assets-img-to-webp.mjs
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..");
const imgRoot = path.join(projectRoot, "assets", "img");

const SKIP_EXT = new Set([".webp", ".svg"]);
const RASTER_EXT = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".bmp",
  ".tif",
  ".tiff",
  ".avif",
]);

function walkFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function relPosix(fromRoot, absPath) {
  return path.relative(fromRoot, absPath).split(path.sep).join("/");
}

function webpOutPath(filePath) {
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const base = path.basename(filePath, ext);
  return path.join(dir, `${base}.webp`);
}

function collectConversions(files) {
  const toConvert = [];
  for (const fp of files) {
    const lext = path.extname(fp).toLowerCase();
    if (SKIP_EXT.has(lext)) continue;
    if (!RASTER_EXT.has(lext)) continue;
    toConvert.push(fp);
  }
  const byTarget = new Map();
  for (const fp of toConvert) {
    const target = webpOutPath(fp);
    if (!byTarget.has(target)) byTarget.set(target, []);
    byTarget.get(target).push(fp);
  }
  const collisions = [];
  for (const [target, sources] of byTarget) {
    if (sources.length > 1) collisions.push({ target, sources });
  }
  if (collisions.length) {
    console.error("Basename collision(s): multiple files would become the same .webp:");
    for (const c of collisions) {
      console.error(c.target, "<-", c.sources.join("\n  "));
    }
    process.exit(1);
  }
  return toConvert;
}

async function convertAll(toConvert) {
  const map = [];
  for (const fp of toConvert) {
    const outPath = webpOutPath(fp);
    const oldRel = relPosix(projectRoot, fp);
    const newRel = relPosix(projectRoot, outPath);
    await sharp(fp).webp({ quality: 85, effort: 4, smartSubsample: true }).toFile(outPath);
    fs.unlinkSync(fp);
    map.push({ from: oldRel, to: newRel });
    console.log(`${oldRel} -> ${newRel}`);
  }
  return map;
}

const SKIP_DIRS = new Set(["node_modules", ".git", ".specstory"]);

function walkProjectFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkProjectFiles(full));
    else {
      const ext = path.extname(ent.name).toLowerCase();
      if ([".html", ".css", ".js", ".json"].includes(ext)) out.push(full);
    }
  }
  return out;
}

function updateReferences(map) {
  if (!map.length) return { files: 0, replacements: 0 };
  const sorted = [...map].sort((a, b) => b.from.length - a.from.length);
  const allFiles = walkProjectFiles(projectRoot);
  let total = 0;
  let touched = 0;
  for (const file of allFiles) {
    let text = fs.readFileSync(file, "utf8");
    const orig = text;
    for (const { from, to } of sorted) {
      if (!text.includes(from)) continue;
      const n = text.split(from).length - 1;
      text = text.split(from).join(to);
      total += n;
    }
    if (text !== orig) {
      fs.writeFileSync(file, text, "utf8");
      touched++;
    }
  }
  return { files: touched, replacements: total };
}

async function main() {
  if (!fs.existsSync(imgRoot)) {
    console.error("Missing:", imgRoot);
    process.exit(1);
  }
  const allFiles = walkFiles(imgRoot);
  const toConvert = collectConversions(allFiles);
  console.log(`Found ${toConvert.length} file(s) to convert.\n`);
  if (!toConvert.length) {
    console.log("Nothing to do.");
    return;
  }
  const map = await convertAll(toConvert);
  const { files, replacements } = updateReferences(map);
  console.log(`\nReference updates: ${replacements} replacement(s) in ${files} file(s).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
