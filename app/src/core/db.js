/**
 * Where the books live: this browser's own database (IndexedDB), one small
 * record per document. Nothing is sent anywhere. Open tabs tell each other
 * when something changed, so no record is ever locked by another window.
 */
const NAME = 'contaoss';
const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export class Db {
  constructor() { this.listeners = new Set(); this.state = 'saved'; this.id = Math.random().toString(36).slice(2); }
  async open() {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('companies', { keyPath: 'id' }); r.result.createObjectStore('records'); };
    this.db = await wait(r);
    this.db.onversionchange = () => this.db.close();
    this.channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel(NAME) : null;
    if (this.channel) this.channel.onmessage = (e) => { if (e.data.from !== this.id) this.onRemote?.(e.data.company); };
    navigator.storage?.persist?.().catch(() => {});
  }
  on(fn) { this.listeners.add(fn); }
  set(state, error = null) { this.state = state; this.error = error; for (const fn of this.listeners) fn(state, error); }

  companies() { return wait(this.db.transaction('companies').objectStore('companies').getAll()); }
  saveCompany(c) { return wait(this.db.transaction('companies', 'readwrite').objectStore('companies').put(c)); }
  async load(company) {
    const os = this.db.transaction('records').objectStore('records'); const range = IDBKeyRange.bound([company], [company, []]);
    const [keys, values] = await Promise.all([wait(os.getAllKeys(range)), wait(os.getAll(range))]);
    return keys.map((k, i) => [k[1], k[2], values[i]]);
  }
  async removeCompany(id) {
    const tx = this.db.transaction(['companies', 'records'], 'readwrite');
    tx.objectStore('companies').delete(id); tx.objectStore('records').delete(IDBKeyRange.bound([id], [id, []]));
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
  }

  schedule(store) {
    this.set('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(store).catch(() => {}), 150);
  }
  /** Writes everything pending in one go; if the device refuses, the changes stay queued and it tries again. */
  async flush(store) {
    clearTimeout(this.timer);
    if (!store.pending.size || !this.db) { this.set('saved'); return; }
    const batch = store.pending; store.pending = new Map(); const company = store.companyId;
    try {
      const tx = this.db.transaction('records', 'readwrite'); const os = tx.objectStore('records');
      for (const [coll, id, v] of batch.values()) { if (v === null) os.delete([company, coll, id]); else os.put(v, [company, coll, id]); }
      await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
      this.channel?.postMessage({ from: this.id, company });
      this.set(store.pending.size ? 'saving' : 'saved');
    } catch (e) {
      if (store.companyId === company) { for (const [k, v] of store.pending) batch.set(k, v); store.pending = batch; this.timer = setTimeout(() => this.flush(store).catch(() => {}), 4000); }
      this.set('error', e);
      throw e;
    }
  }
}

export const backupOf = (store) => ({ app: 'contaoss', version: 1, at: new Date().toISOString(), company: store.company.name, records: store.records() });
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error('El archivo no es un respaldo válido.'); }
  if (b?.app !== 'contaoss' || !Array.isArray(b.records) || !b.records.every((r) => Array.isArray(r) && r.length === 3)) throw new Error('El archivo no es un respaldo de ContaOSS.');
  return b;
}
