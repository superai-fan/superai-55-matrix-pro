import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  Clapperboard,
  Aperture,
  Files,
  Video,
  GalleryVerticalEnd,
  Newspaper,
  TvMinimalPlay,
  X,
} from 'lucide-react'

export type Translate = (zh: string, en: string) => string
export const Language = createContext<Translate>((zh) => zh)
export const useT = () => useContext(Language)
export const channels = [
  {
    name: ['短视频', 'Shorts'],
    id: 'douyin',
    icon: Clapperboard,
    color: '#ff687d',
    accounts: 3,
    drafts: 8,
    posts: 5,
  },
  {
    name: ['快拍社区', 'Clips'],
    id: 'kuaishou',
    icon: Aperture,
    color: '#ff9c4c',
    accounts: 2,
    drafts: 5,
    posts: 3,
  },
  {
    name: ['公众号', 'Articles'],
    id: 'wechat',
    icon: Files,
    color: '#43df91',
    accounts: 2,
    drafts: 4,
    posts: 2,
  },
  {
    name: ['视频号', 'Channels'],
    id: 'channels',
    icon: Video,
    color: '#ffbf54',
    accounts: 3,
    drafts: 6,
    posts: 0,
  },
  {
    name: ['图文笔记', 'Notes'],
    id: 'xhs',
    icon: GalleryVerticalEnd,
    color: '#ff6177',
    accounts: 4,
    drafts: 7,
    posts: 0,
  },
  {
    name: ['头条资讯', 'News'],
    id: 'toutiao',
    icon: Newspaper,
    color: '#76a4ff',
    accounts: 2,
    drafts: 3,
    posts: 0,
  },
  {
    name: ['长视频', 'Videos'],
    id: 'bilibili',
    icon: TvMinimalPlay,
    color: '#bc8aff',
    accounts: 2,
    drafts: 3,
    posts: 0,
  },
] as const
export const nameOf = (n: number, t: Translate) => t(channels[n].name[0], channels[n].name[1])
export const stories = [
  ['山野日记｜追一场落日', 'Field notes: Chasing sunset'],
  ['雪山之巅的清晨', 'A morning above the clouds'],
  ['城市漫游计划 Vol.03', 'City walks Vol.03'],
  ['藏在山谷里的夏天', 'Summer in the valley'],
]
export const scene = (i: number) => `./scene${i % 4}.webp`
export const empty = {
  baseUrl: '',
  key: '',
  upstream: '',
  browserUrl: '',
  token: '',
  appId: '',
  appSecret: '',
}
export type Settings = typeof empty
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
export function demoProfiles(): Profile[] {
  return channels.flatMap((c, channel) =>
    Array.from({ length: c.accounts }, (_, n) => {
      const i = channel * 4 + n + 1
      return {
        id: `P-${100 + i}`,
        channel,
        alias: `Studio ${channel + 1}.${n + 1}`,
        endpoint: `node${i}.example.invalid:1080`,
        ms: 20 + (i % 7) * 5,
        city: ['杭州', '上海', '成都'][i % 3],
        health: i === 27 ? 2 : i === 18 ? 1 : 0,
        expires: dateKey(Date.now() + 86400000 * (i === 27 ? 2 : 30 + i)),
      }
    }),
  )
}
export type Draft = {
  title: string
  targets: number[]
  cover: number
  interval: number
  at: number
  body?: string
  file?: string
  original?: boolean
  titles?: Record<number, string>
  frame?: number
  story?: number
}
export type Job = Draft & {
  id: string
  start: number
  duration: number
  status?: 'cancelled' | 'failed' | 'done'
  progress?: number
  live?: boolean
}
export const dateKey = (time: number) => {
  const d = new Date(time)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const clock = (ms: number) => new Date(ms).toTimeString().slice(0, 5)
export const titleOf = (j: Draft, t: Translate) =>
  j.story === undefined ? j.title : t(stories[j.story][0], stories[j.story][1])
export function samples(): Job[] {
  const now = Date.now()
  return [0, 1, 2, 3].map((story) => {
    const start = now + [-59000, -23000, 1200000, -3900000][story]
    return {
      story,
      id: `M-${2084 - story}`,
      title: '',
      targets: [[4, 6, 3], [3, 5], [0, 1], [2]][story],
      cover: story,
      at: start,
      start,
      duration: 100000,
      interval: 30,
    }
  })
}
export function percent(j: Job, now: number) {
  return j.status === 'done'
    ? 100
    : Math.min(100, Math.max(0, j.progress ?? Math.floor((100 * (now - j.start)) / j.duration)))
}
export function stageList(t: Translate, official = false) {
  return official
    ? [
        t('准备内容', 'Prepare content'),
        t('校验授权', 'Check access'),
        t('提交内容', 'Submit content'),
        t('确认结果', 'Confirm result'),
      ]
    : [
        t('启动隔离窗口', 'Start isolated session'),
        t('校验 SK5', 'Verify SK5'),
        t('自动填稿', 'Fill draft'),
        t('保存草稿待人工确认', 'Save draft for review'),
      ]
}
export function stateOf(j: Job, now: number, t: Translate) {
  if (j.status === 'cancelled') return t('已取消', 'Cancelled')
  if (j.status === 'failed') return t('连接失败', 'Connection failed')
  if (j.at > now) return t('待排期执行', 'Scheduled')
  if (percent(j, now) === 100)
    return j.live && j.targets.every((i) => i < 2) ? t('已完成', 'Complete') : t('草稿已保存', 'Draft saved')
  return t('进行中', 'Running')
}
export function saveFile(name: string, content: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const t = useT(),
    ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    if (d.showModal) d.showModal()
    else d.open = true
    return () => d.close?.()
  }, [])
  return (
    <dialog
      aria-label={title}
      aria-modal="true"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        }
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="between mb-5">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label={t('关闭', 'Close')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
