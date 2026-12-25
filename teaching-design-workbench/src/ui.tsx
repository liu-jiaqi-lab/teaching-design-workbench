import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { t } from './i18n'
import { React } from './runtime'
import { STATUS_META, type Tone } from './meta'
import type { TextbookStatus } from './types'

type IconName =
  | 'book'
  | 'upload'
  | 'library'
  | 'refresh'
  | 'back'
  | 'chevron'
  | 'pause'
  | 'play'
  | 'trash'
  | 'download'
  | 'file'
  | 'check'
  | 'alert'
  | 'spark'
  | 'link'
  | 'info'

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
}

export function Icon(props: IconProps) {
  const size = props.size ?? 18
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: props.strokeWidth ?? 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }

  switch (props.name) {
    case 'book':
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z" />
          <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />
          <path d="M8 7.5h8M8 11h5" />
        </svg>
      )
    case 'upload':
      return (
        <svg {...common}>
          <path d="M12 16V4" />
          <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
          <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" />
        </svg>
      )
    case 'library':
      return (
        <svg {...common}>
          <rect x="3.5" y="4" width="4" height="16" rx="1" />
          <rect x="10" y="4" width="4" height="16" rx="1" />
          <path d="m16.4 5.2 3.6-1 2.2 15.3-3.6 1z" />
        </svg>
      )
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 0 0-14-4.5L4 8" />
          <path d="M4 4v4h4" />
          <path d="M4 13a8 8 0 0 0 14 4.5l2-1.5" />
          <path d="M20 20v-4h-4" />
        </svg>
      )
    case 'back':
      return (
        <svg {...common}>
          <path d="M19 12H5" />
          <path d="m11 18-6-6 6-6" />
        </svg>
      )
    case 'chevron':
      return (
        <svg {...common}>
          <path d="m9 6 6 6-6 6" />
        </svg>
      )
    case 'pause':
      return (
        <svg {...common}>
          <path d="M8.5 5v14M15.5 5v14" />
        </svg>
      )
    case 'play':
      return (
        <svg {...common}>
          <path d="m8 5 11 7-11 7V5Z" />
        </svg>
      )
    case 'trash':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M9 7V4.5h6V7" />
          <path d="m6.5 7 .8 12.2A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7" />
          <path d="M10 11v5.5M14 11v5.5" />
        </svg>
      )
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 4v12" />
          <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
          <path d="M5 20h14" />
        </svg>
      )
    case 'file':
      return (
        <svg {...common}>
          <path d="M6 2.8h7l5 5V21H6V2.8Z" />
          <path d="M13 2.8V8h5" />
          <path d="M9 12.5h6M9 16h6" />
        </svg>
      )
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12.5 4.2 4.2L19 7" />
        </svg>
      )
    case 'alert':
      return (
        <svg {...common}>
          <path d="M12 4 2.8 20h18.4L12 4Z" />
          <path d="M12 9.5v5" />
          <circle cx="12" cy="17.2" r=".7" fill="currentColor" />
        </svg>
      )
    case 'spark':
      return (
        <svg {...common}>
          <path d="m12 3 1.7 4.7L18.5 9.4l-4.8 1.7L12 15.8l-1.7-4.7L5.5 9.4l4.8-1.7L12 3Z" />
          <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
        </svg>
      )
    case 'link':
      return (
        <svg {...common}>
          <path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
          <path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1" />
        </svg>
      )
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <circle cx="12" cy="8" r=".7" fill="currentColor" />
        </svg>
      )
  }
}

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'soft'
  | 'success'
  | 'danger'
  | 'warning'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: IconName
  children?: ReactNode
}

export function Button(props: ButtonProps) {
  const {
    variant = 'secondary',
    size = 'md',
    loading = false,
    icon,
    children,
    className,
    disabled,
    ...rest
  } = props
  const classes = [
    'tdw-btn',
    `tdw-btn--${variant}`,
    `tdw-btn--${size}`,
    loading ? 'is-loading' : '',
    className || '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button
      {...rest}
      type={rest.type ?? 'button'}
      className={classes}
      disabled={disabled || loading}
    >
      {loading ? <span className="tdw-spinner tdw-spinner--tiny" /> : null}
      {!loading && icon ? <Icon name={icon} size={16} /> : null}
      {children ? <span className="tdw-btn__label">{children}</span> : null}
    </button>
  )
}

