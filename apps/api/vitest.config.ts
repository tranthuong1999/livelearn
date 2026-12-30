import { defineConfig } from 'vitest/config';

// Test tích hợp khởi động MongoDB thật nên cần thời gian hơn mặc định.
export default defineConfig({ test: { testTimeout: 30_000, globalSetup: './vitest.global-setup.ts' } });
