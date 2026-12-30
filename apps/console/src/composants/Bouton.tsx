import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Icone, type NomIcone } from './Icone';
import s from './composants.module.css';

export type Variante = 'principal' | 'secondaire' | 'discret' | 'danger';
interface Allure {
  variante?: Variante;
  icone?: NomIcone;
  /** Le bouton principal d'un écran : plus haut, plus lisible. */
  grand?: boolean;
}
const classes = ({ variante = 'principal', grand }: Allure) =>
  [s.bouton, variante === 'principal' ? '' : s[variante], grand ? s.grand : ''].join(' ');

/** Par défaut `type="button"` : écrivez `type="submit"` dans un formulaire. */
export function Bouton({
  variante = 'principal',
  icone,
  grand,
  type = 'button',
  className = '',
  children,
  ...props
}: ComponentProps<'button'> & Allure) {
  return (
    <button type={type} className={`${classes({ variante, grand })} ${className}`} {...props}>
      {icone && <Icone nom={icone} />}
      {children}
    </button>
  );
}

export function LienBouton({
  variante = 'principal',
  icone,
  grand,
  className = '',
  children,
  ...props
}: ComponentProps<typeof Link> & Allure) {
  return (
    <Link className={`${classes({ variante, grand })} ${className}`} {...props}>
      {icone && <Icone nom={icone} />}
      {children}
    </Link>
  );
}
