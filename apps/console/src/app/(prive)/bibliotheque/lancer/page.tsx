import { blocagesGroupe } from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LienBouton } from '@/composants/Bouton';
import { EtatVide } from '@/composants/EtatVide';
import { Icone } from '@/composants/Icone';
import { IconeType } from '@/composants/IconeType';
import { Message } from '@/composants/Message';
import { lireFiche, type FicheLue } from '@/serveur/fiches';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { lancerGroupe } from '../../fiches/actions';
import { Apercu, CeQuEteindreNeRetirePas, Defilant } from '../../fiches/Apercu';
import s from '../../fiches/fiches.module.css';
import { Geste } from '../../fiches/Geste';
import { apercuPublic, contexte } from '../../fiches/regles';
import { jourEcrit } from '../../fiches/textes';

export const metadata: Metadata = { title: 'Allumer ensemble' };

const liste = (chemin: string, numeros: string[]) =>
  `${chemin}?${new URLSearchParams(numeros.map((n) => ['n', n]))}`;

export default async function Page({ searchParams }: { searchParams: Promise<{ n?: string | string[] }> }) {
  const lecture = await exigerSession(PROPRIETAIRE);
  const demandes = [...new Set([(await searchParams).n ?? []].flat())].slice(0, 100);
  const lues = demandes.map((n) => lireFiche(lecture, n)).filter((l): l is FicheLue => l !== null);
  const numeros = lues.map((l) => l.fiche.numero);
  const maintenant = new Date().toISOString();
  const ctx = contexte(lecture.db, lecture.session.compte.role, maintenant);
  const raisons = lues.length ? blocagesGroupe(lues.map((l) => l.fiche), ctx) : [];
  const deLaFiche = (n: string) => raisons.filter((r) => r.message.startsWith(`${n} : `));
  const generales = raisons.filter((r) => !numeros.some((n) => r.message.startsWith(`${n} : `)));
  const bloquees = numeros.filter((n) => deLaFiche(n).length > 0).length;
  const types = new Map(listerTypes(lecture.db).map((t) => [t.code, t.nom]));
  const ajouter = (
    <LienBouton variante="secondaire" grand icone="ajouter" href={liste('/bibliotheque', numeros)}>
      {numeros.length ? 'Ajouter d’autres fiches' : 'Choisir des fiches'}
    </LienBouton>
  );

  return (
    <>
      <h1>Allumer ensemble</h1>
      {lues.length === 0 ? (
        <EtatVide titre="Aucune fiche choisie" dessin="recherche" action={ajouter}>
          Cochez des fiches dans la liste, puis revenez ici.
        </EtatVide>
      ) : (
        <>
          <p>Toutes s’allument, ou aucune.</p>
          {raisons.length > 0 ? (
            <Message ton="attention">
              <p>
                {bloquees > 0
                  ? `${bloquees > 1 ? `${bloquees} fiches sur ${lues.length} bloquent` : `1 fiche sur ${lues.length} bloque`}. Réglez ou retirez.`
                  : 'Le lancement est bloqué.'}
              </p>
              {generales.map((r, i) => (
                <p key={i}>
                  {r.message}
                  {r.jusquAu && ` Possible à partir du ${jourEcrit(r.jusquAu)}.`}
                </p>
              ))}
            </Message>
          ) : (
            <Message ton="succes">{`Rien ne bloque : ${lues.length} fiches prêtes.`}</Message>
          )}
          <section className={s.carte} aria-label="Fiches choisies">
            <ul className={s.liste}>
              {lues.map(({ fiche }) => (
                <li key={fiche.numero}>
                  <IconeType type={fiche.type} />
                  <div className={s.membre}>
                    <Link href={`/fiches/${encodeURIComponent(fiche.numero)}`}>{fiche.titre}</Link>{' '}
                    <span className={s.doux}>{fiche.numero}</span>
                    {deLaFiche(fiche.numero).length === 0 ? (
                      <p className={s.pret}>
                        <Icone nom="pret" taille={18} />
                        Rien ne bloque.
                      </p>
                    ) : (
                      <ul className={s.raisons}>
                        {deLaFiche(fiche.numero).map((r, i) => (
                          <li key={i}>
                            {r.message.slice(fiche.numero.length + 3)}
                            {r.fiches?.filter((n) => n !== fiche.numero).map((n) => (
                              <span key={n}>
                                {' '}
                                <Link href={`/fiches/${encodeURIComponent(n)}`}>{n}</Link>
                              </span>
                            ))}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <LienBouton variante="discret" icone="fermer" href={liste('/bibliotheque/lancer', numeros.filter((n) => n !== fiche.numero))}>
                    Retirer<span className="invisible"> {fiche.numero}</span>
                  </LienBouton>
                </li>
              ))}
            </ul>
          </section>
          <div className="rangee">
            {raisons.length === 0 && (
              <Geste
                key={lues.map((l) => l.revision).join()}
                action={lancerGroupe}
                champs={lues.map((l) => ['fiche', `${l.fiche.numero}:${l.revision}`])}
                libelle={`Allumer ces ${lues.length} fiches`}
                variante="principal"
                icone="allume"
                grand
                confirmation={{
                  titre: 'Allumer toutes ces fiches ?',
                  confirmer: 'Oui, tout allumer',
                  contenu: (
                    <Defilant>
                      <p>Voici exactement ce qui sortira :</p>
                      {lues.map(({ fiche }) => {
                        const element = apercuPublic(fiche, maintenant);
                        return element && <Apercu key={fiche.numero} element={element} type={types.get(fiche.type) ?? fiche.type} />;
                      })}
                      <CeQuEteindreNeRetirePas />
                    </Defilant>
                  ),
                }}
              />
            )}
            {ajouter}
          </div>
        </>
      )}
    </>
  );
}
