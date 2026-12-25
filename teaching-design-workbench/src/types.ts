export type TextbookStatus =
  | 'pending'
  | 'parsing'
  | 'pending_review'
  | 'completed'
  | 'failed'

export type Stage = 'primary' | 'junior' | 'senior'

export interface TaskResult {
  page_count: number | null
  chapter_count: number
  fragment_count: number
  unassigned_fragment_count: number
  warnings: string[]
}

export interface ProductionTask {
  id: number
  task_type: string
  status: string
  progress: number
  error_code: string | null
  error_message: string | null
  started_at: string | null
  finished_at: string | null
  created_at: string
  result: TaskResult | null
}

export interface Textbook {
  id: number
  title: string
  subject: string
  stage: Stage
  edition: string
  volume: string
  original_filename: string
  file_ext: string
  file_size_bytes: number
  page_count: number | null
  status: TextbookStatus
  parse_paused: boolean
  parsed_at: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface TextbookDetail extends Textbook {
  file_sha256: string
  mime_type: string
  parse_engine: string | null
  parse_error_code: string | null
  parse_error_message: string | null
  rights_confirmed: boolean
  rights_note: string | null
  latest_task: ProductionTask | null
}

export interface ChapterRecord {
  id: number
  textbook_id: number
  parent_id: number | null
  node_type: 'unit' | 'chapter' | 'section'
  title: string
  original_title: string | null
  order_index: number
  page_start: number | null
  page_end: number | null
  page_label_start: string | null
  page_label_end: string | null
  source_kind: string
  confidence: number | null
  review_status: string
  is_manual: boolean
}

export interface ReviewFragment {
  id: number
  chapter_id: number | null
  page_no: number | null
  page_label: string | null
  block_index: number
  seq_in_chapter: number | null
  block_type: string
  text: string
  bbox_json: string | null
  source_locator_json: string
  extractor: string
}

export interface ReviewData {
  textbook: Textbook
  chapters: ChapterRecord[]
  fragments: ReviewFragment[]
}

export interface LessonPlanObjectives {
  knowledge: string[]
  skills: string[]
  attitude: string[]
}

export interface LessonProcessStage {
  stage: string
  minutes: number
  teacher: string
  student: string
  intent: string
}

export interface LessonCitation {
  fragment_id: number
  chapter?: string
  page_no?: number | null
  page_label?: string | null
  quote: string
}

export interface LessonPlanContent {
  method_key: string
  method_name: string
  title: string
  summary: string
  duration: string
  objectives: LessonPlanObjectives
  key_points: string[]
  difficulties: string[]
  materials: string[]
  process: LessonProcessStage[]
  blackboard: string[]
  homework: {
    basic: string[]
    extended: string[]
  }
  assessment: string[]
  citations: LessonCitation[]
  video_resources?: Array<{ title: string; url: string; source?: string }>
  source: string
  provider_note?: string
}

export interface LessonPlan {
  id: number
  method_key: string
  method_name: string
  title: string
  summary: string
  content: LessonPlanContent
}

export interface LessonPlanEditableContent {
  duration: string
  objectives: LessonPlanObjectives
  key_points: string[]
  difficulties: string[]
  materials: string[]
  process: LessonProcessStage[]
  blackboard: string[]
  homework: {
    basic: string[]
    extended: string[]
  }
  assessment: string[]
}

export interface LessonPlanUpdatePayload {
  title: string
  summary: string
  content: LessonPlanEditableContent
}

export interface LessonPlanSet {
  id: number
  textbook_id: number
  chapter_id: number
  status: 'queued' | 'running' | 'succeeded' | 'failed'
  provider: string | null
  model: string | null
  error_code: string | null
  error_message: string | null
  selected_plan_id: number | null
  created_at: string
  completed_at: string | null
  plans: LessonPlan[]
}

export interface AIStatus {
  configured: boolean
  provider: string
  model: string
  fallback: boolean
  base_url: string | null
  message: string
}

export type NotifyTone = 'success' | 'error' | 'info' | 'warning'

export type Notify = (message: string, tone?: NotifyTone) => void

export interface TextbookFormState {
  title: string
  subject: string
  stage: Stage
  edition: string
  volume: string
  rightsConfirmed: boolean
  rightsNote: string
}
