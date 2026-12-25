import { React } from './runtime'
import { getApiErrorMessage, uploadTextbook } from './api'
import {
  EDITION_OPTIONS,
  STAGE_OPTIONS,
  SUBJECT_OPTIONS,
  VOLUME_OPTIONS,
  formatFileSize,
} from './meta'
import { t } from './i18n'
import {
  Alert,
  Button,
  Field,
  Icon,
  SectionHeading,
} from './ui'
import type { Notify, Stage, TextbookFormState } from './types'

const MAX_FILE_SIZE = 100 * 1024 * 1024

interface UploadViewProps {
  onCancel: () => void
  onUploaded: (id: number) => void
  notify: Notify
}

interface FormErrors {
  title?: string
  subject?: string
  stage?: string
  edition?: string
  volume?: string
  file?: string
  rights?: string
}

function defaultForm(): TextbookFormState {
  return {
    title: '',
    subject: '',
    stage: 'junior',
    edition: '',
    volume: '',
    rightsConfirmed: false,
    rightsNote: '',
  }
}

function validFile(file: File): string {
  const lower = file.name.toLowerCase()
  if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
    return '只支持 PDF 和 Word .docx 文件'
  }
  if (file.size > MAX_FILE_SIZE) return '文件不能超过 100 MB'
  return ''
}

