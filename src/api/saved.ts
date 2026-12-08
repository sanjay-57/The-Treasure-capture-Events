/**
 * Whether a store action was saved. In LAN mode a server action returns a Promise that
 * resolves either way (the refusal is toasted in remote.ts); remote.ts marks the refused
 * ones here. In mock mode actions return plainly and always count as saved.
 * No imports, so mock-mode pages can use it without pulling in the LAN client.
 */
const refused = new WeakSet<Promise<unknown>>()

export const markRefused = (p: Promise<unknown>) => {
  refused.add(p)
}

/** Await before a success toast or navigation: `if (!(await saved(saveAlbum(id, spec)))) return`. */
export async function saved(ret: unknown): Promise<boolean> {
  if (!(ret instanceof Promise)) return true
  await ret
  return !refused.has(ret)
}
