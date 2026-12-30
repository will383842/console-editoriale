import { Icone } from './Icone';
import s from './gabarit.module.css';

/** Le signe de la console : une lampe allumée. */
export function Marque() {
  return (
    <p className={s.marque}>
      <span className={s.signe}>
        <Icone nom="allume" taille={20} />
      </span>
      Console
    </p>
  );
}
