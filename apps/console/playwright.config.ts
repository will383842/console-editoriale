import { defineConfig, devices } from '@playwright/test';

/** La console doit être construite avant (`pnpm build`). Chaque essai a son serveur et sa base : voir e2e/commun.ts. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 45_000,
  reporter: 'list',
  globalSetup: './e2e/avant.ts',
  projects: [
    { name: 'ordinateur', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'telephone', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 740 } } },
  ],
});
