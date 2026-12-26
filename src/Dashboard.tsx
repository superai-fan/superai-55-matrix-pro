import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Layers3,
  ListVideo,
  Radio,
  ShieldCheck,
  Unplug,
  Users,
  FileEdit,
  Send,
  Waypoints,
} from 'lucide-react'
import { useState } from 'react'
import {
  channels,
  clock,
  dateKey,
  nameOf,
  percent,
  scene,
  stageList,
  stateOf,
  titleOf,
  useT,
  type Job,
  type Profile,
} from './model'

export type QueueProps = { jobs: Job[]; now: number; inspect: (id: string) => void }
export function Queue({ jobs, now, inspect, all, more }: QueueProps & { all?: boolean; more?: () => void }) {
  const t = useT()
  const [filter, set] = useState(0)
  const active = jobs.filter((j) => !j.status && percent(j, now) < 100 && j.at <= now)
  const done = jobs.filter((j) => percent(j, now) === 100)
  const shown = [jobs, active, done][filter]
  return (
    <section className="panel queue">
      <div className="panel-head">
        <h2>
          <ListVideo />
          {t('分发队列', 'Dispatch queue')}
        </h2>
        <span className="counter">
          <i />
          {active.length} {t('运行中', 'active')}
        </span>
      </div>
      <div className="q-tabs">
        {[t('全部', 'All'), t('进行中', 'Running'), t('已完成', 'Done')].map((text, i) => (
          <button
            key={i}
            aria-pressed={filter === i}
            className={filter === i ? 'selected' : ''}
            onClick={() => set(i)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="q-list">
        {shown.slice(0, all ? undefined : 4).map((j) => {
          const p = percent(j, now),
            waiting = j.at > now,
            failed = j.status === 'cancelled' || j.status === 'failed',
            running = !failed && !waiting && p < 100
          const Icon = failed ? CircleAlert : waiting ? CalendarClock : CheckCheck
          return (
            <button className="task" key={j.id} onClick={() => inspect(j.id)}>
              <div className="flex items-center gap-3 min-w-0">
                <img alt="" src={scene(j.cover)} />
                <div className="flex-1 min-w-0">
                  <strong className="block truncate">{titleOf(j, t)}</strong>
                  <small className="block truncate">{j.targets.map((i) => nameOf(i, t)).join(' · ')}</small>
                </div>
                <ChevronRight size={15} />
              </div>
              {running ? (
                <>
                  <div className="between job-meta">
                    <span>
                      {
                        stageList(
                          t,
                          j.targets.every((i) => i < 3),
                        )[Math.floor(p / 25)]
                      }
                    </span>
                    <b>{p}%</b>
                  </div>
                  <div className="track">
                    <div style={{ width: p + '%' }} />
                  </div>
                </>
              ) : (
                <div className={'between job-meta ' + (waiting || failed ? '' : 'success')}>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon size={14} />
                    {stateOf(j, now, t)}
                  </span>
                  <span>{clock(j.at)}</span>
                </div>
              )}
            </button>
          )
        })}
        {!shown.length && <p className="empty">{t('暂无任务', 'No tasks yet')}</p>}
      </div>
      {more && (
        <button className="more" onClick={more}>
          {t('查看全部任务', 'View all tasks')}
          <ArrowRight size={15} />
        </button>
      )}
    </section>
  )
}

export function Dashboard({
  jobs,
  now,
  inspect,
  more,
  create,
  profiles,
  live,
  ready,
}: QueueProps & {
  more: () => void
  create: (n: number) => void
  profiles: Profile[]
  live: boolean
  ready: boolean
}) {
  const t = useT(),
    [filter, set] = useState(0)
  const items = channels.map((c, i) => {
    const linked = profiles.filter((p) => p.channel === i),
      online = linked.some((p) => p.health === 0)
    const added = jobs.filter(
      (j) =>
        j.targets.includes(i) &&
        percent(j, now) === 100 &&
        dateKey(j.start) === dateKey(now) &&
        !j.id.startsWith('M-208'),
    ).length
    return {
      ...c,
      i,
      online,
      count: linked.length,
      sk: linked.some((p) => p.endpoint && p.health === 0),
      drafts: (live ? 0 : c.drafts) + (!live || i > 1 ? added : 0),
      posts: live ? (i < 2 ? added : 0) : c.posts,
    }
  })
  const stats = [
    { label: t('在线平台', 'Online'), icon: Waypoints, n: items.filter((c) => c.online).length },
    { label: t('绑定账号', 'Accounts'), icon: Users, n: profiles.length },
    { label: t('今日草稿', 'Drafts today'), icon: FileEdit, n: items.reduce((acc, c) => acc + c.drafts, 0) },
    { label: t('今日发布', 'Published'), icon: Send, n: items.reduce((acc, c) => acc + c.posts, 0) },
  ]
  return (
    <>
      <section className="hero">
        <div className="flex items-center gap-2">
          <Activity className="text-acid" size={19} />
          <h2>{t('今日概况', 'Today’s overview')}</h2>
          <span className="date">
            <Clock3 size={13} />
            {dateKey(now).replaceAll('-', '.')} &nbsp;{clock(now)}
          </span>
        </div>
        <div className="metrics">
          {stats.map(({ label, n, icon: Icon }, i) => (
            <div key={label}>
              <div>
                <Icon size={15} />
                {label}
              </div>
              <strong>
                {live && !ready ? '—' : n}
                {!i && <small> / 7</small>}
              </strong>
            </div>
          ))}
        </div>
      </section>
      <div className="dash-grid">
        <section className="panel platforms">
          <div className="panel-head">
            <h2>
              <Layers3 />
              {t('平台矩阵', 'Platform matrix')}
              <span className="num">07</span>
            </h2>
            <select
              className="filter"
              value={filter}
              aria-label={t('引擎筛选', 'Filter engines')}
              onChange={(e) => set(+e.target.value)}
            >
              <option value={0}>{t('全部引擎', 'All engines')}</option>
              <option value={1}>{t('官方直连', 'Direct API')}</option>
              <option value={2}>{t('隔离草稿', 'Isolated')}</option>
            </select>
          </div>
          <div className="matrix row-head">
            {[
              t('平台', 'Platform'),
              t('分发引擎', 'Engine'),
              t('连接', 'Health'),
              t('账号', 'Profiles'),
              'SK5',
              t('草稿', 'Drafts'),
              t('发布', 'Posts'),
              t('操作', 'Action'),
            ].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          {items
            .filter((c) => !filter || (filter === 1 ? c.i < 3 : c.i >= 3))
            .map(({ i, color, icon: Icon, count, online, sk, drafts, posts }) => (
              <button key={i} className="matrix row-data" onClick={() => create(i)}>
                <span>
                  <b className="channel-icon" style={{ color, background: color + '18' }}>
                    <Icon size={19} />
                  </b>
                  {nameOf(i, t)}
                </span>
                <span>
                  <span className={'badge ' + (i < 3 ? 'direct' : 'isolated')}>
                    {i < 3 ? <Radio /> : <ShieldCheck />}
                    {i < 3 ? t('官方直连', 'Direct API') : t('隔离草稿', 'Isolated')}
                  </span>
                </span>
                <span className={'health ' + (online ? '' : 'off')}>
                  <i />
                  {online ? t('在线', 'Online') : t('离线', 'Offline')}
                </span>
                <span>{count}</span>
                <span>
                  <span className="sr-only">
                    {sk ? t('SK5 已绑定', 'SK5 bound') : t('SK5 未绑定', 'SK5 unbound')}
                  </span>
                  {sk ? <ShieldCheck className="text-signal" size={17} /> : <Unplug size={15} />}
                </span>
                <span>{drafts}</span>
                <span>{posts}</span>
                <span>
                  <span className="sr-only">{t('分发至', 'Dispatch to ') + nameOf(i, t)}</span>
                  <ArrowUpRight className="arrow" size={27} />
                </span>
              </button>
            ))}
          <div className="platform-foot">
            <span>
              <Radio />
              {t('官方直连', 'Direct API')} · 3
            </span>
            <span>
              <ShieldCheck />
              {t('隔离存草稿', 'Isolated drafts')} · 4
            </span>
          </div>
        </section>
        <Queue {...{ jobs, now, inspect, more }} />
      </div>
    </>
  )
}
