export type JobStatus = 'pending' | 'running' | 'completed' | 'cancelled' | 'failed'

export type JobInput = {
  id?: string
  title?: string
  targets: number[]
  platforms?: string[]
  cover?: number
  interval?: number
  at?: number
  body?: string
  file?: string
  original?: boolean
  titles?: Record<number, string>
  frame?: number
  story?: number
  [key: string]: unknown
}

export type Job = JobInput & {
  id: string
  title: string
  targets: number[]
  cover: number
  interval: number
  at: number
  createdAt: number
  start: number
  duration: number
  status: JobStatus
  progress: number
  stage: number
  logs: string[]
}

export type Profile = {
  id: string
  channel: number
  alias: string
  endpoint: string
  ms: number
  city: string
  health: number
  expires: string
}

export type Preset = Record<string, unknown> & { id: string; createdAt: number }
export type SseEvent = { type: 'log' | 'progress' | 'stage' | 'complete'; data: Record<string, unknown> }
