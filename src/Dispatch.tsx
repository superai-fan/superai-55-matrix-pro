import { useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react'
import {
  channels,
  clock,
  dateKey,
  Modal,
  nameOf,
  percent,
  saveFile,
  scene,
  stageList,
  stateOf,
  titleOf,
  useT,
  type Draft,
  type Job,
} from './model'
import { Queue, type QueueProps } from './Dashboard'
export type Submit = (draft: Draft) => void
export function Targets({
  options,
  selected,
  onChange,
}: {
  options: readonly number[]
  selected: number[]
  onChange: (n: number[]) => void
}) {
  const t = useT()
  return (
    <div className="choices">
      {options.map((i) => {
        const Icon = channels[i].icon
        const active = selected.includes(i)
        return (
          <button
            key={i}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? selected.filter((n) => n !== i) : [...selected, i])}
          >
            <Icon size={16} />
            {nameOf(i, t)}
            {active && <Check size={13} />}
          </button>
        )
      })}
    </div>
  )
}
export function Composer({
  initial,
  close,
  submit,
  live,
}: {
  initial: Draft
  close: () => void
  submit: Submit
  live: boolean
}) {
  const t = useT(),
    [draft, set] = useState(initial)
  const patch = (d: Partial<Draft>) => set((prev) => ({ ...prev, ...d }))
  const publish = live && draft.targets.some((i) => i < 2)
  return (
    <Modal title={t('新建分发', 'New dispatch')} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.title.trim() && draft.targets.length) submit(draft)
        }}
      >
        <label>
          {t('任务标题', 'Task title')}
          <input
            required
            maxLength={100}
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value, story: undefined })}
          />
        </label>
        <div>
          {t('封面预览', 'Cover preview')}
          <div className="covers">
            {[0, 1, 2, 3].map((i) => (
              <button
                type="button"
                key={i}
                aria-pressed={draft.cover === i}
                onClick={() => patch({ cover: i })}
              >
                <img src={scene(i)} alt={t('封面 ', 'Cover ') + (i + 1)} />
              </button>
            ))}
          </div>
        </div>
        <div>
          {t('目标平台', 'Destinations')}
          <Targets
            options={[0, 1, 2, 3, 4, 5, 6]}
            selected={draft.targets}
            onChange={(targets) => patch({ targets })}
          />
        </div>
        <div className="form-grid">
          <label>
            {t('间隔（秒）', 'Spacing (sec)')}
            <input
              type="number"
              required
              min={15}
              max={3600}
              value={draft.interval || ''}
              onChange={(e) => patch({ interval: +e.target.value })}
            />
          </label>
          <label>
            {t('排期（留空立即执行）', 'Schedule (blank = now)')}
            <input
              type="datetime-local"
              min={dateKey(Date.now()) + 'T' + clock(Date.now())}
              value={draft.at ? dateKey(draft.at) + 'T' + clock(draft.at) : ''}
              onChange={(e) => patch({ at: e.target.value ? new Date(e.target.value).getTime() : 0 })}
            />
          </label>
        </div>
        <p className="note">
          {publish
            ? t(
                '所选直连视频渠道将通过官方接口提交发布。',
                'Selected direct video channels will submit for publication.',
              )
            : t('仅保存草稿，发布前需人工确认。', 'Drafts only. Review manually before publishing.')}
        </p>
        <button disabled={!draft.targets.length || !draft.title.trim()} className="primary">
          <Play />
          {publish
            ? t('确认提交发布', 'Confirm publication')
            : draft.at
              ? t('加入排期', 'Schedule')
              : t('开始分发', 'Start dispatch')}
        </button>
      </form>
    </Modal>
  )
}
export function Detail({
  job,
  now,
  close,
  cancel,
  retry,
}: {
  job: Job
  now: number
  close: () => void
  cancel: () => void
  retry: () => void
}) {
  const t = useT(),
    p = percent(job, now),
    waiting = job.at > now,
    stopped = job.status === 'cancelled' || job.status === 'failed'
  const title = titleOf(job, t),
    done = p === 100
  return (
    <Modal title={t('任务详情', 'Task details')} close={close}>
      <div className="stack">
        <img className="preview-cover" alt="" src={scene(job.cover)} />
        <h3>{title}</h3>
        <p>{job.targets.map((i) => nameOf(i, t)).join(' · ')}</p>
        <div className="between">
          <span className="text-signal" role="status">
            {stateOf(job, now, t)}
          </span>
          {waiting ? `${dateKey(job.at)} ${clock(job.at)}` : p + '%'}
        </div>
        <div
          className="track"
          role="progressbar"
          aria-label={t('分发进度', 'Dispatch progress')}
          aria-valuenow={p}
        >
          <div style={{ width: p + '%' }} />
        </div>
        <ol>
          {stageList(
            t,
            job.targets.every((i) => i < 3),
          ).map((step, i) => (
            <li className={!waiting && !stopped && i * 25 <= p ? 'lit' : ''} key={i}>
              <span>{p >= (i + 1) * 25 ? <Check size={14} /> : i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <div className="note">
          {t('账号环境', 'Account sessions')}:{' '}
          {job.targets.some((i) => i >= 3) ? t('独立隔离', 'Isolated') : t('官方授权', 'Official API')} ·{' '}
          {t('安全间隔', 'Rate interval')} {job.interval}s
          {!job.live && t(' · 加速演练', ' · Accelerated demo')}
        </div>
        {job.titles &&
          job.targets.map((i) => (
            <p key={i}>
              {nameOf(i, t)} · {job.titles?.[i]}
            </p>
          ))}
        {done ? (
          <button
            className="primary"
            onClick={() =>
              saveFile(
                'matrix-' + job.id + '.json',
                JSON.stringify(
                  { ...job, title, channels: job.targets.map((i) => nameOf(i, t)), progress: 100 },
                  null,
                  2,
                ),
              )
            }
          >
            <Download />
            {t('导出结果', 'Export result')}
          </button>
        ) : stopped ? (
          <button className="primary" onClick={retry}>
            <RotateCcw />
            {t('重试', 'Retry')}
          </button>
        ) : (
          <button className="secondary" onClick={cancel}>
            <Square />
            {t('取消任务', 'Cancel task')}
          </button>
        )}
      </div>
    </Modal>
  )
}
export function Calendar({ jobs, now, inspect, plan }: QueueProps & { plan: (ms: number) => void }) {
  const t = useT(),
    [day, setDay] = useState(now),
    [daily, setDaily] = useState(false)
  const shift = (n: number) => {
    const d = new Date(day)
    d.setDate(d.getDate() + n)
    return d.getTime()
  }
  const start = daily ? 0 : -((new Date(day).getDay() + 6) % 7)
  const dates = Array.from({ length: daily ? 1 : 7 }, (_, i) => shift(start + i))
  return (
    <div className="stack">
      <section className="panel pad">
        <div className="between flex-wrap gap-3">
          <h2>
            <CalendarDays />
            {dateKey(day).slice(0, 7)}
          </h2>
          <div className="flex items-center gap-1">
            <button
              className="icon"
              aria-label={t('上一个', 'Previous')}
              onClick={() => setDay(shift(-dates.length))}
            >
              <ChevronLeft />
            </button>
            <button className="secondary" onClick={() => setDay(now)}>
              {t('今天', 'Today')}
            </button>
            <button
              className="icon"
              aria-label={t('下一个', 'Next')}
              onClick={() => setDay(shift(dates.length))}
            >
              <ChevronRight />
            </button>
            <button className="secondary" onClick={() => setDaily(!daily)}>
              {daily ? t('周视图', 'Week') : t('日视图', 'Day')}
            </button>
          </div>
        </div>
        <div className={'calendar ' + (daily ? 'daily' : '')}>
          {dates.map((ms) => (
            <div key={ms}>
              <button
                className={dateKey(ms) === dateKey(day) ? 'text-acid' : ''}
                onClick={() => {
                  setDay(ms)
                  setDaily(true)
                }}
              >
                {new Date(ms).toLocaleDateString(t('zh-CN', 'en-US'), { weekday: 'short', day: 'numeric' })}
              </button>
              {jobs
                .filter((j) => dateKey(j.at) === dateKey(ms))
                .map((j) => (
                  <button className="event" key={j.id} onClick={() => inspect(j.id)}>
                    {clock(j.at)} · {titleOf(j, t)}
                  </button>
                ))}
              <button
                disabled={dateKey(ms) < dateKey(now)}
                onClick={() =>
                  plan(dateKey(ms) === dateKey(now) ? now + 600000 : new Date(ms).setHours(10, 0, 0, 0))
                }
              >
                + {t('排期', 'Plan')}
              </button>
            </div>
          ))}
        </div>
      </section>
      <Queue {...{ jobs, now, inspect }} all />
    </div>
  )
}
