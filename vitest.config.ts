import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'supabase/**/*.test.ts', 'supabase/**/*.test.mjs'], testTimeout: 30_000 } });
