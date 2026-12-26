import { useRef, useState, type CSSProperties } from 'react'
import { Download, FilePenLine, ImagePlus, Send, Sparkles, UploadCloud, Video } from 'lucide-react'
import { nameOf, saveFile, scene, useT, type Translate } from './model'
import { Targets, type Submit } from './Dispatch'

const themes = [
  ['极简黑金', 'Black & gold'],
  ['财经深度', 'In depth'],
  ['杂志留白', 'Magazine'],
  ['科技蓝图', 'Blueprint'],
  ['暖调手账', 'Journal'],
  ['青柠波普', 'Lime pop'],
  ['赤陶', 'Terracotta'],
  ['雾蓝', 'Mist'],
  ['海盐', 'Sea salt'],
  ['月光', 'Moonlight'],
  ['新绿', 'Spring'],
  ['烟紫', 'Violet'],
  ['奶咖', 'Latte'],
  ['日落', 'Sunset'],
  ['松林', 'Pines'],
  ['朱砂', 'Vermilion'],
  ['墨迹', 'Ink'],
  ['古典', 'Classic'],
  ['山茶', 'Camellia'],
  ['诗集', 'Poetry'],
  ['旅行', 'Travel'],
  ['极昼', 'Polar'],
]
const inks = [
  '#967321',
  '#ac372f',
  '#191919',
  '#1252b7',
  '#ac682f',
  '#548200',
  '#a0482c',
  '#4c7291',
  '#1c879b',
  '#6e6e92',
  '#238a3a',
  '#9360ac',
  '#7b584b',
  '#c74320',
  '#236659',
  '#b23219',
  '#253350',
  '#8a5638',
  '#b63869',
  '#51479c',
  '#3e8875',
  '#075c81',
]
const sample = (t: Translate) =>
  t(
    '周末，我们沿着山路出发。傍晚的风穿过松林，远处的湖水映着落日。\n在这里，每一步都值得慢下来。',
    'We followed the mountain road on Saturday. At dusk, wind swept through the pines and the lake caught the sunset.\nHere, every step is worth slowing down for.',
  )
