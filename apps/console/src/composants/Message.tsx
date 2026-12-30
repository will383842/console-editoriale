import type { ReactNode } from 'react';
import { Icone, type NomIcone } from './Icone';
import s from './composants.module.css';
import type { Ton } from './Etiquette';

const ICONES: Record<Ton, NomIcone> = {
  neutre: 'info',
  info: 'info',
  succes: 'coche',
  attention: 'alerte',
  probleme: 'alerte',
};

/** Les problèmes sont annoncés tout de suite aux lecteurs d'écran. */
export function Message({ ton = 'info', children }: { ton?: Ton; children: ReactNode }) {
  return (
    <div className={`${s.message} ${s[ton]}`} role={ton === 'probleme' ? 'alert' : 'status'}>
      <Icone nom={ICONES[ton]} />
      <div>{children}</div>
    </div>
  );
}
