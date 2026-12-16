#!/usr/bin/env node
// data/paket altındaki günleri tarar, uygulamanın okuyacağı data/index.json'u yazar.
import { readdir, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
await mkdir(join(kok, 'data', 'paket'), { recursive: true });
const gunler = (await readdir(join(kok, 'data', 'paket')))
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.slice(0, 10))
  .sort()
  .reverse()
  .slice(0, 3); // uygulamada en fazla son 3 gün görünür (eski dosyalar depoda kalır)
await writeFile(join(kok, 'data', 'index.json'), JSON.stringify({ gunler }, null, 2), 'utf8');
console.log(`Dizin: ${gunler.length} gün`);
