import { LienBouton } from './Bouton';
import { Icone } from './Icone';
import s from './composants.module.css';

/** `adresse(n)` rend le lien de la page n, avec les filtres en cours. */
export function Pagination({ page, pages, adresse }: { page: number; pages: number; adresse: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className={s.pagination} aria-label="Pages">
      <span>
        Page {page} sur {pages}
      </span>
      <span>
        {page > 1 && (
          <LienBouton variante="secondaire" icone="retour" href={adresse(page - 1)}>
            Précédente
          </LienBouton>
        )}{' '}
        {page < pages && (
          <LienBouton variante="secondaire" href={adresse(page + 1)}>
            Suivante <Icone nom="suite" />
          </LienBouton>
        )}
      </span>
    </nav>
  );
}
