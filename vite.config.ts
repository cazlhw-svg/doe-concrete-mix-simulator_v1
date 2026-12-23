import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The single-file build inlines all JS/CSS into dist/index.html.
 * Remove the `crossorigin` attribute Vite adds to the inlined script so the
 * file opens cleanly via file:// (no CORS check on the module script tag).
 */
function stripCrossoriginFromSingleFile(): Plugin {
  return {
    name: 'strip-crossorigin-from-single-file',
    apply: 'build',
    enforce: 'post',
    writeBundle(options) {
      const outDir = options.dir ?? resolve(process.cwd(), 'dist');
      const htmlPath = resolve(outDir, 'index.html');
      const html = readFileSync(htmlPath, 'utf8');
      const fixed = html.replace(/<script type="module" crossorigin>/g, '<script type="module">');
      if (fixed !== html) writeFileSync(htmlPath, fixed, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), stripCrossoriginFromSingleFile()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
