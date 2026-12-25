import { React } from './runtime'
import {
  ApiError,
  createLessonPlanSet,
  exportLessonPlan,
  exportLessonPlanSet,
  fetchAIStatus,
  fetchLessonPlanSet,
  fetchTextbookChapters,
  getApiErrorMessage,
  pageImageUrl,
  retryLessonPlanSet,
  selectLessonPlan,
} from './api'
import { safeFileName, stageLabel, typeLabel } from './meta'
import { PlanEditor } from './PlanEditor'
import { t } from './i18n'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  PanelHeading,
  SectionHeading,
  Spinner,
} from './ui'
import type {
  AIStatus,
  ChapterRecord,
  LessonPlan,
  LessonPlanSet,
  Notify,
  ReviewData,
  ReviewFragment,
} from './types'

interface ChaptersViewProps {
  textbookId: number
  onBack: () => void
  notify: Notify
}

const PLAN_SET_STORE_PREFIX = 'dsh.teachingDesign.planSet.'
const CHAPTER_STORE_PREFIX = 'dsh.teachingDesign.chapter.'

function readStoredChapterId(textbookId: number): number | null {
  try {
    const raw = window.localStorage.getItem(`${CHAPTER_STORE_PREFIX}${textbookId}`)
    const value = Number(raw)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

function rememberChapterId(textbookId: number, chapterId: number): void {
  try {
    window.localStorage.setItem(`${CHAPTER_STORE_PREFIX}${textbookId}`, String(chapterId))
  } catch {
    // Storage may be unavailable; the current page still works.
  }
}

function readStoredPlanSetId(chapterId: number): number | null {
  try {
    const raw = window.localStorage.getItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`)
    const value = Number(raw)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

function rememberPlanSetId(chapterId: number, setId: number): void {
  try {
    window.localStorage.setItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`, String(setId))
  } catch {
    // Storage may be unavailable; the active page still keeps the plan set.
  }
}

function forgetPlanSetId(chapterId: number): void {
  try {
    window.localStorage.removeItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`)
  } catch {
    // Ignore storage failures.
  }
}

interface FlatChapter {
  chapter: ChapterRecord
  depth: number
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = safeFileName(filename)
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function fragmentLabel(fragment: ReviewFragment): string {
  if (fragment.page_no !== null) {
    return `${t('第 {page} 页', { page: fragment.page_no })} · ${t('块 {index}', {
      index: fragment.block_index,
    })}`
  }
  try {
    const locator = JSON.parse(fragment.source_locator_json)
    if (locator.kind === 'table') {
      return `${t('表格 {table}', { table: Number(locator.table_index) + 1 })} · ${t(
        '第 {row} 行第 {cell} 列',
        {
          row: Number(locator.row_index) + 1,
          cell: Number(locator.cell_index) + 1,
        },
      )}`
    }
    return t('段落 {index}', { index: Number(locator.paragraph_index) + 1 })
  } catch {
    return t('原文片段')
  }
}

function PlanDetail(props: { plan: LessonPlan; onEdit: () => void }) {
  const plan = props.plan
  const content = plan.content ?? ({} as LessonPlan['content'])
  const knowledge = content.objectives?.knowledge ?? []
  const skills = content.objectives?.skills ?? []
  const attitude = content.objectives?.attitude ?? []
  const keyPoints = content.key_points ?? []
  const difficulties = content.difficulties ?? []
  const process = content.process ?? []
  const basicHomework = content.homework?.basic ?? []
  const extendedHomework = content.homework?.extended ?? []
  const assessment = content.assessment ?? []
  const videos = content.video_resources ?? []

  return (
    <section className="tdw-panel tdw-plan-expanded">
      <div className="tdw-plan-detail__meta">
        <Badge tone="info">{plan.method_name}</Badge>
        <span>{content.duration}</span>
        <span className="tdw-plan-detail__spacer" />
        <Button size="sm" onClick={props.onEdit}>
          {t('编辑教学设计')}
        </Button>
      </div>
      <p className="tdw-plan-detail__summary">{plan.summary}</p>

      <h3>{t('教学目标')}</h3>
      <div className="tdw-objective-grid">
        <div>
          <strong>{t('知识与技能')}</strong>
          <ul>
            {[...knowledge, ...skills].map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <strong>{t('过程与素养')}</strong>
          <ul>
            {attitude.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3>{t('教学重点与难点')}</h3>
      <div className="tdw-objective-grid">
        <div>
          <strong>{t('重点')}</strong>
          <ul>
            {keyPoints.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <strong>{t('难点')}</strong>
          <ul>
            {difficulties.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3>{t('教学过程')}</h3>
      <div className="tdw-process-table">
        <div className="tdw-process-row tdw-process-row--head">
          <span>{t('环节')}</span>
          <span>{t('时间')}</span>
          <span>{t('教师活动')}</span>
          <span>{t('学生活动')}</span>
          <span>{t('设计意图')}</span>
        </div>
        {process.map((stage, index) => (
          <div className="tdw-process-row" key={`${stage.stage}-${index}`}>
            <strong>{stage.stage}</strong>
            <span>{stage.minutes}′</span>
            <span>{stage.teacher}</span>
            <span>{stage.student}</span>
            <span>{stage.intent}</span>
          </div>
        ))}
      </div>

      <h3>{t('作业与评价')}</h3>
      <div className="tdw-objective-grid">
        <div>
          <strong>{t('基础作业')}</strong>
          <ul>
            {basicHomework.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
          <strong>{t('拓展作业')}</strong>
          <ul>
            {extendedHomework.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <strong>{t('评价方式')}</strong>
          <ul>
            {assessment.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3>{t('视频资源')}</h3>
      {videos.length ? (
        <div className="tdw-video-links">
          {videos.map((video, index) => (
            <a
              key={`${video.url}-${index}`}
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {video.title}
              {video.source ? <small>{video.source}</small> : null}
            </a>
          ))}
        </div>
      ) : (
        <p className="tdw-empty-hint">
          {t('本方案未引用视频资源，不生成虚假链接。')}
        </p>
      )}
    </section>
  )
}

export function ChaptersView(props: ChaptersViewProps) {
  const [data, setData] = React.useState<ReviewData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const [aiStatus, setAiStatus] = React.useState<AIStatus | null>(null)

  const [planVisible, setPlanVisible] = React.useState(false)
  const [planSet, setPlanSet] = React.useState<LessonPlanSet | null>(null)
  const [planChapterId, setPlanChapterId] = React.useState<number | null>(null)
  const [planError, setPlanError] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [retrying, setRetrying] = React.useState(false)
  const [selectingId, setSelectingId] = React.useState<number | null>(null)
  const [exportingPlanId, setExportingPlanId] = React.useState<number | null>(null)
  const [exportingSelected, setExportingSelected] = React.useState(false)
  const [exportingSet, setExportingSet] = React.useState(false)
  const [expandedPlanId, setExpandedPlanId] = React.useState<number | null>(null)
  const [editingPlanId, setEditingPlanId] = React.useState<number | null>(null)
  const [planErrorBusy, setPlanErrorBusy] = React.useState(false)
  const planSectionRef = React.useRef<HTMLElement | null>(null)
  const planDetailRef = React.useRef<HTMLDivElement | null>(null)
  const restoreSeq = React.useRef(0)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await fetchTextbookChapters(props.textbookId)
      setData(result)
      const storedChapterId = readStoredChapterId(props.textbookId)
      const storedChapter = storedChapterId
        ? result.chapters.find((chapter) => chapter.id === storedChapterId)
        : undefined
      const firstWithContent =
        storedChapter ??
        result.chapters.find((chapter) =>
          result.fragments.some((fragment) => fragment.chapter_id === chapter.id),
        ) ??
        result.chapters[0]
      setSelectedId(firstWithContent?.id ?? null)
    } catch (caught) {
      setError(getApiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    void load()
    fetchAIStatus()
      .then(setAiStatus)
      .catch(() => setAiStatus(null))
  }, [props.textbookId])

  const { flatChapters, chapterMap, childrenMap } = React.useMemo(() => {
    const map = new Map<number, ChapterRecord>()
    const children = new Map<number | null, ChapterRecord[]>()
    for (const chapter of data?.chapters ?? []) {
      map.set(chapter.id, chapter)
      const parent = chapter.parent_id ?? null
      const list = children.get(parent) ?? []
      list.push(chapter)
      children.set(parent, list)
    }
    children.forEach((list) =>
      list.sort((a, b) => a.order_index - b.order_index),
    )
    const flat: FlatChapter[] = []
    const walk = (parentId: number | null, depth: number) => {
      for (const chapter of children.get(parentId) ?? []) {
        flat.push({ chapter, depth })
        walk(chapter.id, depth + 1)
      }
    }
    walk(null, 0)
    return { flatChapters: flat, chapterMap: map, childrenMap: children }
  }, [data])

  const selectedChapter = selectedId === null ? null : chapterMap.get(selectedId) ?? null

  const pageNumbers = React.useMemo(() => {
    if (!data || !selectedChapter) return []
    if (data.textbook.file_ext !== 'pdf') return []
    if (selectedChapter.page_start === null || selectedChapter.page_end === null) {
      return []
    }
    const pages: number[] = []
    for (
      let page = selectedChapter.page_start;
      page <= selectedChapter.page_end;
      page += 1
    ) {
      pages.push(page)
    }
    return pages
  }, [data, selectedChapter])

  const selectedFragments = React.useMemo(() => {
    if (!data || selectedId === null) return []
    const ids = new Set<number>()
    const walk = (chapterId: number) => {
      ids.add(chapterId)
      for (const child of childrenMap.get(chapterId) ?? []) walk(child.id)
    }
    walk(selectedId)
    return data.fragments.filter(
      (fragment) =>
        fragment.chapter_id !== null && ids.has(fragment.chapter_id),
    )
  }, [data, selectedId, childrenMap])

  const chapterTitle = React.useMemo(() => {
    if (planChapterId === null) return ''
    return chapterMap.get(planChapterId)?.title ?? ''
  }, [chapterMap, planChapterId])

  const planSetReady = planSet?.status === 'succeeded'
  const planSetFailed = planSet?.status === 'failed'
  const planWorking =
    !!planSet && ['queued', 'running'].includes(planSet.status)
  const expandedPlan =
    expandedPlanId === null
      ? null
      : planSet?.plans.find((plan) => plan.id === expandedPlanId) ?? null
  const editingPlan =
    expandedPlan && expandedPlan.id === editingPlanId ? expandedPlan : null
  const selectedPlan =
    planSet?.selected_plan_id
      ? planSet.plans.find((plan) => plan.id === planSet.selected_plan_id) ?? null
      : null
  const providerLabel = planSet
    ? planSet.provider === 'local'
      ? t('本地教学策略模板生成（未配置在线模型）')
      : t('在线模型：{model}', {
          model: planSet.model ?? planSet.provider ?? 'AI',
        })
    : ''

  React.useEffect(() => {
    if (!planSet || !planWorking) return
    const id = planSet.id
    const timer = window.setInterval(() => {
      fetchLessonPlanSet(id)
        .then((next) => {
          setPlanSet(next)
          setPlanError('')
        })
        .catch((caught) => setPlanError(getApiErrorMessage(caught)))
    }, 1200)
    return () => window.clearInterval(timer)
  }, [planSet?.id, planWorking])

  // Restore the last plan set used for a chapter in this browser. The server
  // keeps the plan set; localStorage only remembers which set belongs to the
  // chapter, so a refresh, panel switch, or chapter revisit can resume it.
  React.useEffect(() => {
    if (!data || selectedId === null) return
    const storedId = readStoredPlanSetId(selectedId)
    if (!storedId) return
    restoreSeq.current += 1
    const seq = restoreSeq.current
    let cancelled = false
    fetchLessonPlanSet(storedId)
      .then((next) => {
        if (cancelled || seq !== restoreSeq.current) return
        if (next.chapter_id !== selectedId) {
          forgetPlanSetId(selectedId)
          return
        }
        setPlanChapterId(selectedId)
        setPlanSet(next)
        setPlanVisible(true)
        setPlanError('')
      })
      .catch((caught) => {
        if (cancelled || seq !== restoreSeq.current) return
        if (caught instanceof ApiError && caught.status === 404) {
          forgetPlanSetId(selectedId)
        }
      })
    return () => {
      cancelled = true
    }
  }, [data, selectedId])

  const pageRange = React.useMemo(() => {
    if (!selectedChapter) return ''
    if (selectedChapter.page_start === null || selectedChapter.page_end === null) {
      return t('无固定页码')
    }
    if (selectedChapter.page_start === selectedChapter.page_end) {
      return t('第 {page} 页', { page: selectedChapter.page_start })
    }
    return t('第 {start}–{end} 页', {
      start: selectedChapter.page_start,
      end: selectedChapter.page_end,
    })
  }, [selectedChapter])

  function resetPlanState() {
    setPlanVisible(false)
    setPlanSet(null)
    setPlanChapterId(null)
    setPlanError('')
    setExpandedPlanId(null)
    setEditingPlanId(null)
  }

  function toggleDesign(plan: LessonPlan) {
    if (editingPlanId !== null) return
    const nextId = expandedPlanId === plan.id ? null : plan.id
    setExpandedPlanId(nextId)
    if (nextId !== null) {
      window.setTimeout(() => {
        planDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }, 60)
    }
  }

  function startEditing(plan: LessonPlan) {
    setEditingPlanId(plan.id)
  }

  function handlePlanSaved(updated: LessonPlan) {
    setPlanSet((current) =>
      current
        ? {
            ...current,
            plans: current.plans.map((plan) =>
              plan.id === updated.id ? updated : plan,
            ),
          }
        : current,
    )
    setEditingPlanId(null)
    props.notify('教学设计已保存', 'success')
  }

  function selectChapter(id: number) {
    setSelectedId(id)
    rememberChapterId(props.textbookId, id)
    resetPlanState()
  }

  async function generatePlans() {
    if (!selectedId) return
    restoreSeq.current += 1
    setPlanChapterId(selectedId)
    setPlanSet(null)
    setExpandedPlanId(null)
    setEditingPlanId(null)
    setPlanError('')
    setPlanVisible(true)
    setCreating(true)
    window.setTimeout(() => {
      planSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
    try {
      const created = await createLessonPlanSet(selectedId)
      setPlanSet(created)
      rememberPlanSetId(selectedId, created.id)
      props.notify('已开始生成 3 套教学设计', 'success')
    } catch (caught) {
      setPlanError(getApiErrorMessage(caught))
    } finally {
      setCreating(false)
    }
  }

  async function retryPlans() {
    if (!planSet) return
    setRetrying(true)
    setPlanError('')
    try {
      const next = await retryLessonPlanSet(planSet.id)
      setPlanSet(next)
    } catch (caught) {
      setPlanError(getApiErrorMessage(caught))
    } finally {
      setRetrying(false)
    }
  }

  async function retryPlanError() {
    setPlanErrorBusy(true)
    try {
      if (planSet) {
        const next = await fetchLessonPlanSet(planSet.id)
        setPlanSet(next)
        setPlanError('')
      } else {
        await generatePlans()
      }
    } catch (caught) {
      setPlanError(getApiErrorMessage(caught))
    } finally {
      setPlanErrorBusy(false)
    }
  }

  async function choosePlan(plan: LessonPlan) {
    if (!planSet) return
    setSelectingId(plan.id)
    try {
      const next = await selectLessonPlan(planSet.id, plan.id)
      setPlanSet(next)
      props.notify('已选定这套教学设计', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setSelectingId(null)
    }
  }

  async function downloadPlan(plan: LessonPlan) {
    setExportingPlanId(plan.id)
    try {
      downloadBlob(await exportLessonPlan(plan.id), `${plan.title}.docx`)
      props.notify('导出完成', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setExportingPlanId(null)
    }
  }

  async function downloadSelected() {
    if (!selectedPlan) return
    setExportingSelected(true)
    try {
      downloadBlob(await exportLessonPlan(selectedPlan.id), `${selectedPlan.title}.docx`)
      props.notify('导出完成', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setExportingSelected(false)
    }
  }

  async function downloadSet() {
    if (!planSet) return
    setExportingSet(true)
    try {
      downloadBlob(
        await exportLessonPlanSet(planSet.id),
        `${chapterTitle}_三套教学设计.docx`,
      )
      props.notify('导出完成', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setExportingSet(false)
    }
  }

  return (
    <div className="tdw-page tdw-page--chapters">
      <SectionHeading
        eyebrow="TEXTBOOK CHAPTERS"
        title={data?.textbook.title ?? t('教材章节')}
        description={t(
          '点击左侧章节查看教材页面截图，在右下方直接生成教学设计。',
        )}
        actions={
          <Button icon="back" onClick={props.onBack}>
            {t('返回教材库')}
          </Button>
        }
      />

      {error ? (
        <Alert
          tone="danger"
          title={t('章节读取失败')}
          action={
            <Button size="sm" icon="refresh" onClick={() => void load()}>
              {t('重试')}
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading && !data ? (
        <div className="tdw-panel tdw-loading-panel">
          <Spinner label={t('正在读取章节…')} />
        </div>
      ) : null}

      {data ? (
        <div className="tdw-chapter-layout">
          <aside className="tdw-panel tdw-chapter-nav">
            <PanelHeading
              title={t('章节目录')}
              description={t('共 {count} 个节点', {
                count: data.chapters.length,
              })}
            />
            <div className="tdw-chapter-list">
              {flatChapters.map(({ chapter, depth }) => (
                <button
                  key={chapter.id}
                  type="button"
                  className={`tdw-chapter-item${
                    selectedId === chapter.id ? ' is-active' : ''
                  }`}
                  style={{ paddingLeft: `${10 + depth * 14}px` }}
                  onClick={() => selectChapter(chapter.id)}
                >
                  <span className={`tdw-chapter-type tdw-chapter-type--${chapter.node_type}`}>
                    {typeLabel(chapter.node_type)}
                  </span>
                  <span className="tdw-chapter-item__text" title={chapter.title}>
                    {chapter.title}
                  </span>
                </button>
              ))}
              {!flatChapters.length ? (
                <EmptyState icon="book" title={t('没有识别到章节')} />
              ) : null}
            </div>
          </aside>

          <main className="tdw-panel tdw-chapter-main">
            {selectedChapter ? (
              <>
                <div className="tdw-chapter-head">
                  <div>
                    <p className="tdw-eyebrow">
                      {typeLabel(selectedChapter.node_type)} ·{' '}
                      {stageLabel(data.textbook.stage)}
                    </p>
                    <h2>{selectedChapter.title}</h2>
                    <p className="tdw-chapter-meta">
                      {pageRange} ·{' '}
                      {pageNumbers.length
                        ? t('{count} 页教材截图', { count: pageNumbers.length })
                        : t('{count} 条教材原文', { count: selectedFragments.length })}
                    </p>
                  </div>
                </div>

                {pageNumbers.length ? (
                  <div className="tdw-page-images">
                    {pageNumbers.map((pageNo) => (
                      <figure className="tdw-page-image" key={pageNo}>
                        <figcaption>{t('第 {page} 页', { page: pageNo })}</figcaption>
                        <a
                          href={pageImageUrl(props.textbookId, pageNo)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <img
                            src={pageImageUrl(props.textbookId, pageNo)}
                            alt={`${selectedChapter.title}${t('第 {page} 页', {
                              page: pageNo,
                            })}`}
                            loading="lazy"
                          />
                        </a>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <div className="tdw-fragment-scroll">
                    {selectedFragments.map((fragment) => (
                      <article className="tdw-fragment" key={fragment.id}>
                        <div className="tdw-fragment__meta">
                          <span>{fragmentLabel(fragment)}</span>
                          <Badge tone="neutral">{fragment.block_type}</Badge>
                        </div>
                        <p>{fragment.text}</p>
                      </article>
                    ))}
                    {!selectedFragments.length ? (
                      <EmptyState
                        icon="file"
                        title={t('这个章节下没有识别到原文片段')}
                      />
                    ) : null}
                  </div>
                )}

                <div className="tdw-chapter-footer">
                  <span className="tdw-chapter-footer__label">
                    {t('当前章节：{title}', { title: selectedChapter.title })}
                  </span>
                  <Button
                    variant="primary"
                    size="lg"
                    icon="spark"
                    loading={creating || planWorking}
                    disabled={
                      (!pageNumbers.length && !selectedFragments.length) ||
                      creating ||
                      planWorking
                    }
                    onClick={() => void generatePlans()}
                  >
                    {t('生成 3 套教学设计')}
                  </Button>
                </div>

                {planVisible ? (
                  <section className="tdw-plan-inline" ref={planSectionRef}>
                    <div className="tdw-plan-inline__head">
                      <div>
                        <p className="tdw-eyebrow">LESSON DESIGN</p>
                        <h2>
                          {chapterTitle
                            ? t('{title} · 三套教学设计', {
                                title: chapterTitle,
                              })
                            : t('三套教学设计')}
                        </h2>
                      </div>
                    </div>

                    {planError ? (
                      <Alert
                        tone="danger"
                        title={planError}
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            loading={planErrorBusy}
                            onClick={() => void retryPlanError()}
                          >
                            {t('重试')}
                          </Button>
                        }
                      />
                    ) : null}

                    {!planSet && aiStatus ? (
                      <Alert
                        tone={aiStatus.configured ? 'success' : 'warning'}
                        title={
                          aiStatus.configured
                            ? t('在线模型已配置：{model}', {
                                model: aiStatus.model,
                              })
                            : t('当前未配置在线模型，将使用本地教学策略模板生成')
                        }
                      >
                        {aiStatus.configured
                          ? t('生成时会调用在线模型，并把教材片段作为唯一事实来源。')
                          : t(
                              '本地模板会明确标注来源和生成方式，不冒充在线 AI。配置 LLM_API_KEY 后重启即可切换。',
                            )}
                      </Alert>
                    ) : null}

                    {creating && !planSet ? (
                      <div className="tdw-panel tdw-loading-panel">
                        <Spinner label={t('正在生成三套教学设计…')} />
                      </div>
                    ) : planWorking ? (
                      <div className="tdw-panel tdw-loading-panel">
                        <Spinner label={t('正在生成三套教学设计…')} />
                      </div>
                    ) : null}

                    {planSetFailed ? (
                      <Alert
                        tone="danger"
                        title={planSet?.error_message || t('教学设计生成失败')}
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            loading={retrying}
                            onClick={() => void retryPlans()}
                          >
                            {t('重试生成')}
                          </Button>
                        }
                      >
                        {planSet?.error_code ? (
                          <span className="tdw-code">{planSet.error_code}</span>
                        ) : null}
                      </Alert>
                    ) : null}

                    {planSetReady && planSet ? (
                      <>
                        <Alert
                          tone={planSet.provider === 'local' ? 'warning' : 'success'}
                          title={
                            planSet.provider === 'local'
                              ? aiStatus?.configured
                                ? t('本次在线模型调用失败，已回退本地模板')
                                : t('本地教学策略模板生成（未配置在线模型）')
                              : providerLabel
                          }
                        >
                          {planSet.provider === 'local'
                            ? aiStatus?.configured
                              ? t(
                                  '在线模型已经配置，但本次请求超时或返回异常；系统已自动用本地模板完成。点击“重新生成”可重试。',
                                )
                              : t(
                                  '当前没有配置在线 LLM_API_KEY，内容由本地教学策略模板生成；配置后会自动切换为在线模型。',
                                )
                            : t('三套方案均由在线模型生成。')}
                        </Alert>

                        <div className="tdw-plan-toolbar">
                          <div className="tdw-plan-toolbar__note">
                            {t('方法：探究式、任务驱动与合作学习、情境教学与问题链')}
                          </div>
                          <div className="tdw-plan-toolbar__actions">
                            <Button
                              size="sm"
                              disabled={!selectedPlan || editingPlanId !== null}
                              loading={exportingSelected}
                              icon="download"
                              onClick={() => void downloadSelected()}
                            >
                              {t('导出已选定')}
                            </Button>
                            <Button
                              size="sm"
                              disabled={editingPlanId !== null}
                              loading={exportingSet}
                              icon="download"
                              onClick={() => void downloadSet()}
                            >
                              {t('导出三套')}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={editingPlanId !== null}
                              loading={creating}
                              onClick={() => void generatePlans()}
                            >
                              {t('重新生成')}
                            </Button>
                          </div>
                        </div>

                        <div className="tdw-plan-grid">
                          {planSet.plans.map((plan, index) => (
                            <article
                              key={plan.id}
                              className={`tdw-panel tdw-plan-card${
                                planSet.selected_plan_id === plan.id
                                  ? ' is-selected'
                                  : ''
                              }`}
                            >
                              <div className="tdw-plan-card__top">
                                <span className="tdw-plan-card__index">
                                  0{index + 1}
                                </span>
                                <Badge tone="info">{plan.method_name}</Badge>
                              </div>
                              {planSet.selected_plan_id === plan.id ? (
                                <span className="tdw-plan-card__selected">
                                  <Icon name="check" size={13} />
                                  {t('已选定')}
                                </span>
                              ) : null}
                              <h2>{plan.title}</h2>
                              <p className="tdw-plan-card__summary">
                                {plan.summary}
                              </p>
                              <div className="tdw-plan-card__meta">
                                <span>
                                  {t('{count} 个教学环节', {
                                    count: plan.content?.process?.length ?? 0,
                                  })}
                                </span>
                              </div>
                              <div className="tdw-plan-card__objective">
                                <strong>{t('学习目标')}</strong>
                                <p>{plan.content?.objectives?.knowledge?.[0]}</p>
                                <p>{plan.content?.objectives?.skills?.[0]}</p>
                              </div>
                              <div className="tdw-plan-card__actions">
                                <Button
                                  disabled={editingPlanId !== null}
                                  onClick={() => toggleDesign(plan)}
                                >
                                  {expandedPlanId === plan.id
                                    ? t('收起设计')
                                    : t('查看完整设计')}
                                </Button>
                                <Button
                                  disabled={editingPlanId !== null}
                                  variant={
                                    planSet.selected_plan_id === plan.id
                                      ? 'success'
                                      : 'primary'
                                  }
                                  loading={selectingId === plan.id}
                                  onClick={() => void choosePlan(plan)}
                                >
                                  {planSet.selected_plan_id === plan.id
                                    ? t('已选定')
                                    : t('选定这套')}
                                </Button>
                              </div>
                            </article>
                          ))}
                        </div>

                        {editingPlan ? (
                          <div ref={planDetailRef} className="tdw-plan-detail-wrap">
                            <PlanEditor
                              key={editingPlan.id}
                              plan={editingPlan}
                              onCancel={() => setEditingPlanId(null)}
                              onSaved={handlePlanSaved}
                            />
                          </div>
                        ) : expandedPlan ? (
                          <div ref={planDetailRef} className="tdw-plan-detail-wrap">
                            <PlanDetail
                              plan={expandedPlan}
                              onEdit={() => startEditing(expandedPlan)}
                            />
                          </div>
                        ) : null}

                        {expandedPlan && !editingPlan ? (
                          <div className="tdw-plan-collection">
                            <Button
                              variant="primary"
                              icon="download"
                              loading={exportingPlanId === expandedPlan.id}
                              onClick={() => void downloadPlan(expandedPlan)}
                            >
                              {t('导出这份 Word')}
                            </Button>
                          </div>
                        ) : null}
                      </>
                    ) : null}

                    {!planSet && !creating && !planError ? (
                      <div className="tdw-panel tdw-loading-panel">
                        <Spinner label={t('教学设计尚未生成')} />
                      </div>
                    ) : null}
                  </section>
                ) : null}
              </>
            ) : (
              <EmptyState icon="book" title={t('请选择一个章节')} />
            )}
          </main>
        </div>
      ) : null}
    </div>
  )
}
