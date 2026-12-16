#!/usr/bin/env node
// web/ + data/ (index.json, paket/) dosyalarını site/ klasöründe birleştirir. Barındırmaya bu klasör gider.
// --ornek: gerçek paket yerine data/ornek/ kullanır (yalnızca yerel deneme).
import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const ornek = process.argv.includes('--ornek');
const site = join(kok, 'site');
await rm(site, { recursive: true, force: true });
await mkdir(join(site, 'data'), { recursive: true });
await cp(join(kok, 'web'), site, { recursive: true });
const kaynak = join(kok, 'data', ornek ? 'ornek' : '');
const dizin = JSON.parse(await readFile(join(kaynak, 'index.json'), 'utf8'));
await mkdir(join(site, 'data', 'paket'), { recursive: true });
for (const g of dizin.gunler) await cp(join(kaynak, 'paket', g + '.json'), join(site, 'data', 'paket', g + '.json'));
await writeFile(join(site, 'data', 'index.json'), JSON.stringify(dizin, null, 2));
console.log(`site/ hazır${ornek ? ' (ÖRNEK veri)' : ''}: ${dizin.gunler.length} gün`);
