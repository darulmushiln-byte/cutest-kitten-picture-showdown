// Cutest Kitten Picture Showdown — entry program.
//
// Writes the entry picture to /output/entry.png. The picture itself is the
// agent-made image shipped beside this file (kitten.jpg): a tiny ginger
// kitten waving hello from inside a peach knitted beanie, in golden-hour
// light. This program's job is to deliver that picture deterministically
// and to prove it passes the competition gate before writing it out:
// a whole JPEG, at most 1 MiB, at most 1024 x 1024 pixels.
//
// It runs offline, reads only the file shipped in this repository, takes
// no input, and writes exactly one file. Running it twice produces the
// byte-identical output.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576;
const MAX_DIMENSION = 1024;
const ASSET_NAME = "kitten.jpg";
const OUTPUT_NAME = "entry.png";

// The grader writes to /output. OUTPUT_DIR exists only so the same program
// can be exercised locally without touching the system /output.
const outputDir = process.env.OUTPUT_DIR ?? "/output";

function jpegDimensions(bytes: Buffer): { width: number; height: number } {
  // Walk JPEG markers until a Start-Of-Frame marker gives width/height.
  // SOF0 (0xC0), SOF1 (0xC1) and SOF2 (0xC2) all carry the same layout.
  let offset = 2; // skip the SOI marker (FF D8)
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) throw new Error("not a JPEG: bad marker prefix");
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + length;
  }
  throw new Error("not a JPEG: no Start-Of-Frame marker found");
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const assetPath = join(here, ASSET_NAME);
  const bytes = readFileSync(assetPath);

  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error(`${ASSET_NAME} is not a JPEG (bad SOI marker)`);
  }
  if (bytes.length > MAX_BYTES) {
    throw new Error(`${ASSET_NAME} is ${bytes.length} bytes, over the 1 MiB gate`);
  }
  const { width, height } = jpegDimensions(bytes);
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new Error(`${ASSET_NAME} is ${width}x${height}, over the 1024x1024 gate`);
  }

  mkdirSync(outputDir, { recursive: true });
  const outPath = join(outputDir, OUTPUT_NAME);
  writeFileSync(outPath, bytes);
  // Verify the write landed whole: the file on disk must match the asset.
  const written = readFileSync(outPath);
  if (written.length !== bytes.length || !written.equals(bytes)) {
    throw new Error(`${outPath} failed verification after writing`);
  }
  console.log(`wrote ${outPath} (${bytes.length} bytes, ${width}x${height})`);
}

main();
