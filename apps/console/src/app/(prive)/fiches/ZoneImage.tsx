'use client';

/**
 * « Ajouter une image » : glisser, choisir ou photographier. Sans JavaScript, il reste
 * un champ de fichier ordinaire. Le poids et le format sont vérifiés ici, puis au serveur.
 */
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Bouton } from '@/composants/Bouton';
import { Case } from '@/composants/Champ';
import { Icone } from '@/composants/Icone';
import c from '@/composants/composants.module.css';
import { FORMATS_ACCEPTES, FORMAT_REFUSE, reconnaitre } from '@/serveur/formats';
import s from './fiches.module.css';

export interface ImageActuelle {
  empreinte: string;
  largeur: number;
  hauteur: number;
  alt: string;
}

const enMo = (octets: number) => `${(Math.floor((octets / 1024 / 1024) * 10) / 10).toLocaleString('fr-FR')} Mo`;

export function ZoneImage({
  actuelle, limite, envoiLimite, erreur,
}: { actuelle: ImageActuelle | null; limite: number; envoiLimite?: boolean; erreur?: string }) {
  const choix = useRef<HTMLInputElement>(null);
  const appareil = useRef<HTMLInputElement>(null);
  const [apercu, setApercu] = useState<{ adresse: string; nom: string } | null>(null);
  const [probleme, setProbleme] = useState<string>();
  const [survol, setSurvol] = useState(false);
  const champs = () => [choix.current, appareil.current].filter((x): x is HTMLInputElement => x !== null);

  const vider = () => {
    for (const champ of champs()) champ.value = '';
    setApercu(null);
  };
  async function choisir(champ: HTMLInputElement) {
    const fichier = champ.files?.[0];
    setProbleme(undefined);
    // Un seul fichier part : l'autre champ est vidé.
    for (const autre of champs()) if (autre !== champ) autre.value = '';
    if (!fichier) return setApercu(null);
    const debut = new Uint8Array(await fichier.slice(0, 256).arrayBuffer());
    const refus = !reconnaitre(debut)
      ? FORMAT_REFUSE
      : fichier.size > limite
        ? `Cette image est trop grosse : ${enMo(limite)} au plus. Choisissez-en une plus légère.`
        : undefined;
    if (refus) {
      vider();
      return setProbleme(refus);
    }
    const lecteur = new FileReader();
    lecteur.onload = () => setApercu({ adresse: String(lecteur.result), nom: fichier.name });
    lecteur.readAsDataURL(fichier);
  }
  // Une image choisie avant que la page soit prête est montrée aussi.
  useEffect(() => {
    queueMicrotask(() => {
      for (const champ of champs()) if (champ.files?.length) void choisir(champ);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deposer = (e: DragEvent) => {
    e.preventDefault();
    setSurvol(false);
    const fichier = e.dataTransfer.files[0];
    if (!fichier || !choix.current) return;
    const un = new DataTransfer();
    un.items.add(fichier);
    choix.current.files = un.files;
    void choisir(choix.current);
  };
  const montre = probleme ?? erreur;

  return (
    <fieldset
      className={s.zone}
      data-survol={survol || undefined}
      data-fautif={montre ? 'oui' : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={deposer}
    >
      <legend className="invisible">Image</legend>
      <p className={s.question}>
        <Icone nom="televerser" />
        {actuelle ? 'Remplacer l’image' : 'Ajouter une image'}
      </p>
      <p className={c.aide} id="aide-image">
        JPEG, PNG, WebP ou AVIF, {enMo(limite)} au plus. L’image est réduite et nettoyée (lieu, appareil, auteur) :
        l’original n’est pas gardé.
        {envoiLimite && ' Votre envoi entier, texte compris, est limité à 2 Mo.'}
      </p>
      {actuelle && !apercu && (
        <figure className={s.choisie}>
          {/* eslint-disable-next-line @next/next/no-img-element -- pas d'optimiseur : il ignorerait la session. */}
          <img src={`/images/${actuelle.empreinte}?taille=vignette`} alt={actuelle.alt} width={actuelle.largeur} height={actuelle.hauteur} />
          <figcaption>Image actuelle</figcaption>
        </figure>
      )}
      {apercu && (
        <figure className={s.choisie}>
          {/* Un fichier abîmé n'a pas d'aperçu : pas d'image cassée, seulement son nom. */}
          {apercu.adresse && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={apercu.adresse}
              alt="Aperçu de l’image choisie"
              onError={() => setApercu({ adresse: '', nom: apercu.nom })}
            />
          )}
          <figcaption>
            <span>{apercu.nom}</span>
            <Bouton variante="discret" onClick={vider}>
              Ne pas envoyer cette image
            </Bouton>
          </figcaption>
        </figure>
      )}
      <div className={c.champ}>
        <label htmlFor="fichier-image">Choisir un fichier, ou le glisser ici</label>
        <input
          ref={choix}
          id="fichier-image"
          name="fichierImage"
          type="file"
          accept={FORMATS_ACCEPTES}
          className={c.saisie}
          aria-describedby={montre ? 'aide-image erreur-image' : 'aide-image'}
          aria-invalid={montre ? true : undefined}
          onChange={(e) => void choisir(e.currentTarget)}
        />
      </div>
      <div className={`${c.champ} ${s.appareil}`}>
        <label htmlFor="photo-image">Prendre une photo</label>
        <input
          ref={appareil}
          id="photo-image"
          name="photoImage"
          type="file"
          accept="image/*"
          capture="environment"
          className={c.saisie}
          onChange={(e) => void choisir(e.currentTarget)}
        />
      </div>
      {montre && (
        <p className={c.erreur} id="erreur-image" role="alert">
          <Icone nom="alerte" taille={16} />
          {montre}
        </p>
      )}
      {actuelle && <Case libelle="Retirer l’image" name="retirerImage" value="oui" />}
      {actuelle && <p className={c.aide}>Rien ne s’efface : une nouvelle version attendra votre validation.</p>}
    </fieldset>
  );
}
