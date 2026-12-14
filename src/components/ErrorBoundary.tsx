import { Component, lazy, type ComponentType, type ErrorInfo, type ReactNode } from 'react'
import { useStore } from '../lib/store'

/*
 * Without a boundary, one render error (or a lazy chunk that fails to download)
 * unmounts the whole app and leaves a blank white page. These keep the failure
 * local: a section boundary drops just that section, the app boundary shows a
 * way back instead of nothing.
 */

const RELOAD_KEY = 'tce-chunk-reload'

/** A dynamic import failed: stale chunk after a deploy, a dev re-optimize, or a dropped connection. */
export function isChunkError(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e)
  return /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|Loading chunk|error loading dynamically/i.test(msg)
}

/** Reload once to pick up fresh chunks; the session flag stops a reload loop. */
function reloadOnceForChunk(): boolean {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false
    sessionStorage.setItem(RELOAD_KEY, '1')
  } catch {
    return false
  }
  location.reload()
  return true
}

/** `lazy()` that retries a failed import once before giving up. */
export function lazyRetry<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().then(
      m => {
        try { sessionStorage.removeItem(RELOAD_KEY) } catch { /* private mode */ }
        return m
      },
      () => new Promise<{ default: T }>((resolve, reject) => setTimeout(() => load().then(resolve, reject), 800)),
    ),
  )
}

type Props = {
  children: ReactNode
  /** What to render after an error. Defaults to nothing (the section disappears). */
  fallback?: ReactNode
  /** Reload the page once when the error is a failed chunk download. */
  reloadOnChunkError?: boolean
  name?: string
}

export class ErrorBoundary extends Component<Props, { error: unknown }> {
  state = { error: null as unknown }

  static getDerivedStateFromError(error: unknown) {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(`[${this.props.name ?? 'ErrorBoundary'}]`, error, info.componentStack)
    if (this.props.reloadOnChunkError && isChunkError(error)) reloadOnceForChunk()
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null
    return this.props.children
  }
}

/** Whole-app fallback: a plain way back instead of a white screen. */
export function AppCrash() {
  const ta = useStore(s => s.lang) === 'ta'
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-5 bg-[#faf7f2] px-6 text-center text-[#1c1a18]">
      <p className="text-xl font-semibold">{ta ? 'இந்தப் பக்கத்தில் ஏதோ தவறு நேர்ந்துவிட்டது.' : 'Something went wrong on this page.'}</p>
      <p className="max-w-sm text-[15px] text-black/60">{ta ? 'பக்கத்தை மீண்டும் ஏற்றுங்கள். தொடர்ந்து இப்படி நடந்தால் முகப்புப் பக்கத்துக்குச் செல்லுங்கள்.' : 'Please reload. If it keeps happening, go back to the home page.'}</p>
      <div className="flex gap-3">
        <button type="button" onClick={() => location.reload()} className="rounded-full bg-[#1c1a18] px-5 py-2.5 text-sm font-semibold text-white">{ta ? 'மீண்டும் ஏற்று' : 'Reload'}</button>
        <a href={import.meta.env.BASE_URL} className="rounded-full border border-black/20 px-5 py-2.5 text-sm font-semibold">{ta ? 'முகப்பு' : 'Home'}</a>
      </div>
    </div>
  )
}
