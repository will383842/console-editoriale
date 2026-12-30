/** Fait enregistrer par le navigateur un fichier reçu de la console. */
export function enregistrer({ nom, type, contenu }: { nom: string; type: string; contenu: Uint8Array }) {
  const adresse = URL.createObjectURL(new Blob([new Uint8Array(contenu)], { type }));
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 10_000);
}
