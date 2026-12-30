// Image de partage : le nom sur fond clair, sans photo. Créée à la construction.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { couleur } from '../../lib/couleurs.ts';
import { site } from '../../lib/site.ts';

export const dynamic = 'force-static';

const police = (poids: 400 | 700) => ({
  name: 'Manrope',
  data: readFileSync(join(process.cwd(), 'src/polices', `manrope-latin-${poids}-normal.woff`)),
  weight: poids,
});

export function GET() {
  const { reglages, plan } = site();
  // Seuls les caractères de la police : sinon le générateur irait en chercher une ailleurs.
  const nom = plan.enPreparation ? '' : (reglages.nom ?? '').replace(/[^\x20-\x7E\u00A0-\u00FF\u0152\u0153\u2019]/g, '').trim();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 96, background: couleur('fond'), fontFamily: 'Manrope' }}>
        <div style={{ width: 120, height: 10, background: couleur('accent'), marginBottom: 48 }} />
        {nom && <div style={{ fontSize: 84, fontWeight: 700, color: couleur('texte'), lineHeight: 1.2 }}>{nom.slice(0, 80)}</div>}
      </div>
    ),
    { width: 1200, height: 630, fonts: [police(400), police(700)] },
  );
}