function humanize(text: string, t: Translate) {
  const plain = text
    .replace(/众所周知，?|值得一提的是，?|总而言之，?|非常|in conclusion,? |it is worth noting that /gi, '')
    .replace(/进行探索/g, '探索')
    .replace(/\s+/g, ' ')
    .trim()
  const sentences = plain.match(/[^。！？.!?]+[。！？.!?]*/g) ?? [plain]
  return (
    t('有个细节让我印象很深：', 'One detail stayed with me: ') + sentences.map((s) => s.trim()).join('\n\n')
  )
}
export default function Studio({ submit, live }: { submit: Submit; live: boolean }) {
  const t = useT(),
    [video, setVideo] = useState(false),
    [theme, setTheme] = useState(0),
    [text, setText] = useState<string>(),
    [title, setTitle] = useState<string>(),
    [score, setScore] = useState(0),
    [images, setImages] = useState(['', '']),
    [error, setError] = useState(false)
  const [file, setFile] = useState(''),
    [targets, setTargets] = useState([0, 1, 3, 4, 6]),
    [original, setOriginal] = useState(true),
    [frame, setFrame] = useState(0),
    [edits, setEdits] = useState<Record<number, string>>({})
  const article = useRef<HTMLElement>(null)
  async function exportArticle() {
    const clone = article.current?.cloneNode(true) as HTMLElement
    if (!images[0]) {
      const cover = clone.querySelector('img')!
      const blob = await (await fetch(cover.src)).blob()
      const reader = new FileReader()
      cover.src = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    }
    saveFile('article.html', '<!doctype html><meta charset="utf-8">' + clone.outerHTML, 'text/html')
  }
  const headline = title ?? t('山野日记｜追一场落日', 'Field notes: Chasing sunset'),
    body = text ?? sample(t),
    color = inks[theme]
  const style: CSSProperties = {
    backgroundColor: ['#fffdf4', '#fff', '#f4f8fe', '#fafafa'][theme % 4],
    color: '#302e2b',
    padding: 24,
    fontFamily: theme % 2 ? 'sans-serif' : 'serif',
    lineHeight: 1.85,
    fontSize: 15,
    borderTop: `5px solid ${color}`,
  }
  function loadImage(i: number, file?: File) {
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2000000) {
      setError(true)
      return
    }
    setError(false)
    const r = new FileReader()
    r.onload = () => setImages((prev) => prev.map((v, k) => (k === i ? String(r.result) : v)))
    r.readAsDataURL(file)
  }
  function choose(f?: File) {
    if (!f) return
    if (!/\.mp4$/i.test(f.name)) {
      setError(true)
      return
    }
    setFile(f.name)
    setEdits({})
    setError(false)
  }
  const titles = Object.fromEntries(
    targets.map((i) => [
      i,
      edits[i] ??
        `${[t('一分钟看完', 'In one minute'), t('今日精选', 'Today’s pick'), '', t('随手记录', 'My story'), t('灵感分享', 'Inspiration'), '', t('完整版', 'Full cut')][i]} · ${file ? file.slice(0, -4) : headline} #${nameOf(i, t)} #${t('旅行', 'Travel')}`,
    ]),
  )
  return (
    <div className="stack">
      <div className="choices">
        <button
          aria-pressed={!video}
          onClick={() => {
            setVideo(false)
            setError(false)
          }}
        >
          <FilePenLine />
          {t('图文排版', 'Article layout')}
        </button>
        <button
          aria-pressed={video}
          onClick={() => {
            setVideo(true)
            setError(false)
          }}
        >
          <Video />
          {t('短视频分发包', 'Video package')}
        </button>
      </div>
      {!video ? (
        <div className="studio">
          <section className="panel stack pad">
            <label>
              {t('文章标题', 'Headline')}
              <input value={headline} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              {t('参考文案', 'Reference text')}
              <textarea
                rows={6}
                value={body}
                onChange={(e) => {
                  setText(e.target.value)
                  setScore(0)
                }}
              />
            </label>
            <div className="between flex-wrap gap-2">
              <button
                className="secondary"
                disabled={!body.trim()}
                onClick={() => {
                  setText(humanize(body, t))
                  setScore(Math.max(63, 97 - Math.floor(body.length / 180)))
                }}
              >
                <Sparkles className="text-acid" />
                {t('AI 改写与去 AI 味（演示）', 'AI humanizer (demo)')}
              </button>
              {score > 0 && (
                <span className="text-signal">
                  {t('自然度', 'Naturalness')} {score}/100
                </span>
              )}
            </div>
            <label>
              {t('杂志主题', 'Magazine theme')} · {themes.length}
              <select value={theme} onChange={(e) => setTheme(+e.target.value)}>
                {themes.map(([cn, en], i) => (
                  <option key={i} value={i}>
                    {t(cn, en)}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              {images.map((url, i) => (
                <div className="slot" key={i}>
                  <label>
                    <ImagePlus size={17} />
                    {i ? t('正文插图', 'Inline image') : t('文章封面', 'Cover')}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => loadImage(i, e.target.files?.[0])}
                    />
                  </label>
                  {url && (
                    <button onClick={() => setImages(images.map((v, k) => (k === i ? '' : v)))}>
                      {t('移除', 'Remove')}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {error && (
              <p role="alert">
                {t('请选择小于 2 MB 的 PNG、JPG 或 WebP 图片。', 'Choose a PNG, JPG or WebP under 2 MB.')}
              </p>
            )}
            <button
              className="primary"
              disabled={!body.trim() || !headline.trim()}
              onClick={() =>
                submit({
                  title: headline,
                  story: title === undefined ? 0 : undefined,
                  targets: [2],
                  cover: 0,
                  interval: 30,
                  at: 0,
                  body: article.current?.outerHTML,
                })
              }
            >
              <Send />
              {t('推送公众号草稿箱', 'Send to article drafts')}
            </button>
          </section>
          <section className="panel pad stack">
            <div className="between">
              <h2>{t('实时预览', 'Live preview')}</h2>
              <button className="secondary" onClick={exportArticle}>
                <Download />
                HTML
              </button>
            </div>
            <article ref={article} style={style}>
              <img
                src={images[0] || scene(0)}
                alt=""
                style={{ width: '100%', height: 145, objectFit: 'cover' }}
              />
              <h1
                style={{
                  fontSize: 24,
                  fontWeight: 'bold',
                  color,
                  margin: '16px 0',
                  textAlign: theme % 3 === 0 ? 'center' : 'left',
                }}
              >
                {headline}
              </h1>
              {body.split('\n').map((s, i) => (
                <p style={{ marginBottom: 10, whiteSpace: 'pre-wrap' }} key={i}>
                  {s}
                  {!i && images[1] && <img alt="" style={{ width: '100%', marginTop: 12 }} src={images[1]} />}
                </p>
              ))}
            </article>
          </section>
        </div>
      ) : (
        <div className="studio">
          <section className="panel pad stack">
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                choose(e.dataTransfer.files[0])
              }}
            >
              <UploadCloud size={32} />
              {file || t('点击或拖入本地 MP4', 'Choose or drop a local MP4')}
              <input type="file" accept="video/mp4" onChange={(e) => choose(e.target.files?.[0])} />
            </label>
            {error && <p role="alert">{t('仅支持 MP4', 'Only MP4 supported')}</p>}
            <p className="note">
              {t(
                '演示素材 · 1080p · 00:48 · 仅发送分发包元数据，不上传视频。',
                'Sample · 1080p · 00:48 · Package metadata only. No video upload.',
              )}
            </p>
            <img className="preview-cover" src={scene(frame)} alt={t('封面帧', 'Cover frame')} />
            <div>
              {t('选择封面帧', 'Pick cover frame')} · 00:{String(frame * 12).padStart(2, '0')}
              <div className="covers">
                {[0, 1, 2, 3].map((i) => (
                  <button key={i} aria-pressed={frame === i} onClick={() => setFrame(i)}>
                    <img alt={String(i * 12) + 's'} src={scene(i)} />
                  </button>
                ))}
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={original} onChange={(e) => setOriginal(e.target.checked)} />
              {t('原创声明', 'Original work')}
            </label>
          </section>
          <section className="panel stack pad">
            <h2>{t('分平台标题与话题', 'Titles & tags')}</h2>
            <Targets options={[0, 1, 3, 4, 6]} selected={targets} onChange={setTargets} />
            {targets.map((i) => (
              <label key={i}>
                {nameOf(i, t)}
                <input value={titles[i]} onChange={(e) => setEdits({ ...edits, [i]: e.target.value })} />
              </label>
            ))}
            <button
              className="primary"
              disabled={!targets.length || targets.some((i) => !titles[i].trim())}
              onClick={() =>
                submit({
                  title: file || headline,
                  story: !file && title === undefined ? 0 : undefined,
                  targets,
                  cover: frame,
                  frame: frame * 12,
                  file,
                  titles,
                  original,
                  interval: 30,
                  at: 0,
                })
              }
            >
              <Send />
              {live ? t('确认提交分发包', 'Confirm dispatch') : t('加入分发队列', 'Queue package')}
            </button>
          </section>
        </div>
      )}
    </div>
  )
}
