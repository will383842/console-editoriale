import { construireExportDuSite } from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Icone } from '@/composants/Icone';
import { Onglets } from '@/composants/Onglets';
import { TitreBloc } from '@/composants/TitreBloc';
import { chargerToutesLesFiches } from '@/serveur/fiches';
import { base, exigerSession } from '@/serveur/next';
import { PROPRIETAIRE } from '@/serveur/roles';
import { pluriel, quand, taille } from './dates';
import s from './ecran.module.css';
import { CopieChiffree, Telechargements } from './Exporter';
import { ONGLETS_DONNEES } from './onglets';
import { sauvegardesPourEcran } from './serveur/export';

export const metadata: Metadata = { title: 'Données' };

export default async function Page() {
  const { db } = await exigerSession(PROPRIETAIRE);
  const fiches = chargerToutesLesFiches(db);
  const publiques = construireExportDuSite(fiches, new Date().toISOString()).elements.length;
  const sauvegardes = sauvegardesPourEcran((await base()).dossier);
  const ligne = (v: (typeof sauvegardes)[number]) => (
    <li key={v.nom}>
      <span>
        {quand(v.faiteLe)} <span className={s.doux}>· {taille(v.octets)}</span>
      </span>
      <Link href={`/donnees/restaurer?sauvegarde=${encodeURIComponent(v.nom)}`} className={s.action}>
        <Icone nom="restaurer" taille={18} />
        <span>Restaurer</span><span className="invisible"> la sauvegarde du {quand(v.faiteLe)}</span>
      </Link>
    </li>
  );
  return (
    <>
      <h1>Données</h1>
      <Onglets nom="Données" entrees={ONGLETS_DONNEES} />
      <div className={s.grille}>
        <Telechargements
          fiches={pluriel(fiches.length, 'fiche')}
          publiques={publiques === 0 ? 'rien' : pluriel(publiques, 'fiche')}
        />
        <div className={s.pile2}>
          <CopieChiffree />
          <section className={`${s.bloc} ${s.risque}`}>
            <TitreBloc icone="historique">Sauvegardes</TitreBloc>
            {sauvegardes.length === 0 ? (
              <p>Aucune pour l’instant. La première sera faite après votre prochain changement.</p>
            ) : (
              <>
                <p>Faites toutes seules, gardées sur le serveur.</p>
                <ul className={s.liste}>{sauvegardes.slice(0, 3).map(ligne)}</ul>
                {sauvegardes.length > 3 && (
                  <details className={s.replie}>
                    <summary>Voir les {sauvegardes.length - 3} plus anciennes</summary>
                    <ul className={s.liste}>{sauvegardes.slice(3).map(ligne)}</ul>
                  </details>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
