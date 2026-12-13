// Seeded RNG (mulberry32). Pure: no DOM. State lives in rng.s so it can be inspected/restored.
export function createRng(seed) {
  const rng = { s: (seed >>> 0) || 0x9e3779b9 };
  rng.next = () => {
    rng.s = (rng.s + 0x6d2b79f5) >>> 0;
    let t = rng.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (a, b) => a + Math.floor(rng.next() * (b - a + 1)); // inclusive
  rng.pct = () => rng.int(0, 99); // roll < chance => success
  rng.pick = (arr) => arr[Math.floor(rng.next() * arr.length)];
  rng.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return rng;
}

// Derive a sub-seed deterministically (map index, retry count...).
export function mixSeed(...parts) {
  let h = 2166136261;
  for (const p of parts) { h ^= (p >>> 0); h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 13; }
  return h >>> 0;
}

// Read ?seed= from a query string (passed in, so this stays DOM-free).
export function seedFromQuery(search, fallback = 7) {
  const m = /[?&]seed=(\d+)/.exec(search || '');
  return m ? (parseInt(m[1], 10) >>> 0) : fallback;
}

// Stable per-tile hash for terrain decoration.
export function hash2(x, y, k = 0) {
  let h = Math.imul(x * 374761393 + y * 668265263 + k * 2246822519, 3266489917) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
