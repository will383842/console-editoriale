import type { Page } from './plan.ts';
import type { Reglages } from './reglages.ts';

/** Person à l'accueil, Article sur la page d'un article. À n'appeler que si le site est indexable. */
export function donneesStructurees(page: Page, reglages: Reglages): Record<string, unknown> | null {
  const personne = reglages.nom ? { '@type': 'Person', name: reglages.nom, url: `${reglages.url}/` } : null;
  if (page.genre === 'accueil') return personne && { '@context': 'https://schema.org', ...personne };
  const article = page.article;
  if (!article) return null;
  const auteur = article.auteur ? { '@type': 'Person', name: article.auteur } : personne;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: page.titre,
    url: `${reglages.url}${page.chemin}`,
    ...(article.date && { datePublished: article.date }),
    ...(auteur && { author: auteur }),
  };
}
