import { useId, type ComponentProps, type ReactNode } from 'react';
import s from './composants.module.css';

interface Habillage {
  libelle: string;
  aide?: string;
  erreur?: string;
}

function Enveloppe({
  id,
  libelle,
  aide,
  erreur,
  children,
}: Habillage & { id: string; children: (decrit: string | undefined) => ReactNode }) {
  const decrit = [aide && `${id}-aide`, erreur && `${id}-erreur`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={s.champ}>
      <label htmlFor={id}>{libelle}</label>
      {aide && (
        <p className={s.aide} id={`${id}-aide`}>
          {aide}
        </p>
      )}
      {children(decrit)}
      {erreur && (
        <p className={s.erreur} id={`${id}-erreur`}>
          {erreur}
        </p>
      )}
    </div>
  );
}

export function Champ({ libelle, aide, erreur, ...props }: Habillage & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Enveloppe id={id} libelle={libelle} aide={aide} erreur={erreur}>
      {(decrit) => (
        <input {...props} id={id} className={s.saisie} aria-describedby={decrit} aria-invalid={!!erreur || undefined} />
      )}
    </Enveloppe>
  );
}

export function ZoneTexte({ libelle, aide, erreur, rows = 5, ...props }: Habillage & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Enveloppe id={id} libelle={libelle} aide={aide} erreur={erreur}>
      {(decrit) => (
        <textarea
          {...props}
          rows={rows}
          id={id}
          className={s.saisie}
          aria-describedby={decrit}
          aria-invalid={!!erreur || undefined}
        />
      )}
    </Enveloppe>
  );
}

export function Liste({
  libelle,
  aide,
  erreur,
  choix,
  ...props
}: Habillage & ComponentProps<'select'> & { choix: { valeur: string; libelle: string }[] }) {
  const id = useId();
  return (
    <Enveloppe id={id} libelle={libelle} aide={aide} erreur={erreur}>
      {(decrit) => (
        <select {...props} id={id} className={s.saisie} aria-describedby={decrit} aria-invalid={!!erreur || undefined}>
          {choix.map((c) => (
            <option key={c.valeur} value={c.valeur}>
              {c.libelle}
            </option>
          ))}
        </select>
      )}
    </Enveloppe>
  );
}

export function Case({ libelle, ...props }: { libelle: string } & ComponentProps<'input'>) {
  return (
    <label className={s.case}>
      <input type="checkbox" {...props} />
      <span>{libelle}</span>
    </label>
  );
}
