import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], testTimeout: 30000, pool: 'forks', maxWorkers: 2 }, server: { host: '127.0.0.1' } });
