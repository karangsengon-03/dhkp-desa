#!/usr/bin/env node
/**
 * scripts/inject-sw-hash.mjs
 *
 * Dijalankan SEBELUM next build via package.json "prebuild".
 * 1. Baca sw.template.js (selalu berisi __BUILD_HASH__)
 * 2. Replace __BUILD_HASH__ dengan timestamp unik
 * 3. Tulis ke public/sw.js (yang dipakai browser)
 *
 * public/sw.js TIDAK di-commit ke git — diabaikan via .gitignore.
 * public/sw.template.js yang di-commit.
 *
 * File ini ESM (.mjs) — bukan CommonJS — agar tidak melanggar rule ESLint
 * @typescript-eslint/no-require-imports tanpa perlu mengubah package.json
 * "type" (yang akan merusak tailwind.config.js & postcss.config.js yang
 * masih CommonJS murni).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const templatePath = path.join(__dirname, '..', 'public', 'sw.template.js');
const outputPath   = path.join(__dirname, '..', 'public', 'sw.js');

if (!fs.existsSync(templatePath)) {
  console.error('[inject-sw-hash] ERROR: sw.template.js tidak ditemukan!');
  process.exit(1);
}

const buildHash = Date.now().toString(36);
const template  = fs.readFileSync(templatePath, 'utf8');
const output    = template.replace(/__BUILD_HASH__/g, buildHash);

fs.writeFileSync(outputPath, output, 'utf8');
console.log(`[inject-sw-hash] sw.js diupdate dengan hash: ${buildHash}`);