export function UploadView(props: UploadViewProps) {
  const [form, setForm] = React.useState<TextbookFormState>(defaultForm)
  const [file, setFile] = React.useState<File | null>(null)
  const [errors, setErrors] = React.useState<FormErrors>({})
  const [dragging, setDragging] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState('')
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  function update<K extends keyof TextbookFormState>(
    key: K,
    value: TextbookFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }))
    const clearable: Array<keyof FormErrors> = [
      'title',
      'subject',
      'stage',
      'edition',
      'volume',
      'file',
      'rights',
    ]
    setErrors((current) => {
      const next = { ...current }
      if (clearable.includes(key as keyof FormErrors)) {
        next[key as keyof FormErrors] = undefined
      }
      if (key === 'rightsConfirmed') next.rights = undefined
      return next
    })
  }

  function acceptFile(next: File | null) {
    if (!next) return
    const message = validFile(next)
    if (message) {
      props.notify(message, 'error')
      setFile(null)
      setErrors((current) => ({ ...current, file: message }))
      return
    }
    setFile(next)
    setErrors((current) => ({ ...current, file: undefined }))
    setForm((current) => {
      if (current.title.trim()) return current
      return {
        ...current,
        title: next.name.replace(/\.(pdf|docx)$/i, ''),
      }
    })
  }

  function chooseFile() {
    inputRef.current?.click()
  }

  async function submit() {
    const nextErrors: FormErrors = {}
    if (!form.title.trim()) nextErrors.title = '请填写教材名称'
    if (!form.subject.trim()) nextErrors.subject = '请选择或填写学科'
    if (!form.stage) nextErrors.stage = '请选择学段'
    if (!form.edition.trim()) nextErrors.edition = '请选择或填写版本'
    if (!form.volume) nextErrors.volume = '请选择册次'
    if (!file) nextErrors.file = '请选择教材文件'
    if (!form.rightsConfirmed) nextErrors.rights = '请先确认拥有该教材的使用授权'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    const payload = new FormData()
    payload.append('title', form.title.trim())
    payload.append('subject', form.subject.trim())
    payload.append('stage', form.stage)
    payload.append('edition', form.edition.trim())
    payload.append('volume', form.volume)
    payload.append('rights_confirmed', 'true')
    if (form.rightsNote.trim()) payload.append('rights_note', form.rightsNote.trim())
    payload.append('file', file as File, (file as File).name)

    setSubmitting(true)
    try {
      const created = await uploadTextbook(payload)
      props.notify('已上传，开始解析', 'success')
      props.onUploaded(created.id)
    } catch (caught) {
      const message = getApiErrorMessage(caught)
      setFormError(message)
      props.notify(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="tdw-page tdw-page--upload">
      <SectionHeading
        eyebrow="UPLOAD"
        title={t('上传教材')}
        description={t(
          '选择 PDF 或 Word，系统自动解析目录和正文；扫描版 PDF 会自动调用本地 OCR。',
        )}
        actions={
          <Button icon="back" onClick={props.onCancel}>
            {t('返回教材库')}
          </Button>
        }
      />

      {formError ? (
        <Alert tone="danger" title={t('上传失败')}>
          {formError}
        </Alert>
      ) : null}

      <div className="tdw-upload-layout">
        <section className="tdw-panel tdw-upload-main">
          <div
            className={`tdw-dropzone${dragging ? ' is-dragging' : ''}${
              file ? ' has-file' : ''
            }${errors.file ? ' has-error' : ''}`}
            role="button"
            tabIndex={0}
            onClick={chooseFile}
            onKeyDown={(event: any) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                chooseFile()
              }
            }}
            onDragEnter={(event: any) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragOver={(event: any) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={(event: any) => {
              if (event.currentTarget === event.target) setDragging(false)
            }}
            onDrop={(event: any) => {
              event.preventDefault()
              setDragging(false)
              acceptFile(event.dataTransfer?.files?.[0] ?? null)
            }}
          >
            <input
              ref={inputRef}
              className="tdw-file-input"
              type="file"
              accept=".pdf,.docx"
              onClick={(event: any) => event.stopPropagation()}
              onChange={(event: any) => {
                acceptFile(event.target.files?.[0] ?? null)
                event.target.value = ''
              }}
            />
            <span className="tdw-dropzone__mark">
              <Icon name={file ? 'file' : 'upload'} size={28} />
            </span>
            {file ? (
              <>
                <strong>{file.name}</strong>
                <small>
                  {formatFileSize(file.size)} · {file.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOCX'}
                </small>
                <span className="tdw-dropzone__action">
                  {t('重新选择')}
                </span>
              </>
            ) : (
              <>
                <strong>{t('拖入教材文件，或点击选择')}</strong>
                <small>{t('支持 PDF / DOCX，单个文件不超过 100 MB')}</small>
                <span className="tdw-dropzone__action">{t('选择文件')}</span>
              </>
            )}
          </div>
          {errors.file ? <p className="tdw-form-error">{errors.file}</p> : null}

          <div className="tdw-form-grid">
            <Field
              label={t('教材名称')}
              required
              error={errors.title}
              className="tdw-span-2"
            >
              <input
                className="tdw-input"
                value={form.title}
                maxLength={200}
                placeholder={t('选择文件后自动填写，也可以修改')}
                onChange={(event: any) => update('title', event.target.value)}
              />
            </Field>
            <Field label={t('学科')} required error={errors.subject}>
              <input
                className="tdw-input"
                list="tdw-subjects"
                value={form.subject}
                placeholder={t('选择或填写学科')}
                onChange={(event: any) => update('subject', event.target.value)}
              />
              <datalist id="tdw-subjects">
                {SUBJECT_OPTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </Field>
            <Field label={t('学段')} required error={errors.stage}>
              <select
                className="tdw-input"
                value={form.stage}
                onChange={(event: any) =>
                  update('stage', event.target.value as Stage)
                }
              >
                {STAGE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('版本')} required error={errors.edition}>
              <input
                className="tdw-input"
                list="tdw-editions"
                value={form.edition}
                placeholder={t('例如：人教版')}
                onChange={(event: any) => update('edition', event.target.value)}
              />
              <datalist id="tdw-editions">
                {EDITION_OPTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </Field>
            <Field label={t('册次')} required error={errors.volume}>
              <select
                className="tdw-input"
                value={form.volume}
                onChange={(event: any) => update('volume', event.target.value)}
              >
                <option value="">{t('请选择')}</option>
                {VOLUME_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={t('授权说明（选填）')}
              hint={t('例如：本人购买的正版教材，仅用于本人教学。')}
              className="tdw-span-2"
            >
              <input
                className="tdw-input"
                value={form.rightsNote}
                maxLength={500}
                placeholder={t('可留空')}
                onChange={(event: any) => update('rightsNote', event.target.value)}
              />
            </Field>
          </div>

          <label className="tdw-check">
            <input
              type="checkbox"
              checked={form.rightsConfirmed}
              onChange={(event: any) =>
                update('rightsConfirmed', event.target.checked)
              }
            />
            <span>
              {t('我确认本人拥有该教材的使用授权，仅用于本人教学。')}
            </span>
          </label>
          {errors.rights ? <p className="tdw-form-error">{errors.rights}</p> : null}

          <div className="tdw-form-actions">
            <Button onClick={props.onCancel} disabled={submitting}>
              {t('取消')}
            </Button>
            <Button
              variant="primary"
              size="lg"
              icon="upload"
              loading={submitting}
              onClick={() => void submit()}
            >
              {t('上传并解析')}
            </Button>
          </div>
        </section>

        <aside className="tdw-upload-aside">
          <div className="tdw-panel tdw-side-card">
            <span className="tdw-side-card__icon">
              <Icon name="spark" size={20} />
            </span>
            <h3>{t('解析会自动完成')}</h3>
            <ul className="tdw-check-list">
              <li>{t('PDF：优先读取书签目录，无书签时按章节标题识别。')}</li>
              <li>{t('扫描版 PDF：自动调用本地 OCR，不需要上传到第三方。')}</li>
              <li>{t('Word：读取 Heading 1 / 2 / 3，保留段落和表格定位。')}</li>
              <li>{t('解析完成后直接进入章节式浏览，不需要人工校对。')}</li>
            </ul>
          </div>
          <div className="tdw-panel tdw-side-card tdw-side-card--quiet">
            <h3>{t('版权提醒')}</h3>
            <p>
              {t('只处理本人拥有或已获授权的教材。平台不提供盗版教材下载、抓取或批量采集功能。')}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
