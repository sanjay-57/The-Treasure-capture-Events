/**
 * JSON drops `undefined`, so a patch like `{ pin: undefined }` ("clear the PIN") reached the
 * server as `{}` and changed nothing. Action args carry a cleared field as this marker instead,
 * and the server turns it back into `undefined` before running the action. `null` keeps its
 * own meaning (some actions use it on purpose).
 */
export const UNSET = { $u: 1 } as const

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype

/** Browser side: object fields set to undefined become the marker. */
export function encodeUnset(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(encodeUnset)
  if (!isPlain(v)) return v
  const out: Record<string, unknown> = {}
  for (const [k, x] of Object.entries(v)) out[k] = x === undefined ? UNSET : encodeUnset(x)
  return out
}

const isUnset = (v: unknown) => isPlain(v) && Object.keys(v).length === 1 && v.$u === 1

/** Server side: the marker becomes undefined again (the key stays, so a spread clears the field). */
export function decodeUnset(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(x => (isUnset(x) ? undefined : decodeUnset(x)))
  if (!isPlain(v)) return v
  const out: Record<string, unknown> = {}
  for (const [k, x] of Object.entries(v)) out[k] = isUnset(x) ? undefined : decodeUnset(x)
  return out
}
