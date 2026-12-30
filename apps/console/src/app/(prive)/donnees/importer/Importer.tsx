'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Bouton } from '@/composants/Bouton';
import { Case, Champ, Liste } from '@/composants/Champ';
import { Message } from '@/composants/Message';
import { faireImport, voirImport } from '../actions';
import { pluriel } from '../dates';
import s from '../ecran.module.css';
import { Retour } from '../Retour';
import type { ApercuEcran } from '../serveur/import';
import type { Reponse } from '../serveur/reponse';

const RUBRIQUES: Record<string, string> = {
  type: 'type', titre: 'titre', titrePublic: 'titre public', resume: 'résumé', source: 'source', auteur: 'auteur',
  dateEvenement: 'date', lien: 'lien', droits: 'droits', personnes: 'personnes citées', publics: 'publics',
  etiquettes: 'étiquettes', niveau: 'niveau', dependances: 'dépendances', reponsesRequises: 'réponses requises',
  signal: 'signal', risque: 'risque', supports: 'supports', rappelLe: 'rappel', versions: 'texte ou image',
  partageeAvecAssistant: 'partage avec l’assistant', archiveeLe: 'archivage', allumee: 'allumée → éteinte',
};
const MONTRES = 100;
const MAX = 60 * 1024 * 1024;

interface Choix {
  fichier: File | null;
  typeParDefaut: string;
  garderValidations: boolean;
  remplacer: string[];
}

function formulaire(c: Choix, empreinte = ''): FormData {
  const f = new FormData();
  if (c.fichier) f.set('fichier', c.fichier);
  f.set('typeParDefaut', c.typeParDefaut);
  if (c.garderValidations) f.set('garderValidations', 'oui');
  for (const numero of c.remplacer) f.append('remplacer', numero);
  f.set('empreinte', empreinte);
  return f;
}

