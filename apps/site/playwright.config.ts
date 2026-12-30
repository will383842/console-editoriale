import { defineConfig, devices } from '@playwright/test';
import { adresse, CAS, type NomCas } from './e2e/cas.ts';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  webServer: (Object.keys(CAS) as NomCas[]).map((nom) => ({
    command: `node scripts/servir.ts sorties-essai/${nom} ${CAS[nom].port}`,
    url: adresse(nom),
    reuseExistingServer: false,
  })),
  projects: [
    { name: 'ordinateur', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'telephone', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 740 } } },
  ],
});
