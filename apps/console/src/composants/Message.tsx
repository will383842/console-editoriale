import type { ReactNode } from 'react';
import s from './composants.module.css';
import type { Ton } from './Etiquette';

/** Les problèmes sont annoncés tout de suite aux lecteurs d'écran. */
export function Message({ ton = 'info', children }: { ton?: Ton; children: ReactNode }) {
  return (
    <div className={`${s.message} ${s[ton]}`} role={ton === 'probleme' ? 'alert' : 'status'}>
      <div>{children}</div>
    </div>
  );
}
