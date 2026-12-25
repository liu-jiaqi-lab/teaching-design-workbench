import { apiHealth } from './api'
import { React, setReact } from './runtime'
import { ChaptersView } from './ChaptersView'
import { DICTIONARIES, LOCALE_NS, setTranslator, t } from './i18n'
import { LibraryView } from './LibraryView'
import { StatusView } from './StatusView'
import { CSS } from './styles'
import { UploadView } from './UploadView'
import { Alert, Button, Icon } from './ui'
import type { Notify, NotifyTone } from './types'

type Page =
  | { kind: 'library' }
  | { kind: 'upload' }
  | { kind: 'status'; textbookId: number }
  | { kind: 'chapters'; textbookId: number }

interface ToastItem {
  id: number
  message: string
  tone: NotifyTone
}

const PANEL_ID = 'teaching-design-workbench'

function WorkbenchIcon(props: { size?: number }) {
  const size = props.size ?? 20
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3H18v14H6.5A2.5 2.5 0 0 0 4 19.5V5.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M4 19.5A2.5 2.5 0 0 1 6.5 17H18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M8 7.5h6.5M8 11h4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="m19 3 .78 2.22L22 6l-2.22.78L19 9l-.78-2.22L16 6l2.22-.78L19 3Z"
        fill="currentColor"
      />
    </svg>
  )
}

