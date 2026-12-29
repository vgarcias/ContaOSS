/** Reads ZIP files (SAT packages, .xlsx) and writes simple uncompressed ones. */
export async function readZip(buffer) {
  const v = new DataView(buffer);
  let e = buffer.byteLength - 22;
  const stop = Math.max(0, e - 65535);
  while (e >= stop && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < stop || e < 0) throw new Error('El archivo ZIP está dañado o incompleto.');
  const count = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('El archivo ZIP está dañado.');
    const flags = v.getUint16(p + 8, true); const method = v.getUint16(p + 10, true); const size = v.getUint32(p + 20, true);
    const n = v.getUint16(p + 28, true); const x = v.getUint16(p + 30, true); const c = v.getUint16(p + 32, true); const at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, p + 46, n));
    p += 46 + n + x + c;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw new Error('El ZIP tiene contraseña. Descomprímelo primero.');
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const raw = new Uint8Array(buffer, start, size);
    out.push({ name, bytes: () => inflate(raw, method), text: async () => new TextDecoder().decode(await inflate(raw, method)) });
  }
  return out;
}
async function inflate(raw, method) {
  if (method === 0) return raw;
  if (method !== 8) throw new Error('El ZIP usa una compresión que no se puede leer aquí.');
  const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function writeZip(files) {
  const enc = new TextEncoder();
  const parts = []; const dir = []; let at = 0;
  for (const f of files) {
    const name = enc.encode(f.name); const data = enc.encode(f.text); const sum = crc(data);
    const head = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [12, 0x21, 2], [14, sum, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2]].forEach(([o, n, s]) => (s === 4 ? head.setUint32(o, n, true) : head.setUint16(o, n, true)));
    const c = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 0x21, 2], [16, sum, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [42, at, 4]].forEach(([o, n, s]) => (s === 4 ? c.setUint32(o, n, true) : c.setUint16(o, n, true)));
    parts.push(head, name, data); dir.push(c, name);
    at += 30 + name.length + data.length;
  }
  const size = dir.reduce((s, d) => s + d.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e], { type: 'application/zip' });
}
