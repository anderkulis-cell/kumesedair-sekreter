#!/usr/bin/env node
// web/ + data/ (index.json, paket/) dosyalarını site/ klasöründe birleştirir. Barındırmaya bu klasör gider.
// --ornek: gerçek paket yerine data/ornek/ kullanır (yalnızca yerel deneme).
import { cp, rm, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const ornek = process.argv.includes('--ornek');
const site = join(kok, 'site');
await rm(site, { recursive: true, force: true });
await mkdir(join(site, 'data'), { recursive: true });
await cp(join(kok, 'web'), site, { recursive: true });
await mkdir(join(kok, 'data', 'paket'), { recursive: true });
await cp(join(kok, 'data', ornek ? 'ornek/paket' : 'paket'), join(site, 'data', 'paket'), { recursive: true });
await cp(join(kok, 'data', ornek ? 'ornek/index.json' : 'index.json'), join(site, 'data', 'index.json'));
console.log(`site/ hazır${ornek ? ' (ÖRNEK veri)' : ''}`);
