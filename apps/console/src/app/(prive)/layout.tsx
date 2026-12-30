import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import s from '@/composants/gabarit.module.css';
import { Menu } from '@/composants/Menu';
import { TOUS } from '@/serveur/roles';
import { exigerSession } from '@/serveur/next';
import { deconnexion } from '../actions';

const ROLES = { proprietaire: 'Propriétaire', assistant: 'Assistant', lecteur: 'Lecteur' };

export default async function Gabarit({ children }: { children: React.ReactNode }) {
  const { session } = await exigerSession(TOUS);
  const { nom, role } = session.compte;
  return (
    <div className={s.cadre}>
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      <header className={s.entete}>
        <div>
          <p className={s.marque}>Console</p>
          <p className={s.qui}>
            {nom} · {ROLES[role]}
          </p>
        </div>
        <form action={deconnexion}>
          <BoutonEnvoi variante="secondaire">
            Se déconnecter
          </BoutonEnvoi>
        </form>
      </header>
      <Menu role={role} />
      <main className={s.contenu} id="contenu" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
