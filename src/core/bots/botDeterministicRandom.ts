/**
 * Stable pseudo-random numbers from a string key (FNV-1a). Bots use them so
 * that simulations, audits and benchmarks stay reproducible.
 */
export function deterministicUnit(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0xffffffff;
}

/** Same hash mapped to [-1, 1]. */
export function deterministicSignedUnit(key: string): number {
  return deterministicUnit(key) * 2 - 1;
}
