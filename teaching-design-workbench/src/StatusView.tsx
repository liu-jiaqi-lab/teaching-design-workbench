import { React } from './runtime'
import {
  deleteTextbook,
  fetchTextbook,
  getApiErrorMessage,
  pauseTextbookParse,
  resumeTextbookParse,
  retryTextbookParse,
} from './api'
import {
  RETRYABLE_PARSE_ERRORS,
  STAGE_LABELS,
  STATUS_META,
  TASK_STATUS_LABELS,
  formatDate,
  formatFileSize,
  shortHash,
} from './meta'
import { t } from './i18n'
import {
  Alert,
  Button,
  Icon,
  ProgressBar,
  SectionHeading,
  Spinner,
  StatusPill,
} from './ui'
import type { Notify, TextbookDetail } from './types'

interface StatusViewProps {
  textbookId: number
  onBack: () => void
  onOpenChapters: (id: number) => void
  notify: Notify
}

export function StatusView(props: StatusViewProps) {
  const [textbook, setTextbook] = React.useState<TextbookDetail | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [retrying, setRetrying] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  async function load(silent = false) {
    if (!silent) setLoading(true)
    try {
      const next = await fetchTextbook(props.textbookId)
      setTextbook(next)
      setError('')
    } catch (caught) {
      setError(getApiErrorMessage(caught))
    } finally {
      if (!silent) setLoading(false)
    }
  }

  React.useEffect(() => {
    void load()
  }, [props.textbookId])

  const working =
    !!textbook &&
    ['pending', 'parsing'].includes(textbook.status) &&
    !textbook.parse_paused

  React.useEffect(() => {
    if (!working) return
    const timer = window.setInterval(() => void load(true), 2000)
    return () => window.clearInterval(timer)
  }, [working, props.textbookId])

  const meta = textbook
    ? STATUS_META[textbook.status] ?? STATUS_META.pending
    : STATUS_META.pending
  const task = textbook?.latest_task ?? null
  const result = task?.result ?? null
  const canRetry =
    textbook?.status === 'failed' &&
    RETRYABLE_PARSE_ERRORS.includes(textbook.parse_error_code ?? '')
  const taskStatusLabel = task
    ? TASK_STATUS_LABELS[task.status] ?? task.status
    : '尚未创建'
  const progressTone =
    task?.status === 'failed'
      ? 'danger'
      : task?.status === 'succeeded'
        ? 'success'
        : 'info'

  async function togglePause() {
    if (!textbook) return
    setBusy(true)
    try {
      const next = textbook.parse_paused
        ? await resumeTextbookParse(textbook.id)
        : await pauseTextbookParse(textbook.id)
      setTextbook(next)
      props.notify(next.parse_paused ? '已暂停解析' : '已继续解析', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function retryParse() {
    if (!textbook) return
    setRetrying(true)
    try {
      const next = await retryTextbookParse(textbook.id)
      setTextbook(next)
      props.notify('已重新排队解析', 'success')
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setRetrying(false)
    }
  }

  async function remove() {
    if (!textbook) return
    const confirmed = window.confirm(
      '删除后原文件、章节、教学设计和已生成记录都会移除，确定继续吗？',
    )
    if (!confirmed) return
    setBusy(true)
    try {
      await deleteTextbook(textbook.id)
      props.notify('教材已删除', 'success')
      props.onBack()
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
      setBusy(false)
    }
  }

  return (
    <div className="tdw-page tdw-page--status">
      <SectionHeading
        eyebrow="PARSE STATUS"
        title={textbook?.title ?? t('教材状态')}
        description={t('查看解析进度。解析完成后可以直接进入教材章节。')}
        actions={
          <>
            <Button icon="back" onClick={props.onBack}>
              {t('返回教材库')}
            </Button>
            {textbook ? (
              <StatusPill
                status={textbook.status}
                paused={textbook.parse_paused}
              />
            ) : null}
            <Button
              icon="refresh"
              loading={loading}
              onClick={() => void load()}
            >
              {t('刷新状态')}
            </Button>
          </>
        }
      />

      {error ? (
        <Alert
          tone="danger"
          title={t('状态读取失败')}
          action={
            <Button size="sm" icon="refresh" onClick={() => void load()}>
              {t('重试')}
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading && !textbook ? (
        <div className="tdw-panel tdw-loading-panel">
          <Spinner label={t('正在读取教材…')} />
        </div>
      ) : null}

      {textbook ? (
        <>
          {textbook.parse_paused &&
          ['pending', 'parsing'].includes(textbook.status) ? (
            <Alert tone="warning" title={t('解析已暂停')}>
              {t(
                '暂停时不会写入半成品；点击“继续解析”会重新开始当前解析任务。',
              )}
            </Alert>
          ) : working ? (
            <Alert
              tone="info"
              title={
                textbook.status === 'pending'
                  ? t('解析任务已排队')
                  : t('正在解析')
              }
            >
              {textbook.status === 'pending'
                ? t('系统会自动读取目录和正文，页面每 2 秒刷新一次。')
                : t('正在读取目录、页码和正文片段，完成后可直接进入章节。')}
            </Alert>
          ) : null}

          {textbook.status === 'failed' ? (
            <Alert tone="danger" title={textbook.parse_error_message || t('解析失败')}>
              {textbook.parse_error_code ? (
                <span className="tdw-code">{textbook.parse_error_code}</span>
              ) : null}
            </Alert>
          ) : null}

          <div className="tdw-status-layout">
            <section className="tdw-panel tdw-status-main">
              <div className="tdw-panel-heading">
                <div>
                  <h2>{t('教材档案')}</h2>
                  <p>{t('原始文件和教材元数据已经保存到本地工作区。')}</p>
                </div>
                <span className="tdw-phase-chip">ID {textbook.id}</span>
              </div>

              <dl className="tdw-def-list">
                <div className="tdw-def-list__wide">
                  <dt>{t('教材名称')}</dt>
                  <dd>{textbook.title}</dd>
                </div>
                <div>
                  <dt>{t('学科')}</dt>
                  <dd>{textbook.subject}</dd>
                </div>
                <div>
                  <dt>{t('学段')}</dt>
                  <dd>{STAGE_LABELS[textbook.stage] ?? textbook.stage}</dd>
                </div>
                <div>
                  <dt>{t('版本')}</dt>
                  <dd>{textbook.edition}</dd>
                </div>
                <div>
                  <dt>{t('册次')}</dt>
                  <dd>{textbook.volume}</dd>
                </div>
                <div className="tdw-def-list__wide">
                  <dt>{t('原始文件')}</dt>
                  <dd className="tdw-break">{textbook.original_filename}</dd>
                </div>
                <div>
                  <dt>{t('文件格式')}</dt>
                  <dd>
                    {textbook.file_ext.toUpperCase()} ·{' '}
                    {formatFileSize(textbook.file_size_bytes)}
                  </dd>
                </div>
                <div>
                  <dt>{t('上传时间')}</dt>
                  <dd>{formatDate(textbook.created_at)}</dd>
                </div>
                <div>
                  <dt>{t('文件 SHA-256')}</dt>
                  <dd>
                    <code className="tdw-code">{shortHash(textbook.file_sha256)}</code>
                  </dd>
                </div>
                <div>
                  <dt>{t('解析引擎')}</dt>
                  <dd>{textbook.parse_engine || '—'}</dd>
                </div>
                <div className="tdw-def-list__wide">
                  <dt>{t('授权说明')}</dt>
                  <dd>
                    {textbook.rights_note ||
                      t('未填写，已勾选授权确认')}
                  </dd>
                </div>
              </dl>

              <div className="tdw-file-note">
                <span>ORIGINAL</span>
                <p>
                  {t(
                    '原文件按教材独立存放；解析产物以原文片段保存，并记录页码、块序号和坐标定位，不会覆盖原文件。',
                  )}
                </p>
              </div>
            </section>

            <aside className="tdw-status-side">
              <section className={`tdw-panel tdw-status-card tdw-tone-${meta.tone}`}>
                <p className="tdw-eyebrow">CURRENT STATUS</p>
                <div className="tdw-status-card__row">
                  <strong>{meta.label}</strong>
                  <StatusPill
                    status={textbook.status}
                    paused={textbook.parse_paused}
                  />
                </div>
                <p className="tdw-status-card__hint">{meta.hint}</p>

                {task ? (
                  <div className="tdw-task-box">
                    <div className="tdw-task-box__head">
                      <span>{t('解析任务 #{id}', { id: task.id })}</span>
                      <span>{taskStatusLabel}</span>
                    </div>
                    <ProgressBar value={task.progress} tone={progressTone} />
                    <div className="tdw-task-box__meta">
                      {t('创建于 {time}', { time: formatDate(task.created_at) })}
                    </div>
                  </div>
                ) : null}

                {result ? (
                  <div className="tdw-parse-result">
                    <div>
                      <strong>{result.page_count ?? '—'}</strong>
                      <span>{result.page_count === null ? t('无固定页码') : t('页')}</span>
                    </div>
                    <div>
                      <strong>{result.chapter_count}</strong>
                      <span>{t('章节')}</span>
                    </div>
                    <div>
                      <strong>{result.fragment_count}</strong>
                      <span>{t('片段')}</span>
                    </div>
                  </div>
                ) : null}

                {result?.warnings?.length ? (
                  <div className="tdw-warning-list">
                    {result.warnings.map((warning) => (
                      <p key={warning}>
                        <Icon name="info" size={14} />
                        {warning}
                      </p>
                    ))}
                  </div>
                ) : null}

                <div className="tdw-status-card__actions">
                  {['pending', 'parsing'].includes(textbook.status) ? (
                    <Button
                      variant={textbook.parse_paused ? 'primary' : 'warning'}
                      loading={busy}
                      icon={textbook.parse_paused ? 'play' : 'pause'}
                      onClick={() => void togglePause()}
                    >
                      {textbook.parse_paused ? t('继续解析') : t('暂停解析')}
                    </Button>
                  ) : null}
                  {canRetry ? (
                    <Button
                      variant="primary"
                      loading={retrying}
                      icon="refresh"
                      onClick={() => void retryParse()}
                    >
                      {t('重新解析')}
                    </Button>
                  ) : null}
                  {['pending_review', 'completed'].includes(textbook.status) ? (
                    <Button
                      variant="primary"
                      icon="book"
                      onClick={() => props.onOpenChapters(textbook.id)}
                    >
                      {t('查看章节')}
                    </Button>
                  ) : null}
                  <Button
                    variant="danger"
                    icon="trash"
                    loading={busy}
                    onClick={() => void remove()}
                  >
                    {t('删除教材')}
                  </Button>
                </div>
              </section>

              <section className="tdw-panel tdw-next-card">
                <h3>{t('接下来')}</h3>
                <ol className="tdw-next-list">
                  <li className="is-done">
                    <span className="tdw-next-dot" />
                    <div>
                      <strong>{t('上传并保存原文件')}</strong>
                      <p>{t('已完成')}</p>
                    </div>
                  </li>
                  <li className={working ? 'is-active' : ''}>
                    <span className="tdw-next-dot" />
                    <div>
                      <strong>{t('解析教材目录与正文')}</strong>
                      <p>{t('PDF 支持书签和 OCR，Word 支持 Heading')}</p>
                    </div>
                  </li>
                  <li>
                    <span className="tdw-next-dot" />
                    <div>
                      <strong>{t('查看章节并生成教学设计')}</strong>
                      <p>{t('解析完成后直接进入章节')}</p>
                    </div>
                  </li>
                </ol>
                <Button icon="back" onClick={props.onBack}>
                  {t('返回教材库')}
                </Button>
              </section>
            </aside>
          </div>
        </>
      ) : null}

      {!loading && !error && !textbook ? (
        <div className="tdw-panel">
          <Alert tone="warning" title={t('教材不存在或已被移除')} />
        </div>
      ) : null}
    </div>
  )
}