export function Importer({ types }: { types: { valeur: string; libelle: string }[] }) {
  const [choix, setChoix] = useState<Choix>({
    fichier: null,
    typeParDefaut: types[0]?.valeur ?? '',
    garderValidations: false,
    remplacer: [],
  });
  const [apercu, setApercu] = useState<ApercuEcran | null>(null);
  const [etat, setEtat] = useState<Reponse<unknown>>({});
  const [envoi, lancer] = useTransition();

  const voir = (voulu: Choix) =>
    lancer(async () => {
      setEtat({});
      const reponse = await voirImport(formulaire(voulu));
      setApercu(reponse.donnees ?? null);
      setEtat(reponse);
    });
  /** Changer un choix refait l'aperçu : ce qui est montré est toujours ce qui sera écrit. */
  const changer = (partie: Partial<Choix>) => {
    const voulu = { ...choix, ...partie };
    setChoix(voulu);
    setEtat({});
    if (apercu) voir(voulu);
  };
  const importer = () =>
    lancer(async () => {
      const reponse = await faireImport(formulaire(choix, apercu!.empreinte));
      setEtat(reponse);
      if (reponse.succes) setApercu(null);
    });

  const aEcrire = apercu ? apercu.nouvelles.length + apercu.presentes.filter((p) => p.remplacer).length : 0;
  const differentes = apercu?.presentes.filter((p) => p.differences.length > 0) ?? [];
  const identiques = apercu ? apercu.presentes.length - differentes.length : 0;

  return (
    <>
      <section className={`${s.bloc} ${s.etroit}`}>
        <p>Une sauvegarde complète, un fichier d’activation ou un tableau. Rien ne sera allumé.</p>
        <Champ
          libelle="Fichier à importer"
          aide="60 Mo au plus. Les images du fichier sont réduites et nettoyées à l’entrée."
          type="file"
          accept=".json,.csv,application/json,text/csv"
          onChange={(e) => {
            const fichier = e.target.files?.[0] ?? null;
            // Au-delà, l'envoi serait coupé avant d'arriver.
            const trop = !!fichier && fichier.size > MAX;
            setApercu(null);
            setEtat(trop ? { erreur: 'Ce fichier est trop gros : 60 Mo au plus.' } : {});
            setChoix({ ...choix, fichier: trop ? null : fichier, remplacer: [] });
          }}
        />
        <Liste
          libelle="Type des fiches sans type"
          choix={types}
          value={choix.typeParDefaut}
          onChange={(e) => changer({ typeParDefaut: e.target.value })}
        />
        <Case
          libelle="Garder les validations du fichier"
          checked={choix.garderValidations}
          onChange={(e) => changer({ garderValidations: e.target.checked })}
        />
        <Bouton
          icone="a_valider"
          variante={apercu ? 'secondaire' : 'principal'}
          disabled={!choix.fichier || envoi}
          onClick={() => voir(choix)}
        >
          Voir l’aperçu
        </Bouton>
      </section>

      <Retour etat={etat} />
      {etat.succes && (
        <p>
          <Link href="/bibliotheque" className={s.action}>
            Voir les fiches
          </Link>
        </p>
      )}

      {apercu && (
        <section className={s.bloc} aria-labelledby="apercu">
          <h2 id="apercu">
            Aperçu : {pluriel(apercu.nouvelles.length, 'nouvelle')}, {apercu.presentes.length} déjà là
          </h2>
          {apercu.erreurs.length > 0 && (
            <Message ton="probleme">
              <p>{pluriel(apercu.erreurs.length, 'problème')}. Ce qui est signalé ne sera pas importé.</p>
              <ul className={s.puces}>
                {apercu.erreurs.map((e, i) => (
                  <li key={i}>
                    {e.endroit && `${e.endroit} : `}
                    {e.message}
                  </li>
                ))}
              </ul>
            </Message>
          )}
          {apercu.images > 0 && <p>{pluriel(apercu.images, 'image arrive', 'images arrivent')} avec ces fiches.</p>}
          <ul className={s.puces}>
            {apercu.avertissements.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>

          {apercu.nouvelles.length > 0 && (
            <details className={s.replie} open={apercu.nouvelles.length <= 10}>
              <summary>Fiches nouvelles ({apercu.nouvelles.length})</summary>
              <ul className={s.liste}>
                {apercu.nouvelles.slice(0, MONTRES).map((n) => (
                  <li key={n.numero}>
                    <span>
                      <strong>{n.numero}</strong> {n.titre}
                    </span>
                  </li>
                ))}
              </ul>
              {apercu.nouvelles.length > MONTRES && <p>Et {apercu.nouvelles.length - MONTRES} autres.</p>}
            </details>
          )}

          {differentes.length > 0 && (
            <>
              <h3>Déjà là, mais différentes</h3>
              <p className={s.doux}>Cochez celles à remplacer. Les autres ne changent pas.</p>
              <ul className={s.liste}>
                {differentes.slice(0, MONTRES).map((p) => (
                  <li key={p.numero}>
                    <div className={s.plein}>
                      <Case
                        libelle={`Remplacer ${p.numero} · ${p.titre}`}
                        checked={choix.remplacer.includes(p.numero)}
                        disabled={envoi}
                        onChange={(e) =>
                          changer({
                            remplacer: e.target.checked
                              ? [...choix.remplacer, p.numero]
                              : choix.remplacer.filter((n) => n !== p.numero),
                          })
                        }
                      />
                      <p className={s.doux}>
                        Change : {p.differences.map((d) => RUBRIQUES[d.champ] ?? d.champ).join(', ')}
                        {apercu.niveauxGardes.includes(p.numero) &&
                          '. Le niveau reste le même : changez-le sur la fiche, un cran à la fois.'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              {differentes.length > 1 && (
                <Bouton
                  variante="discret"
                  disabled={envoi}
                  onClick={() => changer({ remplacer: differentes.map((p) => p.numero) })}
                >
                  Tout cocher
                </Bouton>
              )}
            </>
          )}
          {identiques > 0 && <p>{pluriel(identiques, 'fiche identique', 'fiches identiques')} : rien à faire.</p>}
          {apercu.champsIgnores.length > 0 && (
            <details className={s.replie}>
              <summary>Informations non reprises ({apercu.champsIgnores.length})</summary>
              <ul className={s.puces}>
                {apercu.champsIgnores.slice(0, MONTRES).map((c, i) => (
                  <li key={i}>
                    {c.champ} {c.valeur}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {aEcrire > 0 ? (
            <Bouton grand icone="televerser" disabled={envoi} onClick={importer}>
              Importer {pluriel(aEcrire, 'fiche')}
            </Bouton>
          ) : (
            <p>
              <strong>Rien à importer.</strong>
            </p>
          )}
        </section>
      )}
    </>
  );
}
