import type { Blocage, CodeBlocage, Resultat } from './types';

export const blocage = (code: CodeBlocage, message: string, plus: Partial<Blocage> = {}): Blocage =>
  ({ code, message, ...plus });
export const succes = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
export const refus = <T>(...blocages: Blocage[]): Resultat<T> => ({ ok: false, blocages });

export const ROLE_INSUFFISANT = blocage('role_insuffisant', 'Seul le propriétaire peut faire ce geste.');
export const ARCHIVEE = blocage('archivee', 'Cette fiche est archivée.');
export const NIVEAU_JAMAIS = blocage('niveau_jamais', 'Cette fiche est au niveau « jamais ».');
