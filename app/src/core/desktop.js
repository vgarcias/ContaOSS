/** What changes when the pages run inside the desktop program: a dated copy of the books beside it, and a safe way to close. */
import { backupOf } from './db.js';
import { today } from './dates.js';

export const desktop = globalThis.desktop || null;
/** The program keeps everything in a folder of its own: beside it, or in the person's folder when it comes from the Microsoft Store. */
export const store = !!desktop?.store;
const where = store ? 'dentro de tu carpeta de usuario' : 'junto al programa';
export const dataPlace = `la carpeta ContaOSS-Datos, ${where}`;
export const backupPlace = `la carpeta ContaOSS-Datos, Respaldos, ${where}`;
let done = 0; let timer = null; let problem = null; const listeners = new Set();
export const backupProblem = () => problem;
export const onBackup = (fn) => listeners.add(fn);
/** Writes today's copy if anything changed since the last one. */
export async function backupNow(store) {
  clearTimeout(timer); timer = null; if (!desktop || !store.companyId || !store.txns.size) return;
  const key = `${store.companyId}|${store.version}`; if (done === key) return;
  try { await desktop.backup({ id: store.companyId, rfc: store.company.rfc, day: today(), text: JSON.stringify(backupOf(store)) }); done = key; problem = null; } catch (e) { const first = !problem; problem = e; if (first) for (const fn of listeners) fn(e); }
}
export function backupSoon(store) { if (desktop && !timer) timer = setTimeout(() => backupNow(store), 60000); }
