import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APPLICATION = fileURLToPath(new URL('..', import.meta.url));
export const AUTONOME = path.join(APPLICATION, '.next/standalone/apps/console');
