import { channels, type Draft, type Job, type Profile } from '../model'

type Payload = Record<string, unknown>
type Health = { status: string; mode: 'mock' | 'proxy'; bitbrowserUrl: string; queueDepth: number }
const id = encodeURIComponent
export function bridge(url: string) {
  const root = url.replace(/\/+$/, '') + '/api'
  async function request<T = unknown>(
    path: string,
    data?: unknown,
    method = data === undefined ? 'GET' : 'POST',
  ): Promise<T> {
    if (!url) throw Error('Unconfigured')
    const res = await fetch(root + path, {
      method,
      headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) throw Error(String(res.status))
    return res.status === 204 ? undefined : res.json()
  }
  return {
    health: () => request<Health>('/health'),
    presets: () => request('/presets'),
    savePreset: (p: Payload) => request('/presets', p),
    deletePreset: (key: string) => request('/presets/' + id(key), undefined, 'DELETE'),
    profiles: () => request<Profile[]>('/matrix/bitbrowser/profiles'),
    bind: (p: Payload) => request('/matrix/sk5/bind', p),
    test: (p: Payload) => request<{ ms: number }>('/matrix/sk5/test', p),
    queue: () => request<Job[]>('/matrix/queue'),
    jobs: () => request('/jobs'),
    job: (key: string) => request('/jobs/' + id(key)),
    create: (p: Payload) => request('/jobs', p),
    cancel: (key: string) => request('/jobs/' + id(key) + '/cancel', {}),
    batch: (jobs: Payload[]) => request('/batch', { jobs }),
    dispatch: (draft: Draft) => {
      const platform = channels[draft.targets[0]].id
      const route =
        draft.targets.length > 1
          ? 'copilot/dispatch'
          : ((
              { wechat: 'wechat/draft', douyin: 'douyin/publish', kuaishou: 'kuaishou/publish' } as Record<
                string,
                string
              >
            )[platform] ?? 'copilot/dispatch')
      return request<{ id: string }>('/matrix/' + route, {
        ...draft,
        platform,
        platforms: draft.targets.map((i) => channels[i].id),
      })
    },
    events: (key: string, update: (progress: number) => void, fail: () => void) => {
      const stream = new EventSource(root + '/jobs/' + id(key) + '/events')
      const receive = (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          const progress = e.type === 'complete' || data.status === 'completed' ? 100 : data.progress
          if (typeof progress === 'number') {
            update(progress)
            if (progress >= 100) stream.close()
          }
        } catch {
          stream.close()
          fail()
        }
      }
      for (const event of ['message', 'progress', 'stage', 'complete'])
        stream.addEventListener(event, receive as EventListener)
      stream.onerror = () => {
        stream.close()
        fail()
      }
      return () => stream.close()
    },
  }
}
export type Bridge = ReturnType<typeof bridge>
