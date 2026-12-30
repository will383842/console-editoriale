import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { APPLICATION, AUTONOME } from './chemins';

export default function avant() {
  if (!existsSync(path.join(AUTONOME, 'server.js'))) {
    throw new Error('La console n’est pas construite. Lancez d’abord : pnpm build');
  }
  cpSync(path.join(APPLICATION, '.next/static'), path.join(AUTONOME, '.next/static'), { recursive: true });
}
