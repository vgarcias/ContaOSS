// Escribe LICENCIAS.txt con el texto de cada biblioteca que va dentro del programa. Se corre al cambiar Cargo.lock o de versión de Rust.
// Los .txt de esta carpeta son los que no vienen con las bibliotecas. Con --comprobar solo dice si LICENCIAS.txt está al día.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const here = import.meta.dirname; const out = join(here, '../LICENCIAS.txt'); const target = 'x86_64-pc-windows-msvc';
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: join(here, '../portable'), encoding: 'utf8', maxBuffer: 1e9 });
const read = (...p) => readFileSync(join(...p), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').replace(/^\n+|\n+$/g, '');

const linked = new Set(run('cargo', 'tree', '--locked', '-e', 'normal,no-proc-macro', '--target', target, '--prefix', 'none', '--format', '{p}').split('\n').map((l) => l.trim().split(' ').slice(0, 2).join(' ')).filter(Boolean));
const crates = JSON.parse(run('cargo', 'metadata', '--locked', '--format-version', '1', '--filter-platform', target)).packages.filter((p) => p.source && linked.has(`${p.name} v${p.version}`));
const own = { 'webview2-com': ['webview2-com.txt'], 'webview2-com-sys': ['webview2-com.txt', 'webview2-sdk.txt'] };

function texts(p) {
  if (own[p.name]) return own[p.name].map((f) => read(here, f));
  const dir = dirname(p.manifest_path); const all = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f) && !/\.spdx$/i.test(f)).sort();
  // Si se puede elegir, MIT; si no, todo lo que traiga. Los avisos aparte van siempre.
  const mit = / OR |\//.test(p.license) && !/ AND /.test(p.license) ? all.filter((f) => /^licen[cs]e-mit/i.test(f)) : [];
  const files = mit.length ? [...mit, ...all.filter((f) => /^(copyright|notice)|third-party/i.test(f))] : all;
  if (!files.length) throw new Error(`${p.name} ${p.version} no trae su licencia: agrégala en app/licencias.`);
  const holder = readdirSync(dir).includes('LICENSE.spdx') ? /^PackageCopyrightText: (.+)$/m.exec(read(dir, 'LICENSE.spdx'))?.[1] : null;
  return files.map((f, i) => (i === 0 && holder ? `Copyright ${holder}\n\n` : '') + read(dir, f));
}

const groups = new Map(); const add = (name, text) => groups.set(text, [...(groups.get(text) || []), name]);
for (const p of crates) for (const t of texts(p)) add(`${p.name} ${p.version} (${p.license})`, t);

// La biblioteca estándar de Rust y lo que ella trae.
const doc = join(run('rustc', '--print', 'sysroot').trim(), 'share/doc/rust'); const rust = run('rustc', '--version').split(' ')[1]; const std = `Biblioteca estándar de Rust ${rust}`;
add(`${std} (MIT OR Apache-2.0)`, read(doc, 'licenses/MIT.txt').replace('<year> <copyright holders>', 'The Rust Project Developers (https://thanks.rust-lang.org)'));
add(`${std}, tablas Unicode (Unicode-3.0)`, read(doc, 'licenses/Unicode-3.0.txt'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/^\s*\n|\s+$/g, '');
const inStd = new Set(readdirSync(join(doc, '../../../lib/rustlib', target, 'lib')).map((f) => /^lib(.+)-[0-9a-f]+\.rlib$/.exec(f)?.[1]).filter(Boolean));
for (const part of read(doc, 'COPYRIGHT-library.html').split('<h3>📦 ').slice(1)) {
  const [, name, version] = /^(.+)-(\d+\.\d+\.[^<]+)</.exec(part); if (!inStd.has(name.replaceAll('-', '_'))) continue;
  const mit = [...part.matchAll(/<summary><code>([^<]+)<\/code><\/summary>\s*<pre>([\s\S]*?)<\/pre>/g)].filter((m) => /mit/i.test(m[1]));
  if (!mit.length) throw new Error(`No encuentro la licencia MIT de ${name} ${version}, de la biblioteca estándar.`);
  for (const m of mit) add(`${name} ${version}, en la biblioteca estándar de Rust (MIT OR Apache-2.0)`, plain(m[2]).split('\n').map((l) => l.trimEnd()).join('\n'));
}

const rule = '-'.repeat(72);
const text = `${read(here, 'propias.txt')}\n\n---\n\nBibliotecas que van dentro del programa\n\nCada texto va precedido de las bibliotecas a las que corresponde. Donde se puede elegir licencia, se usa MIT.\nEl código de cada una está en https://crates.io.\n\n${[...groups].map(([t, names]) => `${rule}\n${names.join('\n')}\n${rule}\n\n${t}\n`).join('\n')}`;
if (process.argv.includes('--comprobar')) { if (read(out) !== text.trimEnd()) { console.error('LICENCIAS.txt no está al día: corre «npm run licencias».'); process.exit(1); } } else writeFileSync(out, text);
console.log(`${crates.length} bibliotecas, ${groups.size} textos, ${Math.round(Buffer.byteLength(text) / 1024)} KB`);
