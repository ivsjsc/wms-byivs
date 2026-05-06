/**
 * Firestore rejects `undefined` field values with a runtime error and aborts the
 * whole write. Anywhere we forward optional/dynamic data into a setDoc/addDoc/
 * updateDoc payload we should run it through these helpers first so missing
 * fields turn into a no-op (omit) or an explicit `null`.
 */

/**
 * Returns a shallow copy of `obj` with every property whose value is exactly
 * `undefined` removed. Nested objects are processed recursively. Arrays are
 * walked element-wise so an undefined array slot does not slip through.
 *
 * Use this on user-supplied or partial-DTO payloads before sending them to
 * Firestore. For top-level fields where Firestore's rules require the field to
 * exist (e.g. an explicit "no value" signal), prefer `withNullDefaults` instead.
 */
export function stripUndefined<T extends Record<string, any>>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  const out: any = Array.isArray(obj) ? [] : {};
  for (const key of Object.keys(obj)) {
    const value = (obj as any)[key];
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value) && !isFirestoreSentinel(value)) {
      // Recurse so nested undefined fields also get pruned.
      out[key] = stripUndefined(value);
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => (item === undefined ? null : (typeof item === 'object' ? stripUndefined(item) : item)));
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Replace `undefined` field values with `null` so the field is still written
 * but explicitly empty. Use when the document needs to keep the field present
 * (e.g. to satisfy a Firestore rule that does `incoming().field != null`).
 */
export function withNullDefaults<T extends Record<string, any>>(obj: T, keys: (keyof T)[]): T {
  const out: any = { ...obj };
  for (const k of keys) {
    if (out[k] === undefined) out[k] = null;
  }
  return out;
}

/** FieldValue sentinels (serverTimestamp, increment, etc.) shouldn't be treated like plain objects. */
function isFirestoreSentinel(value: any): boolean {
  return value && typeof value === 'object' && (value._methodName !== undefined || value.__type__ === 'serverTimestamp');
}