function ToastStack(props: {
  toasts: ToastItem[]
  onDismiss: (id: number) => void
}) {
  if (!props.toasts.length) return null
  return (
    <div className="tdw-toasts" aria-live="polite">
      {props.toasts.map((toast) => (
        <div
          key={toast.id}
          className={`tdw-toast tdw-toast--${toast.tone}`}
        >
          <span className="tdw-toast__icon">
            <Icon
              name={
                toast.tone === 'success'
                  ? 'check'
                  : toast.tone === 'error' || toast.tone === 'warning'
                    ? 'alert'
                    : 'info'
              }
              size={16}
            />
          </span>
          <span>{toast.message}</span>
          <button
            type="button"
            className="tdw-toast__close"
            aria-label={t('关闭')}
            onClick={() => props.onDismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}

function WorkbenchApp() {
  const [page, setPage] = React.useState<Page>({ kind: 'library' })
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const [backend, setBackend] = React.useState<'checking' | 'up' | 'down'>('checking')
  const [libraryReload, setLibraryReload] = React.useState(0)
  const previousBackend = React.useRef<'checking' | 'up' | 'down'>('checking')
  const toastSeq = React.useRef(0)
  const timers = React.useRef<number[]>([])

  React.useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer)
      timers.current = []
    }
  }, [])

  const notify: Notify = (message, tone = 'info') => {
    toastSeq.current += 1
    const id = toastSeq.current
    setToasts((current) => [...current, { id, message, tone }])
    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
      timers.current = timers.current.filter((item) => item !== timer)
    }, 4200)
    timers.current.push(timer)
  }

  async function checkBackend() {
    try {
      await apiHealth()
      setBackend('up')
    } catch {
      setBackend('down')
    }
  }

  React.useEffect(() => {
    void checkBackend()
    const timer = window.setInterval(() => void checkBackend(), 15000)
    return () => window.clearInterval(timer)
  }, [])

  React.useEffect(() => {
    if (previousBackend.current === 'down' && backend === 'up') {
      setLibraryReload((value) => value + 1)
    }
    previousBackend.current = backend
  }, [backend])

  function goLibrary() {
    setPage({ kind: 'library' })
  }

  function goUpload() {
    setPage({ kind: 'upload' })
  }

  const libraryActive = page.kind === 'library'

  return (
    <div className="tdw-root">
      <style>{CSS}</style>
      <header className="tdw-header">
        <button
          type="button"
          className="tdw-brand"
          onClick={goLibrary}
          aria-label={t('返回教材库')}
        >
          <span className="tdw-brand-mark">教</span>
          <span className="tdw-brand-copy">
            <strong>{t('教师教学设计平台')}</strong>
            <small>{t('教材工作台 · 第一阶段')}</small>
          </span>
        </button>

        <nav className="tdw-nav" aria-label={t('主导航')}>
          <button
            type="button"
            className={`tdw-nav__item${libraryActive ? ' is-active' : ''}`}
            aria-current={libraryActive ? 'page' : undefined}
            onClick={goLibrary}
          >
            <Icon name="library" size={16} />
            {t('教材库')}
          </button>
          <button
            type="button"
            className={`tdw-nav__item${page.kind === 'upload' ? ' is-active' : ''}`}
            aria-current={page.kind === 'upload' ? 'page' : undefined}
            onClick={goUpload}
          >
            <Icon name="upload" size={16} />
            {t('上传教材')}
          </button>
        </nav>

        <div className="tdw-header__spacer" />

        <span
          className={`tdw-connection tdw-connection--${backend}`}
          title={
            backend === 'up'
              ? t('本地后端已连接')
              : backend === 'down'
                ? t('本地后端未运行')
                : t('正在检查本地后端')
          }
        >
          <span className="tdw-connection__dot" />
          {backend === 'up'
            ? t('本地工作区')
            : backend === 'down'
              ? t('后端未连接')
              : t('连接中…')}
        </span>
      </header>

      <div className="tdw-main">
        {backend === 'down' ? (
          <div className="tdw-connection-banner">
            <Alert
              tone="danger"
              title={t('本地后端未运行')}
              action={
                <Button
                  size="sm"
                  variant="primary"
                  icon="refresh"
                  onClick={() => void checkBackend()}
                >
                  {t('重新连接')}
                </Button>
              }
            >
              {t(
                '插件会尝试自动启动 teacher-design-platform/backend；如果仍然失败，请在终端启动 FastAPI：python -m uvicorn app.main:app --host 127.0.0.1 --port 8000。',
              )}
            </Alert>
          </div>
        ) : null}

        {page.kind === 'library' ? (
          <LibraryView
            notify={notify}
            reloadKey={libraryReload}
            onUpload={goUpload}
            onOpenStatus={(textbookId) => setPage({ kind: 'status', textbookId })}
            onOpenChapters={(textbookId) =>
              setPage({ kind: 'chapters', textbookId })
            }
          />
        ) : null}

        {page.kind === 'upload' ? (
          <UploadView
            notify={notify}
            onCancel={goLibrary}
            onUploaded={(textbookId) =>
              setPage({ kind: 'status', textbookId })
            }
          />
        ) : null}

        {page.kind === 'status' ? (
          <StatusView
            textbookId={page.textbookId}
            notify={notify}
            onBack={goLibrary}
            onOpenChapters={(textbookId) =>
              setPage({ kind: 'chapters', textbookId })
            }
          />
        ) : null}

        {page.kind === 'chapters' ? (
          <ChaptersView
            textbookId={page.textbookId}
            notify={notify}
            onBack={goLibrary}
          />
        ) : null}
      </div>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((current) => current.filter((toast) => toast.id !== id))
        }
      />
    </div>
  )
}

function apply(ctx: any): void {
  const locale = ctx.locale
  if (locale?.register) {
    try {
      ctx.effect(
        () => locale.register(LOCALE_NS, DICTIONARIES),
        'teaching-design-workbench: dictionaries',
      )
    } catch (error) {
      console.error('[teaching-design-workbench] dictionary registration failed', error)
    }
  }
  if (locale?.bind) {
    ctx.effect(() => {
      setTranslator(locale.bind(LOCALE_NS))
      return () => setTranslator(null)
    }, 'teaching-design-workbench: translator')
  }

  function Panel() {
    return <WorkbenchApp />
  }

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 8,
        label: () => t('教学设计'),
      },
      WorkbenchIcon,
    ),
  )
  ctx.slots.inject('main', () =>
    ctx.slots.register({ name: 'main', key: PANEL_ID }, Panel),
  )
}

// The bundle is loaded by the host's browser module loader. Its id must match
// the package name so the bundle resolves as a plugin row.
;(window as any).__ModuleLoader__.load({
  id: '@local/dsh-teaching-design-workbench',
  factory(loaderRequire: (id: string) => any) {
    setReact(loaderRequire('react'))
    const exports: any = {}
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    exports.isPlugin = true
    exports.inject = ['slots', 'locale']
    exports.apply = apply
    return exports
  },
})
