import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  CalendarRange,
  Check,
  ChevronRight,
  Cpu,
  Globe2,
  LayoutGrid,
  MonitorCog,
  Play,
  Plus,
  RadioTower,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  SquarePen,
  Wifi,
  X,
} from 'lucide-react'
import { bridge } from './api'
import { Dashboard } from './Dashboard'
import { Calendar, Composer, Detail } from './Dispatch'
import Studio from './Studio'
import Profiles from './Profiles'
import {
  Language,
  Modal,
  channels,
  demoProfiles,
  empty,
  samples,
  stories,
  titleOf,
  useT,
  type Draft,
  type Job,
  type Profile,
  type Settings,
  type Translate,
} from './model'

function Preferences({
  values,
  save,
  close,
}: {
  values: Settings
  save: (values: Settings) => void
  close: () => void
}) {
  const t = useT(),
    [draft, set] = useState(values)
  const labels: Record<keyof Settings, string> = {
    baseUrl: t('兼容接口基础地址', 'Compatible Base URL'),
    key: t('API 密钥', 'API Key'),
    upstream: t('本地上游地址', 'Local Upstream URL'),
    browserUrl: t('隔离浏览器地址', 'Local Browser URL'),
    token: t('浏览器令牌', 'Browser token'),
    appId: t('应用 ID', 'App ID'),
    appSecret: t('应用密钥', 'App secret'),
  }
  return (
    <Modal title={t('设置', 'Settings')} close={close}>
      <form
        className="stack"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          save(draft)
        }}
      >
        <p className="note">
          {t(
            '所有字段均可留空，仅在本次页面会话中保留。实时模式通过本地上游服务连接。',
            'All fields are optional and kept in page memory only. Live mode connects through the local upstream service.',
          )}
        </p>
        {(Object.keys(labels) as (keyof Settings)[]).map((key) => {
          const url = ['baseUrl', 'upstream', 'browserUrl'].includes(key)
          return (
            <label key={key}>
              {labels[key]}
              <input
                name={key}
                type={url ? 'url' : key === 'appId' ? 'text' : 'password'}
                pattern={url ? 'https?://.+' : undefined}
                autoComplete="off"
                value={draft[key]}
                placeholder={
                  key === 'browserUrl'
                    ? 'http://127.0.0.1:54345'
                    : key === 'upstream'
                      ? 'http://127.0.0.1:8787'
                      : t('请输入', 'Enter ') + labels[key]
                }
                onChange={(e) => set({ ...draft, [key]: e.target.value })}
              />
            </label>
          )
        })}
        <div className="flex gap-3 justify-end">
          <button className="secondary" type="button" onClick={close}>
            {t('取消', 'Cancel')}
          </button>
          <button className="primary">
            <Check />
            {t('保存设置', 'Save settings')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
function Mark() {
  return (
    <svg viewBox="0 0 40 40" width="36" height="36" fill="currentColor" aria-hidden="true">
      <path d="M11 3h28l-7 9H5l6-9ZM4 15h23l8 10H12L4 15Zm4 13h27l-7 9H1l7-9Z" />
    </svg>
  )
}
export default function App() {
  const [english, setEnglish] = useState(false),
    [view, setView] = useState(0),
    [live, setLive] = useState(false),
    [settings, setSettings] = useState(empty),
    [editing, setEditing] = useState(false)
  const [now, setNow] = useState(Date.now),
    [demo, setDemo] = useState(samples),
    [remote, setRemote] = useState<Job[]>([]),
    [localProfiles, setLocal] = useState(demoProfiles),
    [remoteProfiles, setProfiles] = useState<Profile[]>([])
  const [connection, setConnection] = useState(''),
    [draft, setDraft] = useState<Draft>(),
    [detail, setDetail] = useState(''),
    [notice, notify] = useState<'saved' | 'error' | ''>(''),
    [busy, setBusy] = useState(false)
  const sequence = useRef(2100),
    streams = useRef(new Map<string, () => void>())
  const t: Translate = (zh, en) => (english ? en : zh)
  const brand = t('SuperAI 创作者矩阵中控台', 'SuperAI Matrix Pro Studio')
  const jobs = live ? remote : demo,
    profiles = live ? remoteProfiles : localProfiles,
    job = jobs.find((j) => j.id === detail)
  const api = useMemo(() => bridge(settings.upstream), [settings.upstream])
  const ready = !live || !!connection
  const views = [
    t('矩阵总览', 'Overview'),
    t('隔离与代理', 'Profiles & SK5'),
    t('内容工坊', 'Content studio'),
    t('分发排期', 'Dispatch calendar'),
  ]
  const icons = [LayoutGrid, MonitorCog, SquarePen, CalendarRange]
  useEffect(() => {
    document.documentElement.lang = english ? 'en' : 'zh-CN'
    document.title = brand
  }, [english, brand])
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(''), 3400)
      return () => clearTimeout(timer)
    }
  }, [notice])
  function watch(id: string) {
    function patch(data: Partial<Job>) {
      setRemote((prev) => prev.map((j) => (j.id === id ? { ...j, ...data } : j)))
    }
    streams.current.set(
      id,
      api.events(
        id,
        (progress) => patch({ progress }),
        () => patch({ status: 'failed' }),
      ),
    )
  }
  useEffect(() => {
    setRemote([])
    setProfiles([])
    setConnection('')
    if (!live || !settings.upstream) return
    let ignore = false
    Promise.all([api.health(), api.profiles(), api.queue()])
      .then(([health, rows, queue]) => {
        if (ignore) return
        if (
          health.status !== 'ok' ||
          !Array.isArray(rows) ||
          !Array.isArray(queue) ||
          rows.some((p) => !channels[p.channel]) ||
          queue.some((j) => !Array.isArray(j.targets) || j.targets.some((i) => !channels[i]))
        )
          throw Error()
        setConnection(health.mode)
        setProfiles(rows)
        setRemote(queue.map((j) => ({ ...j, live: true, progress: j.progress ?? 0 })))
        queue.filter((j) => !j.status && (j.progress ?? 0) < 100).forEach((j) => watch(j.id))
      })
      .catch(() => {
        if (!ignore) notify('error')
      })
    return () => {
      ignore = true
      streams.current.forEach((stop) => stop())
      streams.current.clear()
    }
  }, [live, api, settings])
  function compose(targets = [3, 4, 6], at = 0) {
    setDraft({ story: 0, title: t(stories[0][0], stories[0][1]), targets, at, cover: 0, interval: 30 })
  }
  const run = async (d: Draft) => {
    if (busy) return
    if (live && !ready) {
      setEditing(true)
      return
    }
    if (
      live &&
      d.targets.some((i) => i < 2) &&
      !window.confirm(t('将通过直连接口提交发布，确认继续？', 'Submit for publication using the direct API?'))
    )
      return
    const at = d.at || Date.now(),
      start = Math.max(at, Date.now())
    const next: Job = {
      ...d,
      id: `M-${++sequence.current}`,
      at,
      start,
      duration: 8000,
      status: undefined,
      progress: undefined,
      live,
    }
    if (live) {
      setBusy(true)
      try {
        const groups = [
          ...d.targets.filter((i) => i < 3).map((i) => [i]),
          d.targets.filter((i) => i >= 3),
        ].filter((g) => g.length)
        for (const targets of groups) {
          const { id } = await api.dispatch({ ...d, at, targets })
          if (!id) throw Error()
          setRemote((prev) => [{ ...next, targets, id, progress: 0 }, ...prev])
          watch(id)
          setDetail(id)
        }
      } catch {
        notify('error')
      } finally {
        setBusy(false)
      }
    } else {
      setDemo((prev) => [next, ...prev])
      setDetail(next.id)
    }
    setDraft(undefined)
  }
  async function cancel() {
    if (live) {
      try {
        await api.cancel(detail)
        streams.current.get(detail)?.()
      } catch {
        notify('error')
        return
      }
    }
    const change = live ? setRemote : setDemo
    change((prev) => prev.map((j) => (j.id === detail ? { ...j, status: 'cancelled', progress: 0 } : j)))
  }
  const openSettings = () => setEditing(true)
  const status = live
    ? ready
      ? connection === 'mock'
        ? t('模拟服务已连接', 'Mock connected')
        : t('上游已连接', 'Connected')
      : t('未连接', 'Disconnected')
    : t('本地演示正常', 'Demo ready')
  const queue = { jobs, now, inspect: setDetail }
  return (
    <Language.Provider value={t}>
      <header>
        <div className="brand">
          <Mark />
          <b>SuperAI</b>
          <span> {brand.slice(8)}</span>
        </div>
        <div className="tools">
          <div className="mode" role="group" aria-label={t('工作模式', 'Mode')}>
            {[t('演示', 'Demo'), t('实时', 'Live')].map((s, i) => (
              <button
                key={i}
                disabled={busy}
                aria-pressed={+live === i}
                className={+live === i ? 'chosen' : ''}
                onClick={() => {
                  setLive(!!i)
                  if (i && !settings.upstream) openSettings()
                }}
              >
                <i />
                {s}
              </button>
            ))}
          </div>
          <button
            className="language"
            aria-pressed={english}
            aria-label="中文 / EN"
            onClick={() => setEnglish(!english)}
          >
            <Globe2 size={17} />
            <span className={english ? '' : 'bright'}>中文</span> /{' '}
            <span className={english ? 'bright' : ''}>EN</span>
          </button>
          <button className="settings" aria-label={t('设置', 'Settings')} onClick={openSettings}>
            <Settings2 size={18} />
            <span>{t('设置', 'Settings')}</span>
          </button>
        </div>
      </header>
      <div className="shell">
        <aside>
          <div className="rail-head">{t('工作空间', 'Workspace')}</div>
          <nav aria-label={t('工作空间', 'Workspace')}>
            {views.map((v, i) => {
              const Icon = icons[i]
              return (
                <button key={i} aria-current={view === i ? 'page' : undefined} onClick={() => setView(i)}>
                  <Icon />
                  {v}
                  {i === view && <ChevronRight size={15} />}
                </button>
              )
            })}
          </nav>
          <div className="rail-end">
            <div className="rail-head">{t('运行环境', 'System')}</div>
            <button className="system" onClick={openSettings}>
              <span>
                <Cpu />
                {t('引擎状态', 'Engine health')}
                <ArrowUpRight />
              </span>
              <small>
                <i />
                {status}
              </small>
              <span>
                <Wifi />
                {t('网络模式', 'Network')}
              </span>
              <small>{live ? t('上游服务', 'Upstream') : t('离线沙盒', 'Offline sandbox')}</small>
            </button>
            <footer>
              SuperAI Original (MIT)
              <br />
              <span>Matrix Pro · v1.0</span>
            </footer>
          </div>
        </aside>
        <main>
          <div className="page-head">
            <div>
              <h1>{views[view]}</h1>
              <p>
                {
                  [
                    t('统一管理 7 个平台的内容与分发', 'Manage content and distribution across 7 platforms'),
                    t(
                      '管理独立浏览器配置与专属 SK5 线路',
                      'Manage isolated browser profiles and dedicated SK5 routes',
                    ),
                    t('创作图文与多平台短视频分发包', 'Create articles and multi-channel video packages'),
                    t('安排分发时间，跟踪草稿进度', 'Schedule delivery and track drafts'),
                  ][view]
                }
              </p>
            </div>
            <div className="actions">
              {!live ? (
                <button
                  className="secondary"
                  onClick={() =>
                    run({
                      title: t(stories[3][0], stories[3][1]),
                      story: 3,
                      targets: [3, 4, 5, 6],
                      cover: 3,
                      at: 0,
                      interval: 30,
                    })
                  }
                >
                  <Play />
                  {t('一键演练', 'Run demo')}
                </button>
              ) : (
                <button className="secondary" onClick={openSettings}>
                  <RadioTower />
                  {status}
                </button>
              )}
              <button className="primary" onClick={() => compose()}>
                <Plus />
                {t('新建分发', 'New dispatch')}
              </button>
            </div>
          </div>
          {live && !ready && (
            <button className="warning" onClick={openSettings}>
              <SlidersHorizontal />
              {t('实时服务未连接，检查本地上游地址', 'Live service disconnected. Check local upstream URL.')}
              <ChevronRight />
            </button>
          )}
          {view === 0 && (
            <Dashboard
              {...queue}
              ready={ready}
              profiles={profiles}
              live={live}
              create={(i) => compose([i])}
              more={() => setView(3)}
            />
          )}
          <div hidden={view !== 1}>
            <Profiles
              key={String(live)}
              profiles={profiles}
              update={live ? setProfiles : setLocal}
              settings={openSettings}
              api={live ? api : undefined}
              url={settings.browserUrl}
            />
          </div>
          <div hidden={view !== 2}>
            <Studio submit={run} live={live} />
          </div>
          {view === 3 && <Calendar {...queue} plan={(at) => compose(undefined, at)} />}
          <div className="mobile-credit">SuperAI Original (MIT)</div>
        </main>
      </div>
      {draft && <Composer initial={draft} submit={run} close={() => setDraft(undefined)} live={live} />}
      {job && (
        <Detail
          job={job}
          now={now}
          close={() => setDetail('')}
          cancel={cancel}
          retry={() =>
            run({
              title: titleOf(job, t),
              targets: job.targets,
              cover: job.cover,
              interval: job.interval,
              body: job.body,
              file: job.file,
              titles: job.titles,
              original: job.original,
              frame: job.frame,
              story: job.story,
              at: 0,
            })
          }
        />
      )}
      {editing && (
        <Preferences
          values={settings}
          close={() => setEditing(false)}
          save={(v) => {
            setSettings(v)
            setEditing(false)
            notify('saved')
          }}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          {notice === 'saved' ? (
            <>
              <ShieldCheck />
              {t('设置已保存', 'Settings saved')}
            </>
          ) : (
            t('服务请求失败，请检查连接', 'Request failed. Check connection.')
          )}
          <button
            aria-label={t('关闭通知', 'Dismiss notification')}
            className="icon"
            onClick={() => notify('')}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </Language.Provider>
  )
}
