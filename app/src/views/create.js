/** One door for every "new" button and for opening any document. */
import { store } from '../core/store.js';
import { HAS_LINES } from '../core/docs.js';
import { pickFiles } from '../ui/dom.js';
import { fail } from '../ui/overlay.js';

export async function create(kind, preset = {}) {
  try {
    if (kind === '@customer' || kind === '@vendor') return await (await import('./records.js')).editContact({ kind: kind.slice(1), ...preset });
    if (kind === '@item') return await (await import('./records.js')).editItem(preset);
    if (kind === '@account') return await (await import('./records.js')).editAccount(preset);
    if (kind === '@payroll') return (await import('./payroll.js')).payrollForm(preset);
    if (kind === '@xml') { const files = await pickFiles('.xml,.zip', true); if (files.length) await (await import('./sat.js')).loadXml(files); return null; }
    if (kind === '@bank') return (await import('./bank.js')).importStatement();
    if (kind === '@excel') return (await import('./policies.js')).importPolicies();
    if (kind === '@contacts') return (await import('./records.js')).importContacts(preset.kind || 'customer');
    if (HAS_LINES.includes(kind)) return (await import('./docform.js')).docForm({ type: kind, ...preset });
    if (kind === 'payroll') return (await import('./payroll.js')).payrollForm(preset);
    return (await import('./moneyforms.js')).moneyForm({ type: kind, ...preset });
  } catch (e) { fail(e); return null; }
}
export function openTxn(id) { const t = store.txns.get(id); if (t) create(t.type, structuredClone(t)); else fail(new Error('Ese documento ya no existe.')); }
