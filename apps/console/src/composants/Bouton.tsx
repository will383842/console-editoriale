import Link from 'next/link';
import type { ComponentProps } from 'react';
import s from './composants.module.css';

export type Variante = 'principal' | 'secondaire' | 'discret' | 'danger';
const classes = (variante: Variante) => [s.bouton, variante === 'principal' ? '' : s[variante]].join(' ');

/** Par défaut `type="button"` : écrivez `type="submit"` dans un formulaire. */
export function Bouton({
  variante = 'principal',
  type = 'button',
  className = '',
  ...props
}: ComponentProps<'button'> & { variante?: Variante }) {
  return <button type={type} className={`${classes(variante)} ${className}`} {...props} />;
}

export function LienBouton({ variante = 'principal', ...props }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={classes(variante)} {...props} />;
}
