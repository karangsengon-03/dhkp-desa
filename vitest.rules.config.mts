import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Butuh emulator Firestore — jalankan lewat `npm run test:rules`. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: { include: ['tests/rules/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000 },
});
