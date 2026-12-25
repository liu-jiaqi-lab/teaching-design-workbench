import { React } from './runtime'

import {
  deleteTextbook,
  fetchTextbooks,
  getApiErrorMessage,
  isBackendUnavailable,
  pauseTextbookParse,
  resumeTextbookParse,
} from './api'
import { formatDate, formatFileSize, stageLabel } from './meta'
import { t } from './i18n'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  SectionHeading,
  Spinner,
  StatusPill,
} from './ui'
import type { Notify, Textbook } from './types'

interface LibraryViewProps {
  onOpenStatus: (id: number) => void
  onOpenChapters: (id: number) => void
  onUpload: () => void
  notify: Notify
  reloadKey?: number
}

export function LibraryView(props: LibraryViewProps) {
  const [textbooks, setTextbooks] = React.useState<Textbook[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState<{
    id: number
    kind: 'pause' | 'delete'
  } | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setTextbooks(await fetchTextbooks())
    } catch (caught) {
      setError(getApiErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    void load()
  }, [props.reloadKey])

  const summary = React.useMemo(() => {
    const pending = textbooks.filter((item) =>
      ['pending', 'parsing'].includes(item.status),
    ).length
    const ready = textbooks.filter((item) =>
      ['pending_review', 'completed'].includes(item.status),
    ).length
    const failed = textbooks.filter((item) => item.status === 'failed').length
    return [
      { label: t('全部教材'), value: textbooks.length, tone: 'neutral' },
      { label: t('待解析'), value: pending, tone: 'warning' },
      { label: t('章节就绪'), value: ready, tone: 'info' },
      { label: t('解析失败'), value: failed, tone: 'danger' },
    ]
  }, [textbooks])

  async function togglePause(row: Textbook) {
    setBusy({ id: row.id, kind: 'pause' })
    try {
      if (row.parse_paused) {
        await resumeTextbookParse(row.id)
        props.notify('已继续解析', 'success')
      } else {
        await pauseTextbookParse(row.id)
        props.notify('已暂停解析', 'info')
      }
      await load()
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function remove(row: Textbook) {
    const confirmed = window.confirm(
      `确定删除《${row.title}》吗？原文件、章节、教学设计和课件记录都会一并删除。`,
    )
    if (!confirmed) return
    setBusy({ id: row.id, kind: 'delete' })
    try {
      await deleteTextbook(row.id)
      props.notify('教材已删除', 'success')
      await load()
    } catch (caught) {
      props.notify(getApiErrorMessage(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="tdw-page tdw-page--library">
      <SectionHeading
        eyebrow="TEXTBOOK LIBRARY"
        title={t('我的教材')}
        description={t(
          '上传本人拥有或已获授权的教材，系统会保存原始文件并创建解析任务。',
        )}
        actions={
          <>
            <Button icon="refresh" loading={loading} onClick={() => void load()}>
              {t('刷新列表')}
            </Button>
            <Button variant="primary" icon="upload" onClick={props.onUpload}>
              {t('上传教材')}
            </Button>
          </>
        }
      />

      <div className="tdw-stat-grid">
        {summary.map((item) => (
          <div key={item.label} className={`tdw-stat tdw-stat--${item.tone}`}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      {error ? (
        <Alert
          tone="danger"
          title={
            isBackendUnavailable(error) ? t('本地后端未运行') : t('列表加载失败')
          }
          action={
            <Button size="sm" icon="refresh" onClick={() => void load()}>
              {t('重试')}
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      <section className="tdw-panel tdw-table-panel">
        <div className="tdw-panel-heading">
          <div>
            <h2>{t('教材清单')}</h2>
            <p>{t('共 {count} 本，按上传时间倒序排列。', { count: textbooks.length })}</p>
          </div>
        </div>

        {loading && !textbooks.length && !error ? (
          <Spinner label={t('正在读取教材列表…')} />
        ) : textbooks.length ? (
          <div className="tdw-table-wrap">
            <div className="tdw-table tdw-table--library" role="table">
              <div className="tdw-table__head" role="row">
                <span role="columnheader">{t('教材')}</span>
                <span role="columnheader">{t('学科 / 学段')}</span>
                <span role="columnheader">{t('版本 / 册次')}</span>
                <span role="columnheader">{t('状态')}</span>
                <span role="columnheader">{t('上传时间')}</span>
                <span role="columnheader">{t('操作')}</span>
              </div>
              {textbooks.map((row) => (
                <div className="tdw-table__row" role="row" key={row.id}>
                  <div className="tdw-book-cell" role="cell">
                    <span className="tdw-book-cover">
                      {(row.subject || '书').slice(0, 1)}
                    </span>
                    <span className="tdw-book-cell__text">
                      <strong title={row.title}>{row.title}</strong>
                      <small title={row.original_filename}>
                        {row.original_filename} · {formatFileSize(row.file_size_bytes)}
                      </small>
                    </span>
                  </div>
                  <div className="tdw-stacked-cell" role="cell">
                    <span>{row.subject}</span>
                    <small>{stageLabel(row.stage)}</small>
                  </div>
                  <div className="tdw-stacked-cell" role="cell">
                    <span>{row.edition}</span>
                    <small>{row.volume}</small>
                  </div>
                  <div className="tdw-table__status" role="cell">
                    <StatusPill status={row.status} paused={row.parse_paused} />
                    {row.page_count ? (
                      <small>{t('{count} 页', { count: row.page_count })}</small>
                    ) : null}
                  </div>
                  <span className="tdw-muted" role="cell">{formatDate(row.created_at)}</span>
                  <div className="tdw-row-actions" role="cell">
                    {['pending_review', 'completed'].includes(row.status) ? (
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => props.onOpenChapters(row.id)}
                      >
                        {t('查看章节')}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => props.onOpenStatus(row.id)}
                    >
                      {t('查看状态')}
                    </Button>
                    {['pending', 'parsing'].includes(row.status) ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={row.parse_paused ? 'play' : 'pause'}
                        loading={busy?.id === row.id && busy.kind === 'pause'}
                        onClick={() => void togglePause(row)}
                      >
                        {row.parse_paused ? t('继续') : t('暂停')}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="trash"
                      loading={busy?.id === row.id && busy.kind === 'delete'}
                      onClick={() => void remove(row)}
                    >
                      {t('删除')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : error ? null : (
          <EmptyState
            icon="library"
            title={t('暂无教材')}
            description={t(
              '上传 PDF 或 Word，解析完成后即可按章节生成教学设计。',
            )}
            action={
              <Button variant="primary" icon="upload" onClick={props.onUpload}>
                {t('上传第一本教材')}
              </Button>
            }
          />
        )}
      </section>

      <div className="tdw-library-foot">
        <Badge tone="neutral">
          <Icon name="info" size={13} />
          {t('解析完成后不需要人工校对，直接按章节浏览。')}
        </Badge>
      </div>
    </div>
  )
}
