import type {
  AIStatus,
  LessonPlan,
  LessonPlanSet,
  LessonPlanUpdatePayload,
  ReviewData,
  Textbook,
  TextbookDetail,
} from './types'

export const API_BASE = '/teaching-design/api'

export class ApiError extends Error {
  status: number
  code: string | null

  constructor(message: string, status = 0, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function detailMessage(detail: unknown): string | null {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg?: unknown }).msg ?? '')
        }
        return ''
      })
      .filter(Boolean)
    return messages.length ? messages.join('；') : '请求参数校验失败'
  }
  if (detail && typeof detail === 'object') {
    const value = detail as { message?: unknown }
    if (typeof value.message === 'string' && value.message.trim()) {
      return value.message
    }
  }
  return null
}

async function readError(response: Response): Promise<ApiError> {
  let detail: unknown = null
  try {
    const payload = (await response.json()) as { detail?: unknown }
    detail = payload?.detail
  } catch {
    // Non-JSON error body.
  }
  let code: string | null = null
  if (detail && typeof detail === 'object' && 'code' in detail) {
    code = String((detail as { code?: unknown }).code ?? '')
  }
  if (response.status === 413) {
    return new ApiError('文件超过大小限制', response.status, code)
  }
  if (response.status === 502) {
    return new ApiError(
      detailMessage(detail) || '教学设计后端尚未运行，请稍后重试。',
      response.status,
      code,
    )
  }
  return new ApiError(
    detailMessage(detail) || `请求失败（${response.status}）`,
    response.status,
    code,
  )
}

function networkError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(
    '无法连接教学设计后端，请确认本地 FastAPI 服务已启动。',
    0,
    'NETWORK_ERROR',
  )
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        accept: 'application/json',
        ...(options.headers || {}),
      },
    })
  } catch (error) {
    throw networkError(error)
  }
  if (!response.ok) throw await readError(response)
  if (response.status === 204) return undefined as T
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('后端返回了无法解析的内容', response.status)
  }
}

function jsonBody(method: string, payload?: unknown): RequestInit {
  const hasBody = payload !== undefined
  return {
    method,
    headers: hasBody ? { 'content-type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(payload) : undefined,
  }
}

export function apiHealth(): Promise<{ status: string; database: string }> {
  return requestJson('/health')
}

export function fetchAIStatus(): Promise<AIStatus> {
  return requestJson('/ai/status')
}

export function fetchTextbooks(): Promise<Textbook[]> {
  return requestJson('/textbooks')
}

export function fetchTextbook(id: number): Promise<TextbookDetail> {
  return requestJson(`/textbooks/${id}`)
}

export function uploadTextbook(payload: FormData): Promise<TextbookDetail> {
  return requestJson('/textbooks', { method: 'POST', body: payload })
}

export function pauseTextbookParse(id: number): Promise<TextbookDetail> {
  return requestJson(`/textbooks/${id}/pause`, jsonBody('POST'))
}

export function resumeTextbookParse(id: number): Promise<TextbookDetail> {
  return requestJson(`/textbooks/${id}/resume`, jsonBody('POST'))
}

export function retryTextbookParse(id: number): Promise<TextbookDetail> {
  return requestJson(`/textbooks/${id}/retry-parse`, jsonBody('POST'))
}

export async function deleteTextbook(id: number): Promise<void> {
  await requestJson<void>(`/textbooks/${id}`, { method: 'DELETE' })
}

export function fetchTextbookChapters(textbookId: number): Promise<ReviewData> {
  return requestJson(`/textbooks/${textbookId}/chapters`)
}

export function pageImageUrl(textbookId: number, pageNo: number): string {
  return `${API_BASE}/textbooks/${textbookId}/pages/${pageNo}/image`
}

export function createLessonPlanSet(chapterId: number): Promise<LessonPlanSet> {
  return requestJson(`/chapters/${chapterId}/lesson-plan-sets`, jsonBody('POST'))
}

export function fetchLessonPlanSet(setId: number): Promise<LessonPlanSet> {
  return requestJson(`/lesson-plan-sets/${setId}`)
}

export function retryLessonPlanSet(setId: number): Promise<LessonPlanSet> {
  return requestJson(`/lesson-plan-sets/${setId}/retry`, jsonBody('POST'))
}

export function selectLessonPlan(
  setId: number,
  planId: number,
): Promise<LessonPlanSet> {
  return requestJson(
    `/lesson-plan-sets/${setId}/select`,
    jsonBody('POST', { plan_id: planId }),
  )
}

async function requestBlob(path: string): Promise<Blob> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { accept: '*/*' },
    })
  } catch (error) {
    throw networkError(error)
  }
  if (!response.ok) throw await readError(response)
  return response.blob()
}

export function exportLessonPlan(planId: number): Promise<Blob> {
  return requestBlob(`/lesson-plans/${planId}/export`)
}

export function updateLessonPlan(
  planId: number,
  payload: LessonPlanUpdatePayload,
): Promise<LessonPlan> {
  return requestJson(`/lesson-plans/${planId}`, jsonBody('PUT', payload))
}

export function exportLessonPlanSet(setId: number): Promise<Blob> {
  return requestBlob(`/lesson-plan-sets/${setId}/export`)
}

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return '操作失败，请稍后重试'
}

export function isBackendUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'TEACHING_DESIGN_BACKEND_UNAVAILABLE' ||
      error.code === 'NETWORK_ERROR')
  )
}

export function planFromSet(
  set: LessonPlanSet | null,
  selectedOnly: boolean,
): LessonPlan | null {
  if (!set) return null
  if (selectedOnly) {
    if (!set.selected_plan_id) return null
    return set.plans.find((plan) => plan.id === set.selected_plan_id) ?? null
  }
  return set.plans[0] ?? null
}
