import type { Profile } from './types.js'

const DEFAULT_BITBROWSER = 'http://127.0.0.1:54345'
const cities = ['Hangzhou', 'Shanghai', 'Chengdu']

export type AdapterOptions = { upstreamBaseUrl?: string; bitbrowserUrl?: string }

/** The only boundary that knows whether the bridge is offline or talking to a companion API. */
export class UpstreamAdapter {
  readonly mode: 'mock' | 'proxy'
  readonly bitbrowserUrl: string
  private readonly base?: string

  constructor(options: AdapterOptions = {}) {
    this.base = options.upstreamBaseUrl?.trim().replace(/\/+$/, '') || undefined
    this.mode = this.base ? 'proxy' : 'mock'
    this.bitbrowserUrl = options.bitbrowserUrl?.trim() || process.env.BITBROWSER_URL || DEFAULT_BITBROWSER
  }

  profiles(): Profile[] {
    return Array.from({ length: 24 }, (_, index) => {
      const channel = index % 7
      return {
        id: `P-${101 + index}`,
        channel,
        alias: `Studio ${channel + 1}.${Math.floor(index / 7) + 1}`,
        endpoint: '',
        ms: 0,
        city: cities[index % cities.length],
        health: 1,
        expires: new Date(Date.now() + 30 * 86400000 + index * 86400000).toISOString().slice(0, 10),
      }
    })
  }

  async forward(path: string, method: 'GET' | 'POST', body?: unknown): Promise<unknown> {
    if (!this.base) return undefined
    const response = await fetch(this.base + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    })
    const text = await response.text()
    let value: unknown = undefined
    if (text) {
      try { value = JSON.parse(text) } catch { value = text }
    }
    if (!response.ok) throw new Error(`Upstream returned ${response.status}`)
    return value
  }
}

export const defaultBitbrowserUrl = DEFAULT_BITBROWSER
