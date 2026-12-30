import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import s from '@/composants/gabarit.module.css';
import { Marque } from '@/composants/Marque';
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
      <header className={s.cote}>
        <Marque />
        <Menu role={role} />
        <div className={s.pied}>
          <p className={s.qui}>
            {nom} · {ROLES[role]}
          </p>
          <form action={deconnexion}>
            <BoutonEnvoi variante="discret" icone="deconnexion">
              <span>Se déconnecter</span>
            </BoutonEnvoi>
          </form>
        </div>
      </header>
      <main className={s.contenu} id="contenu" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
