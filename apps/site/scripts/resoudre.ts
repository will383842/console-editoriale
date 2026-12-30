// Pour Node seul (après la construction) : le noyau écrit ses imports sans « .ts ».
import { registerHooks } from 'node:module';

registerHooks({
  resolve(demande, contexte, suivant) {
    try {
      return suivant(demande, contexte);
    } catch (erreur) {
      if (!demande.startsWith('.')) throw erreur;
      return suivant(`${demande}.ts`, contexte);
    }
  },
});
