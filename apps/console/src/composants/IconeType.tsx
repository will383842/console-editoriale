import { Icone, iconeType, rangTypeAjoute } from './Icone';
import s from './icones.module.css';

/** La pastille d'un type : son icône sur sa teinte douce. `data-type` ou `data-ajoute` choisit la teinte. */
export function IconeType({ type, taille = 'm' }: { type: string; taille?: 's' | 'm' | 'l' }) {
  return (
    <span className={`${s.type} ${s[taille]}`} data-type={type} data-ajoute={rangTypeAjoute(type) ?? undefined} aria-hidden="true">
      <Icone nom={iconeType(type)} taille={{ s: 18, m: 22, l: 30 }[taille]} />
    </span>
  );
}
