import { spawnSync } from 'node:child_process'; import { mkdtempSync, rmSync } from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import electron from 'electron';
const dir = mkdtempSync(path.join(os.tmpdir(), 'contaoss-')); let bad = 0;
for (const again of ['0', '1']) { const r = spawnSync(electron, ['test/start.js'], { env: { ...process.env, CONTA_TEST: dir, CONTA_AGAIN: again }, stdio: 'inherit', timeout: 45000 }); if (r.status !== 0) bad = 1; }
rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(bad);
