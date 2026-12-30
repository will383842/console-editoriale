import type { ReactNode } from 'react';
import type { Page, Plan } from '../lib/plan.ts';
import type { Reglages } from '../lib/reglages.ts';

const courant = (actif: boolean) => (actif ? ('page' as const) : undefined);

export function Cadre({ page, plan, reglages, children }: { page: Page; plan: Plan; reglages: Reglages; children: ReactNode }) {
  const mentions = plan.pages.find((p) => p.genre === 'mentions');
  const dansRubrique = (chemin: string) => page.chemin.startsWith(chemin);
  return (
    <>
      <a className="evitement" href="#contenu">Aller au contenu</a>
      {!plan.enPreparation && (
        <header className="entete">
          <div className="colonne">
            {reglages.nom
              ? <a className="nom" href="/" aria-current={courant(page.chemin === '/')}>{reglages.nom}</a>
              : <a className="nom" href="/" aria-current={courant(page.chemin === '/')}>Accueil</a>}
            {plan.menu.length > 0 && (
              <nav aria-label="Rubriques">
                <ul>
                  {plan.menu.map((m) => (
                    <li key={m.chemin}>
                      <a href={m.chemin} aria-current={courant(dansRubrique(m.chemin))}>{m.titre}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </header>
      )}
      <main id="contenu" className="colonne" tabIndex={-1}>
        {plan.publics.length > 0 && (page.genre === 'accueil' || page.genre === 'public') && (
          <nav className="entrees" aria-label="Choisir votre entrée">
            <span aria-hidden="true">Vous êtes :</span>
            <ul>
              {page.genre === 'public' && <li><a href="/">Tout voir</a></li>}
              {plan.publics.map((p) => (
                <li key={p.chemin}>
                  <a href={p.chemin} aria-current={courant(p.chemin === page.chemin)}>{p.titre}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {children}
      </main>
      {mentions && (
        <footer className="pied">
          <div className="colonne">
            <a href={mentions.chemin} aria-current={courant(page.genre === 'mentions')}>{mentions.titre}</a>
          </div>
        </footer>
      )}
    </>
  );
}
