import { useState } from 'react'
import { Cable, Gauge, RefreshCw, Settings2, Upload } from 'lucide-react'
import type { Bridge } from './api'
import { Modal, nameOf, useT, type Profile } from './model'

export function parseLines(input: string) {
  const seen = new Set<string>()
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\n$/, '')
    .split('\n')
    .map((raw, i) => {
      const parts = raw.split(':'),
        [host, port] = parts
      const validHost =
        host.length <= 253 &&
        (/^\d+(\.\d+){3}$/.test(host)
          ? host.split('.').every((n) => +n < 256 && String(+n) === n)
          : /[a-z]/i.test(host) &&
            host.split('.').every((n) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(n)))
      const endpoint = host.toLowerCase() + ':' + port
      if (
        parts.length !== 4 ||
        parts.some((p) => !p || /\s/.test(p)) ||
        !validHost ||
        !/^\d{1,5}$/.test(port) ||
        +port < 1 ||
        +port > 65535 ||
        seen.has(endpoint)
      )
        throw Error(String(i + 1))
      seen.add(endpoint)
      return { raw, endpoint }
    })
}
export default function Profiles({
  profiles,
  update,
  settings,
  api,
  url,
}: {
  profiles: Profile[]
  update: (profiles: Profile[]) => void
  settings: () => void
  api?: Bridge
  url: string
}) {
  const t = useT(),
    [target, setTarget] = useState<string>(),
    [lines, setLines] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [turn, setTurn] = useState(0)
  const columns = [
    'ID',
    t('账号别名', 'Alias'),
    t('平台', 'Platform'),
    'SK5',
    t('延迟', 'Latency'),
    t('城市 / 线路', 'City / ISP'),
    t('状态', 'Health'),
    t('到期日', 'Expiry'),
    t('操作', 'Actions'),
  ]
  const bound = profiles.filter((p) => p.endpoint).length
  const [pool, setPool] = useState<string[]>([])
  const open = (id: string) => {
    setError('')
    setLines('')
    setTarget(id)
  }
  async function action(work: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await work()
    } catch {
      setError(t('操作失败，请检查服务连接。', 'Operation failed. Check connectivity.'))
    } finally {
      setBusy(false)
    }
  }
  const change = (id: string, changes: Partial<Profile>) =>
    update(profiles.map((p) => (p.id === id ? { ...p, ...changes } : p)))
  function bind() {
    let parsed: ReturnType<typeof parseLines>
    try {
      parsed = parseLines(lines)
    } catch (e) {
      setError(t('格式错误或地址重复，行号：', 'Invalid or duplicate endpoint, line ') + (e as Error).message)
      return
    }
    if (target && parsed.length !== 1) {
      setError(t('请仅填写一行', 'Enter one line only'))
      return
    }
    if (!api && !target && pool.length + bound + parsed.length > 24) {
      setError(t('超出可用额度', 'Not enough slots'))
      return
    }
    if (
      !api &&
      parsed.some((p) => pool.includes(p.endpoint) || profiles.some((row) => row.endpoint === p.endpoint))
    ) {
      setError(t('地址已占用', 'Endpoint already allocated'))
      return
    }
    action(async () => {
      if (api) {
        await api.bind({ profileId: target, lines: parsed.map((p) => p.raw) })
        update(await api.profiles())
      } else if (target) change(target, { endpoint: parsed[0].endpoint, health: 1, ms: 0 })
      else setPool([...pool, ...parsed.map((p) => p.endpoint)])
      setLines('')
      setTarget(undefined)
    })
  }
  function test(p: Profile) {
    action(async () => {
      const ms = api ? (await api.test({ profileId: p.id })).ms : 18 + ((turn * 7 + p.ms) % 42)
      setTurn(turn + 1)
      change(p.id, { ms, health: ms > 0 ? 0 : 1 })
    })
  }
  function rotate(p: Profile) {
    action(async () => {
      if (api) {
        await api.bind({ profileId: p.id, rotate: true })
        update(await api.profiles())
        return
      }
      const endpoint = pool[0] ?? `slot-${turn + 1}.example.invalid:1080`
      setTurn(turn + 1)
      setPool(pool.slice(1))
      change(p.id, { endpoint, health: 1, ms: 0 })
    })
  }
  return (
    <div className="stack">
      <section className="panel pad between flex-wrap gap-4">
        <div>
          <h2>
            <Cable />
            {t('独享国内 SK5', 'Dedicated SK5')}
          </h2>
          <p className="mt-3">
            {t('已绑定', 'Assigned')} <b>{bound}</b> · {t('可用', 'Free')} <b>{api ? '—' : 24 - bound}</b> ·{' '}
            {t('已导入待分配', 'In reserve')} {pool.length} ·{' '}
            {api ? t('续费状态未知', 'Renewal unknown') : t('按月续费 · 正常', 'Monthly · Active')}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="secondary" onClick={settings} title={url}>
            <Settings2 />
            {t('浏览器接口', 'Browser API')}
          </button>
          <button className="primary" onClick={() => open('')}>
            <Upload />
            {t('批量导入 SK5', 'Import SK5')}
          </button>
        </div>
      </section>
      {error && target === undefined && <p role="alert">{error}</p>}
      <section className="panel overflow-x-auto profiles">
        <table aria-label={t('隔离账号', 'Isolated profiles')}>
          <thead>
            <tr>
              {columns.map((s) => (
                <th scope="col" key={s}>
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[0]}
                  </span>
                  {p.id}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[1]}
                  </span>
                  {p.alias}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[2]}
                  </span>
                  {nameOf(p.channel, t)}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[3]}
                  </span>
                  {p.endpoint ? p.endpoint.split(':').slice(0, 2).join(':') + ':••••' : '—'}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[4]}
                  </span>
                  {p.ms ? p.ms + ' ms' : '—'}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[5]}
                  </span>
                  {(
                    {
                      杭州: t('杭州', 'Hangzhou'),
                      上海: t('上海', 'Shanghai'),
                      成都: t('成都', 'Chengdu'),
                    } as Record<string, string>
                  )[p.city] ?? p.city}{' '}
                  / {api ? '—' : 'ISP ' + p.channel}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[6]}
                  </span>
                  {[t('在线', 'Online'), t('待检测', 'Untested'), t('即将到期', 'Expiring')][p.health]}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[7]}
                  </span>
                  {p.expires}
                </td>
                <td>
                  <span className="cell-label" aria-hidden="true">
                    {columns[8]}
                  </span>
                  <div className="flex gap-1">
                    {(
                      [
                        [t('绑定 SK5', 'Bind SK5'), Cable, () => open(p.id)],
                        [t('延迟测速', 'Test latency'), Gauge, () => test(p)],
                        [t('一键轮换', 'Rotate'), RefreshCw, () => rotate(p)],
                      ] as const
                    ).map(([text, Icon, run]) => (
                      <button
                        key={text}
                        aria-label={`${text} · ${p.id}`}
                        title={text}
                        disabled={busy}
                        className="icon"
                        onClick={run}
                      >
                        <Icon size={16} />
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {target !== undefined && (
        <Modal
          title={target ? t('绑定 SK5 · ', 'Bind SK5 · ') + target : t('批量导入 SK5', 'Import SK5')}
          close={() => {
            setTarget(undefined)
            setLines('')
            setError('')
          }}
        >
          <div className="stack">
            <label>
              {t('每行一个地址', 'One endpoint per line')}
              <textarea
                autoComplete="off"
                rows={5}
                value={lines}
                placeholder="host:port:user:pass"
                onChange={(e) => setLines(e.target.value)}
              />
            </label>
            <p>
              {t(
                '演示模式仅保留地址，使用轮换分配已导入的线路。',
                'Demo retains endpoints only. Rotate to assign imported slots.',
              )}
            </p>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy} onClick={bind}>
              {t('确认', 'Confirm')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
