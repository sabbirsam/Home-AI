/** A small QR code for a web address: bytes, level L, versions 1 to 5. */
const SIZE = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
export function qr(text) {
  const d = [...new TextEncoder().encode(text)], v = SIZE.findIndex(([n]) => d.length + 2 <= n) + 1; if (!v) return null;
  const [n, e] = SIZE[v - 1], bits = []; const put = (x, l) => { for (let i = l - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  put(4, 4); put(d.length, 8); d.forEach((b) => put(b, 8)); put(0, Math.min(4, n * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < n; i++) data.push(i % 2 ? 17 : 236);
  let g = [1]; for (let i = 0; i < e; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, k) => { h[k] ^= c; h[k + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = [...data, ...Array(e).fill(0)]; for (let i = 0; i < n; i++) { const f = r[i]; if (f) g.forEach((c, k) => { r[i + k] ^= mul(c, f); }); }
  const all = [...data, ...r.slice(n)], s = 17 + 4 * v, m = Array.from({ length: s }, () => Array(s).fill(null)), set = (y, x, b) => { if (y >= 0 && x >= 0 && y < s && x < s) m[y][x] = b ? 1 : 0; };
  for (const [y, x] of [[0, 0], [0, s - 7], [s - 7, 0]]) for (let a = -1; a < 8; a++) for (let b = -1; b < 8; b++) set(y + a, x + b, a >= 0 && b >= 0 && a < 7 && b < 7 && (a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5)));
  if (v > 1) for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) set(s - 7 + a, s - 7 + b, Math.max(Math.abs(a), Math.abs(b)) !== 1);
  for (let i = 8; i < s - 8; i++) { m[6][i] = m[i][6] = i % 2 ? 0 : 1; } m[s - 8][8] = 1;
  const fmt = 0b111011111000100; for (let i = 0; i < 15; i++) { const b = (fmt >> i) & 1; if (i < 6) m[i][8] = b; else if (i < 8) m[i + 1][8] = b; else m[s - 15 + i][8] = b; if (i < 8) m[8][s - 1 - i] = b; else if (i === 8) m[8][7] = b; else m[8][14 - i] = b; } m[s - 8][8] = 1;
  let i = 0; for (let x = s - 1, up = true; x > 0; x -= 2, up = !up) { if (x === 6) x--; for (let k = 0; k < s; k++) { const y = up ? s - 1 - k : k; for (const c of [x, x - 1]) if (m[y][c] === null) { const b = i < all.length * 8 ? (all[i >> 3] >> (7 - (i & 7))) & 1 : 0; i++; m[y][c] = b ^ ((y + c) % 2 === 0 ? 1 : 0); } } }
  return m;
}
