import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Blocs, LienOriginal, Meta, Texte } from '../../composants/Blocs.tsx';
import { Cadre } from '../../composants/Cadre.tsx';
import { donneesStructurees } from '../../lib/donnees-structurees.ts';
import { site } from '../../lib/site.ts';
import { extrait, jsonSur, paragraphes } from '../../lib/texte.ts';

// Une seule route : seules les pages du plan sont créées.
export const dynamicParams = false;

export function generateStaticParams() {
  return site().plan.pages.map((p) => ({ page: p.chemin.split('/').filter(Boolean) }));
}

type Props = { params: Promise<{ page?: string[] }> };

async function trouver({ params }: Props) {
  const segments = (await params).page ?? [];
  const chemin = segments.length ? `/${segments.join('/')}/` : '/';
  return site().plan.pages.find((p) => p.chemin === chemin) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await trouver(props);
  const { reglages, plan, indexable } = site();
  const titre =
    page.genre === 'accueil' && !plan.enPreparation
      ? (reglages.nom ?? page.titre)
      : [page.titre, !plan.enPreparation && reglages.nom].filter(Boolean).join(' · ');
  const description = page.article ? extrait(page.article.texte, 160) : undefined;
  const indexer = indexable && !page.horsIndex;
  const image = reglages.url && !plan.enPreparation ? `${reglages.url}/partage.png` : null;
  return {
    title: titre,
    description,
    robots: { index: indexer, follow: indexer },
    alternates: indexer ? { canonical: `${reglages.url}${page.chemin}` } : undefined,
    openGraph: image
      ? {
          title: titre,
          description,
          locale: 'fr_FR',
          type: page.article ? 'article' : 'website',
          url: `${reglages.url}${page.chemin}`,
          images: [{ url: image, width: 1200, height: 630, alt: reglages.nom ?? titre }],
        }
      : undefined,
    twitter: image ? { card: 'summary_large_image', images: [image] } : undefined,
  };
}

export default async function PageDuSite(props: Props) {
  const page = await trouver(props);
  const { reglages, plan, indexable } = site();
  const donnees = indexable && !page.horsIndex ? donneesStructurees(page, reglages) : null;
  const article = page.article;

  return (
    <Cadre page={page} plan={plan} reglages={reglages}>
      {page.genre === 'accueil' && plan.enPreparation && (
        <div className="attente">
          <h1>Site en préparation</h1>
          <p>Ce site sera bientôt disponible.</p>
        </div>
      )}
      {page.genre === 'accueil' && !plan.enPreparation && <h1 className="titre-accueil">{reglages.nom ?? page.titre}</h1>}
      {page.genre === 'public' && <h1>{page.titre}</h1>}
      {(page.genre === 'rubrique' || page.genre === 'contact' || page.genre === 'mentions') && <h1>{page.titre}</h1>}

      {article && (
        <article className="article">
          <h1>{page.titre}</h1>
          <Meta element={article} />
          <Texte texte={article.texte} />
          <LienOriginal element={article} libelle="Lire l’original" />
          <p><a className="retour" href="/articles/">Tous les articles</a></p>
        </article>
      )}
      {page.genre === 'contact' && (
        <p>
          Pour écrire : <a className="original" href={`mailto:${reglages.contact}`}>{reglages.contact}</a>
        </p>
      )}
      {page.genre === 'mentions' && (
        <div className="article">
          {paragraphes(reglages.mentions ?? '').map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}
      <Blocs blocs={page.blocs} plan={plan} />

      {donnees && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSur(donnees) }} />}
    </Cadre>
  );
}
