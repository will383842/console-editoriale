'use client';

import { useActionState, useRef, useState } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ } from '@/composants/Champ';
import { garderLaSaisie } from '@/composants/coupure';
import { Message } from '@/composants/Message';
import s from '../usages/suivi.module.css';
import c from '@/composants/composants.module.css';
import { resume } from '../usages/etat';
import { publie } from './actions';

const noter = garderLaSaisie(publie);

type Copie = 'non' | 'faite' | 'a_la_main';

export function Publication({
  fiche, support, versionNumero, texte, jour,
}: { fiche: string; support: string; versionNumero: number; texte: string; jour: string }) {
  const zone = useRef<HTMLTextAreaElement>(null);
  const [copie, setCopie] = useState<Copie>('non');
  const [etat, envoyer, enCours] = useActionState(noter, {});

  async function copier() {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie('faite');
    } catch {
      // Presse-papiers refusé : on sélectionne le texte, et on essaie l'ancienne copie.
      zone.current?.focus();
      zone.current?.select();
      setCopie(document.execCommand?.('copy') ? 'faite' : 'a_la_main');
    }
  }

  return (
    <>
      {texte === '' ? (
        <Message ton="info">Cette fiche n’a pas de texte à copier. Téléchargez l’image.</Message>
      ) : (
        <div className={s.apercu}>
          <div className={c.champ}>
            <label htmlFor="apercu">Ce qui sera copié</label>
            <textarea
              id="apercu" ref={zone} className={c.saisie} readOnly value={texte}
              rows={Math.min(16, Math.max(4, texte.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 40)), 0)))}
            />
          </div>
          <Bouton grand icone="copier" onClick={copier}>
            Copier
          </Bouton>
          {copie === 'faite' && <Message ton="succes">Copié. Collez le texte sur {support}.</Message>}
          {copie === 'a_la_main' && (
            <Message ton="attention">
              La copie automatique est refusée. Le texte est sélectionné : appuyez sur Ctrl+C, ou appui long puis « Copier ».
            </Message>
          )}
        </div>
      )}
      <form action={envoyer} className={`${s.apercu} ${s.formulaire}`}>
        <h2>Une fois publié sur {support}</h2>
        {etat.message && <Message ton="probleme">{resume(etat)}</Message>}
        <input type="hidden" name="fiche" value={fiche} />
        <input type="hidden" name="support" value={support} />
        <input type="hidden" name="versionNumero" value={versionNumero} />
        <input type="hidden" name="texte" value={texte} />
        <Champ libelle="Lien de la publication (facultatif)" name="lien" type="url" defaultValue={etat.valeurs?.lien} erreur={etat.champs?.lien} />
        <Champ
          libelle="Publié le" name="sortiLe" type="date" required max={jour}
          defaultValue={etat.valeurs?.sortiLe || jour} erreur={etat.champs?.sortiLe}
        />
        <BoutonEnvoi variante="secondaire" icone="coche" disabled={enCours}>
          C’est publié
        </BoutonEnvoi>
        <p className={s.doux}>La console ne publie rien. Ce bouton garde seulement une trace.</p>
      </form>
    </>
  );
}