interface BadgeProps {
  tone?: Tone
  children: ReactNode
  dot?: boolean
}

export function Badge(props: BadgeProps) {
  const tone = props.tone ?? 'neutral'
  return (
    <span className={`tdw-badge tdw-badge--${tone}`}>
      {props.dot ? <span className="tdw-badge__dot" /> : null}
      {props.children}
    </span>
  )
}

export function StatusPill(props: {
  status: TextbookStatus
  paused?: boolean
}) {
  const meta = STATUS_META[props.status] ?? STATUS_META.pending
  if (
    props.paused &&
    (props.status === 'pending' || props.status === 'parsing')
  ) {
    return (
      <Badge tone="warning" dot>
        已暂停
      </Badge>
    )
  }
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  )
}

interface AlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
}

export function Alert(props: AlertProps) {
  const tone = props.tone ?? 'info'
  return (
    <div
      className={`tdw-alert tdw-alert--${tone}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <span className="tdw-alert__icon">
        <Icon name={tone === 'danger' || tone === 'warning' ? 'alert' : 'info'} size={18} />
      </span>
      <div className="tdw-alert__body">
        {props.title ? <strong>{props.title}</strong> : null}
        {props.children ? <div className="tdw-alert__text">{props.children}</div> : null}
      </div>
      {props.action ? <div className="tdw-alert__action">{props.action}</div> : null}
    </div>
  )
}

export function Spinner(props: { label?: string }) {
  return (
    <div className="tdw-loading">
      <span className="tdw-spinner" />
      {props.label ? <span>{props.label}</span> : null}
    </div>
  )
}

export function ProgressBar(props: {
  value: number
  tone?: 'info' | 'success' | 'danger'
}) {
  const value = Math.max(0, Math.min(100, Number(props.value) || 0))
  return (
    <div
      className={`tdw-progress tdw-progress--${props.tone ?? 'info'}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span style={{ width: `${value}%` }} />
    </div>
  )
}

interface EmptyProps {
  icon?: IconName
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState(props: EmptyProps) {
  return (
    <div className="tdw-empty">
      <span className="tdw-empty__icon">
        <Icon name={props.icon ?? 'file'} size={28} />
      </span>
      <strong>{props.title}</strong>
      {props.description ? <p>{props.description}</p> : null}
      {props.action ? <div className="tdw-empty__action">{props.action}</div> : null}
    </div>
  )
}

export function Field(props: {
  label: string
  hint?: string
  required?: boolean
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`tdw-field${props.className ? ` ${props.className}` : ''}`}>
      <span className="tdw-field__label">
        {props.label}
        {props.required ? <em>*</em> : null}
      </span>
      {props.children}
      {props.error ? (
        <span className="tdw-field__error">{props.error}</span>
      ) : props.hint ? (
        <span className="tdw-field__hint">{props.hint}</span>
      ) : null}
    </label>
  )
}

export function SectionHeading(props: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="tdw-pagehead">
      <div className="tdw-pagehead__copy">
        {props.eyebrow ? <p className="tdw-eyebrow">{props.eyebrow}</p> : null}
        <h1>{props.title}</h1>
        {props.description ? <p className="tdw-pagehead__lead">{props.description}</p> : null}
      </div>
      {props.actions ? <div className="tdw-pagehead__actions">{props.actions}</div> : null}
    </div>
  )
}

export function PanelHeading(props: {
  title: string
  description?: string
  meta?: ReactNode
}) {
  return (
    <div className="tdw-panel-heading">
      <div>
        <h2>{props.title}</h2>
        {props.description ? <p>{props.description}</p> : null}
      </div>
      {props.meta ? <div className="tdw-panel-heading__meta">{props.meta}</div> : null}
    </div>
  )
}

export type { IconName }
export { t }
