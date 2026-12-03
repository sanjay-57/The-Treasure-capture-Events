import { useEffect, useState } from 'react'
import { idbGet } from '../saas/blobs'

/**
 * A usable <img> URL for a stored image: `idb:<key>` (browser-only demo copies
 * in IndexedDB) becomes an object URL; anything else is returned as is.
 */
export function useStoredUrl(src: string | undefined): string | undefined {
  const local = !!src?.startsWith('idb:')
  const [url, setUrl] = useState<string | undefined>(local ? undefined : src)
  useEffect(() => {
    if (!src || !local) {
      setUrl(src)
      return
    }
    let gone = false
    let made: string | undefined
    idbGet<Blob>('uploads', src.slice(4))
      .then(b => {
        if (gone || !b) return
        made = URL.createObjectURL(b)
        setUrl(made)
      })
      .catch(() => {})
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [src, local])
  return url
}
