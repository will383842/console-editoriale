'use client';

import { useActionState } from 'react';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Case, Champ } from '@/composants/Champ';
import { garderLaSaisie } from '@/composants/coupure';
import { Icone } from '@/composants/Icone';
import { Message } from '@/composants/Message';
import { ajouter, ajouterLien } from './actions';
import { resume } from './etat';
import s from './suivi.module.css';

const noter = garderLaSaisie(ajouter);
const noterLien = garderLaSaisie(ajouterLien);

export function AjouterSortie({
  fiches, supports, jour, vue,
}: { fiches: { numero: string; titre: string }[]; supports: string[]; jour: string; vue: string }) {
  const [etat, envoyer, enCours] = useActionState(noter, {});
  const v = etat.valeurs ?? {};
  return (
    <details className={s.plier} open={etat.message ? true : undefined}>
      <summary><Icone nom="ajouter" /><span>Ajouter un lien</span></summary>
      <div>
        <form action={envoyer} className={s.formulaire}>
          {etat.message && <Message ton="probleme">{resume(etat)}</Message>}
          <input type="hidden" name="vue" value={vue} />
          <Champ
            libelle="Fiche" aide="Tapez son numéro ou choisissez-la." name="fiche" list="fiches-connues"
            required autoComplete="off" defaultValue={v.fiche} erreur={etat.champs?.fiche}
          />
          <datalist id="fiches-connues">
            {fiches.map((f) => (
              <option key={f.numero} value={f.numero}>
                {f.titre}
              </option>
            ))}
          </datalist>
          <Champ
            libelle="Support" name="support" list="supports-connus" required maxLength={60}
            defaultValue={v.support} erreur={etat.champs?.support}
          />
          <datalist id="supports-connus">
            {supports.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <Champ libelle="Lien (facultatif)" name="lien" type="url" defaultValue={v.lien} erreur={etat.champs?.lien} />
          <Champ
            libelle="Sorti le" name="sortiLe" type="date" required max={jour}
            defaultValue={v.sortiLe || jour} erreur={etat.champs?.sortiLe}
          />
          <Case libelle="Tiers, non maîtrisé (repris par quelqu’un d’autre)" name="tiersNonMaitrise" defaultChecked={v.tiersNonMaitrise === 'on'} />
          <BoutonEnvoi disabled={enCours}>Enregistrer</BoutonEnvoi>
        </form>
      </div>
    </details>
  );
}

export function AjouterLienManquant({ id, vue, sujet }: { id: string; vue: string; sujet: string }) {
  const [etat, envoyer, enCours] = useActionState(noterLien, {});
  return (
    <details className={`${s.plier} ${s.sansCadre}`} open={etat.message ? true : undefined}>
      <summary><Icone nom="ajouter" /><span>Ajouter le lien manquant</span></summary>
      <div>
        <form action={envoyer} className={s.formulaire}>
          {etat.message && <Message ton="probleme">{resume(etat)}</Message>}
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="vue" value={vue} />
          <Champ libelle={`Lien pour ${sujet}`} name="lien" type="url" required defaultValue={etat.valeurs?.lien} erreur={etat.champs?.lien} />
          <BoutonEnvoi variante="secondaire" disabled={enCours}>
            Enregistrer le lien
          </BoutonEnvoi>
        </form>
      </div>
    </details>
  );
}
