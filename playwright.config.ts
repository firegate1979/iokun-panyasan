import { defineConfig, devices } from '@playwright/test';

// MINISFORUM load rule: one worker, one browser at a time, real D3D11 GPU.
const gpu = !process.env.CI && process.platform === 'win32'
  ? { launchOptions: { args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } }
  : {};

const layouts = [
  { name: 'portrait-390x844', viewport: { width: 390, height: 844 }, device: devices['iPhone 13'] },
  { name: 'landscape-1024x768', viewport: { width: 1024, height: 768 }, device: devices['iPad Mini landscape'] },
  { name: 'landscape-844x390', viewport: { width: 844, height: 390 }, device: devices['iPhone 13 landscape'] },
] as const;

export default defineConfig({
  testDir: './browser-tests',
  workers: 1,
  fullyParallel: false,
  timeout: 180000,
  reporter: 'list',
  use: {
    baseURL: process.env.IOKUN_URL ?? 'http://127.0.0.1:4173/',
    screenshot: 'only-on-failure',
    actionTimeout: 15000,
  },
  projects: layouts.map(({ name, viewport, device }) => ({
    name,
    use: { ...device, browserName: 'chromium' as const, viewport, screen: viewport, ...gpu },
  })),
  webServer: process.env.IOKUN_URL ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: !process.env.CI,
  },
});
