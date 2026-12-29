// The only things the pages can ask of the portable program. Runs before them, inside its window.
(() => {
  if (window.top !== window) return;
  const post = window.ipc.postMessage.bind(window.ipc); const send = (kind, d = {}) => post(JSON.stringify({ kind, ...d }));
  const waiting = new Map(); let next = 0; let closing = null; let downloaded = null;
  const ask = (kind, d) => new Promise((ok, no) => { const n = ++next; waiting.set(n, { ok, no }); send(kind, { n, ...d }); });
  const fixed = (name, value) => Object.defineProperty(window, name, { value: Object.freeze(value) });
  fixed('desktop', {
    store: 'STORE',
    backup: (d) => ask('backup', { id: String(d.id), rfc: String(d.rfc || ''), day: String(d.day), text: String(d.text) }),
    openBackups: () => send('open-backups'),
    onClosing: (fn) => { closing = fn; },
    onDownloaded: (fn) => { downloaded = fn; },
  });
  // What the program tells the pages.
  fixed('contaossHost', {
    answer: (n, error) => { const w = waiting.get(n); waiting.delete(n); if (error) w?.no(new Error(error)); else w?.ok(); },
    close: async (turn) => { let r = 'error'; try { r = closing ? await closing() : 'saved'; } catch { /* the program warns */ } send('closed', { turn, r }); },
    downloaded: (name, ok) => downloaded?.(name, ok),
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'F11') { e.preventDefault(); send('fullscreen'); } else if (e.ctrlKey && !e.altKey && ['+', '=', '-', '0'].includes(e.key)) { e.preventDefault(); send('zoom', { step: e.key === '0' ? 0 : e.key === '-' ? -1 : 1 }); }
  }, true);
})();
