import { Message } from '@/composants/Message';
import type { Reponse } from './serveur/reponse';

/** Ce qui s'est passé après un geste. */
export function Retour({ etat }: { etat: Pick<Reponse<unknown>, 'erreur' | 'succes'> }) {
  if (etat.erreur) return <Message ton="probleme">{etat.erreur}</Message>;
  if (etat.succes) return <Message ton="succes">{etat.succes}</Message>;
  return null;
}
