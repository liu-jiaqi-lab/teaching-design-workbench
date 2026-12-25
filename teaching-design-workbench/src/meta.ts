import type { Stage, TextbookStatus } from './types'

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface StatusMeta {
  label: string
  tone: Tone
  hint: string
}

export const STATUS_META: Record<TextbookStatus, StatusMeta> = {
  pending: {
    label: '待解析',
    tone: 'info',
    hint: '文件已保存，解析任务已排队，通常几秒内开始。',
  },
  parsing: {
    label: '解析中',
    tone: 'warning',
    hint: '正在读取书签目录、页码和正文片段，请稍候。',
  },
  pending_review: {
    label: '章节就绪',
    tone: 'info',
    hint: '解析完成，可以直接查看章节。',
  },
  completed: {
    label: '已完成',
    tone: 'success',
    hint: '解析完成，可以查看章节并生成教学设计。',
  },
  failed: {
    label: '失败',
    tone: 'danger',
    hint: '解析失败，请查看错误信息。',
  },
}

export const STAGE_LABELS: Record<Stage, string> = {
  primary: '小学',
  junior: '初中',
  senior: '高中',
}

export const STAGE_OPTIONS: Array<{ value: Stage; label: string }> = [
  { value: 'primary', label: '小学' },
  { value: 'junior', label: '初中' },
  { value: 'senior', label: '高中' },
]

export const TASK_STATUS_LABELS: Record<string, string> = {
  queued: '已排队',
  running: '执行中',
  succeeded: '已完成',
  failed: '失败',
  canceled: '已取消',
}

export const SUBJECT_OPTIONS = [
  '语文',
  '数学',
  '英语',
  '物理',
  '化学',
  '生物',
  '历史',
  '地理',
  '道德与法治',
  '科学',
  '信息科技',
  '体育与健康',
  '音乐',
  '美术',
  '其他',
]

export const EDITION_OPTIONS = [
  '人教版',
  '北师大版',
  '华东师大版',
  '苏教版',
  '浙教版',
  '沪教版',
  '湘教版',
  '教科版',
  '外研版',
  '译林版',
  '其他',
]

export const VOLUME_OPTIONS = ['上册', '下册', '全一册']

export const RETRYABLE_PARSE_ERRORS = [
  'TASK_INTERRUPTED',
  'PDF_PARSE_FAILED',
  'PARSE_INTERNAL_ERROR',
]

export function stageLabel(stage: string): string {
  return STAGE_LABELS[stage as Stage] ?? stage
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function shortHash(value: string | null | undefined): string {
  if (!value) return '—'
  return value.slice(0, 12)
}

export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'download'
}

export function typeLabel(type: string): string {
  return type === 'unit' ? '单元' : type === 'chapter' ? '章' : '节'
}
