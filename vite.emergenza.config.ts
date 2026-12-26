import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ plugins: [preact(), viteSingleFile()], publicDir: false, build: { outDir: 'dist-emergenza', target: 'es2022', assetsInlineLimit: 100_000_000, rollupOptions: { input: 'emergenza.html' } } });
