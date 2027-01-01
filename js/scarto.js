// A distanza il tavolo cambia di poco a ogni mossa: invece di rispedirlo intero si manda solo lo scarto.
// Lo scarto è una lista di pezzi [da, quanti, testo]: dal carattere "da" se ne tolgono "quanti" e si mette "testo".
// Il controllo finale (firma) dice al telefono se il risultato è giusto; se non torna, richiede il tavolo intero.

const spezza = (s) => s.split(/(?=<)/);

export function firma(s) {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = (Math.imul(x, 33) ^ s.charCodeAt(i)) >>> 0;
  return x;
}

export function scarto(a, b) {
  const A = spezza(a);
  const B = spezza(b);
  let i = 0;
  while (i < A.length && i < B.length && A[i] === B[i]) i++;
  let fa = A.length;
  let fb = B.length;
  while (fa > i && fb > i && A[fa - 1] === B[fb - 1]) { fa--; fb--; }
  let pos = 0;
  for (let k = 0; k < i; k++) pos += A[k].length;
  const n = fa - i;
  const m = fb - i;
  const pezzi = [];
  const metti = (da, quanti, testo) => {
    if (!quanti && !testo) return;
    const u = pezzi[pezzi.length - 1];
    if (u && u[0] + u[1] === da) { u[1] += quanti; u[2] += testo; } else pezzi.push([da, quanti, testo]);
  };
  // troppo diversi: un pezzo solo, senza far pensare una TV lenta
  if (n * m > 1200000) return [[pos, A.slice(i, fa).join('').length, B.slice(i, fb).join('')]];
  // sottosequenza comune più lunga, nel tratto che è cambiato
  const w = m + 1;
  const t = new Uint16Array((n + 1) * w);
  for (let x = n - 1; x >= 0; x--) {
    for (let y = m - 1; y >= 0; y--) {
      t[x * w + y] = A[i + x] === B[i + y] ? t[(x + 1) * w + y + 1] + 1 : Math.max(t[(x + 1) * w + y], t[x * w + y + 1]);
    }
  }
  let x = 0;
  let y = 0;
  while (x < n || y < m) {
    if (x < n && y < m && A[i + x] === B[i + y]) { pos += A[i + x].length; x++; y++; }
    else if (y >= m || (x < n && t[(x + 1) * w + y] >= t[x * w + y + 1])) { metti(pos, A[i + x].length, ''); pos += A[i + x].length; x++; }
    else { metti(pos, 0, B[i + y]); y++; }
  }
  return pezzi;
}

// Lato telefono: null se lo scarto non è fatto come deve.
export function applica(a, pezzi, max) {
  if (typeof a !== 'string' || !Array.isArray(pezzi)) return null;
  let out = '';
  let qui = 0;
  for (const p of pezzi) {
    if (!Array.isArray(p) || !Number.isInteger(p[0]) || !Number.isInteger(p[1]) || typeof p[2] !== 'string') return null;
    const [da, quanti, testo] = p;
    if (da < qui || quanti < 0 || da + quanti > a.length) return null;
    out += a.slice(qui, da) + testo;
    qui = da + quanti;
    if (out.length > max) return null;
  }
  out += a.slice(qui);
  return out.length > max ? null : out;
}
