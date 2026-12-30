import type { Page, Plan } from '../lib/plan.ts';

export function Entrees({ page, plan }: { page: Page; plan: Plan }) {
  if (plan.publics.length === 0) return null;
  return (
    <nav className="entrees" aria-label="Choisir votre entrée">
      <span aria-hidden="true">Vous êtes :</span>
      <ul>
        {page.genre === 'public' && <li><a href="/">Tout voir</a></li>}
        {plan.publics.map((p) => (
          <li key={p.chemin}>
            <a href={p.chemin} aria-current={p.chemin === page.chemin ? 'page' : undefined}>{p.titre}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
