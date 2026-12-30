import { sessionCourante } from '@/serveur/next';

/** Dit seulement si la session est ouverte : après un envoi sans réponse, l'écran sait quoi conseiller. */
export async function GET() {
  return Response.json({ ouverte: (await sessionCourante()) !== null });
}
