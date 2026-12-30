/** La seule sortie d'une image : session exigée, rien en cache, et le même « introuvable » pour tous les refus. */
import { lireImage } from '@/serveur/images';
import { base, sessionCourante } from '@/serveur/next';

const PRUDENCE = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'",
};

export async function GET(requete: Request, { params }: { params: Promise<{ empreinte: string }> }) {
  const { empreinte } = await params;
  const session = await sessionCourante();
  const demande = new URL(requete.url).searchParams;
  const octets = session
    ? lireImage({ db: (await base()).db, session }, empreinte, demande.get('taille') === 'vignette')
    : null;
  if (!octets) {
    return new Response('Introuvable.', {
      status: 404,
      headers: { ...PRUDENCE, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  const entetes: Record<string, string> = { ...PRUDENCE, 'Content-Type': 'image/webp' };
  if (demande.has('telecharger')) {
    // Pas de nom ici : celui du lien (le numéro de la fiche) est gardé.
    entetes['Content-Disposition'] = 'attachment';
  }
  return new Response(new Uint8Array(octets), { headers: entetes });
}
