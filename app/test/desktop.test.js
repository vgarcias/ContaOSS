import test from 'node:test';
import assert from 'node:assert/strict';
import { Ev, settle } from './dom.js';
const copies = []; let closing = null; globalThis.desktop = { backup: async (d) => { copies.push(d); }, openBackups() {}, onClosing(f) { closing = f; } };
await import('../src/main.js'); const { store } = await import('../src/core/store.js'); const { create } = await import('../src/views/create.js'); const { readBackup } = await import('../src/core/db.js');
await settle(); const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent === t);
test('in the desktop program: closing saves, copies the books once, and warns about an open document', async () => {
  assert.equal(await closing(), 'saved'); assert.equal(copies.length, 0); btn('Ver un ejemplo').click(); await settle(500); assert.ok(store.txns.size);
  assert.equal(await closing(), 'saved'); assert.equal(copies.length, 1); assert.equal(store.pending.size, 0); assert.equal(readBackup(copies[0].text).records.filter((r) => r[0] === 'txns').length, store.txns.size); await closing(); assert.equal(copies.length, 1, 'sin cambios no se copia otra vez');
  await create('transfer'); await settle(20); assert.equal(await closing(), 'saved'); const i = document.querySelector('.form-overlay textarea'); i.value = 'algo'; i.dispatchEvent(new Ev('input', { bubbles: true })); assert.equal(await closing(), 'editing');
  location.hash = '#/ajustes/respaldo'; await settle(); assert.match(document.querySelector('.main').textContent, /ContaOSS-Datos, Respaldos, junto al programa/);
});
