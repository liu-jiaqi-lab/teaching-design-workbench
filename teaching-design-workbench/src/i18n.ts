export const LOCALE_NS = 'teaching-design-workbench'

export type Translate = (
  key: string,
  params?: Record<string, string | number>,
) => string

/**
 * UI copy uses the Chinese sentence as its locale key. The Chinese dictionary
 * is the identity mapping; English supplies translations where available.
 */
export const EN: Record<string, string> = {
  '教材库': 'Library',
  '上传教材': 'Upload textbook',
  '上传并解析': 'Upload and parse',
  '我的教材': 'My textbooks',
  '教学设计工作台': 'Teaching design workbench',
  '教师教学设计平台': 'Teacher lesson design platform',
  '教材工作台 · 第一阶段': 'Lesson workbench · Phase 1',
  '本地工作区': 'Local workspace',
  '教材解析 · 教学设计 · 导出': 'Textbook parsing · Lesson design · Export',
  '本地工作台': 'Local workbench',
  '刷新列表': 'Refresh',
  '刷新状态': 'Refresh status',
  '教学设计尚未生成': 'No lesson design generated yet',
  '返回教材库': 'Back to library',
  '返回教材': 'Back to textbooks',
  '查看章节': 'Open chapters',
  '查看状态': 'Status',
  '暂停': 'Pause',
  '继续': 'Resume',
  '删除': 'Delete',
  '取消': 'Cancel',
  '确定删除': 'Delete',
  '保存': 'Save',
  '关闭': 'Close',
  '重试生成': 'Retry',
  '重新生成': 'Regenerate',
  '重新解析': 'Parse again',
  '继续解析': 'Resume parsing',
  '暂停解析': 'Pause parsing',
  '生成 3 套教学设计': 'Generate 3 lesson designs',
  '已选定': 'Selected',
  '选定这套': 'Choose this design',
  '查看完整设计': 'View full design',
  '收起设计': 'Collapse design',
  '导出这份 Word': 'Export this Word',
  '导出已选定': 'Export selected',
  '导出三套': 'Export all three',
  '教材名称': 'Textbook title',
  '教材文件': 'Textbook file',
  '学科': 'Subject',
  '学段': 'Stage',
  '版本': 'Edition',
  '册次': 'Volume',
  '授权说明': 'Rights note',
  '授权说明（选填）': 'Rights note (optional)',
  '我确认本人拥有该教材的使用授权，仅用于本人教学。':
    'I confirm I have the right to use this textbook for my own teaching.',
  '选择文件': 'Choose file',
  '重新选择': 'Choose another',
  '粘贴或拖入教材文件': 'Drop a textbook file here or click to browse',
  '支持 PDF / DOCX，单个文件不超过 100 MB': 'PDF or DOCX, up to 100 MB',
  '教材清单': 'Textbook list',
  '全部教材': 'All textbooks',
  '待解析': 'Pending',
  '章节就绪': 'Chapters ready',
  '解析失败': 'Failed',
  '已经完成': 'Completed',
  '暂无教材': 'No textbooks yet',
  '上传第一本教材': 'Upload your first textbook',
  '教材状态': 'Textbook status',
  '解析进度': 'Parsing progress',
  '教材档案': 'Textbook file',
  '章节目录': 'Chapters',
  '章节内容': 'Chapter content',
  '当前章节': 'Current chapter',
  '返回列表': 'Back to list',
  '生成方式': 'Generation method',
  '三套教学设计': 'Three lesson designs',
  '教学目标': 'Learning objectives',
  '知识与技能': 'Knowledge and skills',
  '过程与素养': 'Process and literacy',
  '教学重点与难点': 'Key points and difficulties',
  '重点': 'Key points',
  '难点': 'Difficulties',
  '教学准备': 'Preparation',
  '教学过程': 'Teaching process',
  '板书设计': 'Blackboard design',
  '作业与评价': 'Homework and assessment',
  '基础作业': 'Basic homework',
  '拓展作业': 'Extended homework',
  '评价方式': 'Assessment',
  '视频资源': 'Video resources',
  '教材引用': 'Textbook citations',
  '教材原文片段': 'Textbook excerpts',
  '原文片段': 'Textbook excerpts',
  '本方案未引用视频资源，不生成虚假链接。':
    'This design cites no video resources; no placeholder links are generated.',
  '在线模型已配置': 'Online model configured',
  '当前未配置在线模型': 'No online model configured',
  '生成时会调用在线模型': 'Online model will be used',
  '本地教学策略模板生成': 'Local teaching-strategy template',
  '教学设计生成失败': 'Lesson design generation failed',
  '正在生成三套教学设计…': 'Generating three lesson designs…',
  '正在读取教材…': 'Loading textbook…',
  '正在读取章节…': 'Loading chapters…',
  '正在读取教材列表…': 'Loading textbooks…',
  '载入中…': 'Loading…',
  '刷新': 'Refresh',
  '上一步': 'Previous',
  '课堂细节': 'Classroom details',
  '教学设计': 'Lesson design',
  '本地后端未运行': 'Local backend is not running',
  '主导航': 'Main navigation',
  '教材': 'Textbook',
  '状态': 'Status',
  '操作': 'Actions',
  '上传时间': 'Uploaded',
  '学科 / 学段': 'Subject / stage',
  '版本 / 册次': 'Edition / volume',
  '学习目标': 'Learning objectives',
  '重试': 'Retry',
  '导出完成': 'Export complete',
  '列表加载失败': 'Could not load textbooks',
  '上传失败': 'Upload failed',
  '状态读取失败': 'Could not load status',
  '章节读取失败': 'Could not load chapters',
  '已暂停': 'Paused',
  '解析已暂停': 'Parsing paused',
  '教材不存在或已被移除': 'This textbook does not exist or was removed',
  '没有识别到章节': 'No chapters detected',
  '请选择一个章节': 'Select a chapter',
  '当前章节：{title}': 'Current chapter: {title}',
  '上传并保存原文件': 'Upload and keep the original file',
  '解析教材目录与正文': 'Parse the table of contents and text',
  '查看章节并生成教学设计': 'Open chapters and generate lesson designs',
  '解析完成后直接进入章节': 'Open chapters directly after parsing',
  '已完成': 'Completed',
  '解析任务已排队': 'Parsing queued',
  '正在解析': 'Parsing',
  '系统会自动读取目录和正文，页面每 2 秒刷新一次。':
    'The system reads the table of contents and text automatically; this page refreshes every 2 seconds.',
  '正在读取目录、页码和正文片段，完成后可直接进入章节。':
    'Reading the contents, page numbers, and excerpts. Chapters will be ready when parsing finishes.',
  '教材章节': 'Textbook chapters',
  '章节': 'Chapters',
  '片段': 'Fragments',
  '页': 'Pages',
  '解析任务 #{id}': 'Parsing task #{id}',
  '创建于 {time}': 'Created at {time}',
  '无固定页码': 'No fixed page numbers',
  '解析引擎': 'Parse engine',
  '原始文件': 'Original file',
  '文件格式': 'File format',
  '文件 SHA-256': 'File SHA-256',
  '未填写，已勾选授权确认': 'Not provided; rights confirmed',
  '拖入教材文件，或点击选择': 'Drop a textbook file here, or click to choose',
  '例如：人教版': 'For example: PEP edition',
  '例如：本人购买的正版教材，仅用于本人教学。':
    'For example: a genuine copy I purchased, for my own teaching.',
  '可留空': 'Optional',
  '请选择': 'Please choose',
  '选择或填写学科': 'Choose or enter a subject',
  '版权提醒': 'Copyright reminder',
  '解析会自动完成': 'Parsing runs automatically',
  '正在检查本地后端': 'Checking the local backend',
  '后端未连接': 'Backend offline',
  '连接中…': 'Connecting…',
  '本地后端已连接': 'Local backend connected',
  '重新连接': 'Reconnect',
  '这个章节下没有识别到原文片段': 'No textbook excerpts were recognized for this chapter',
  '查看解析进度。解析完成后可以直接进入教材章节。':
    'Track parsing progress. When parsing finishes you can open the textbook chapters directly.',
  '原始文件和教材元数据已经保存到本地工作区。':
    'The original file and textbook metadata are saved in the local workspace.',
  '只处理本人拥有或已获授权的教材。平台不提供盗版教材下载、抓取或批量采集功能。':
    'Only textbooks you own or are licensed to use. The platform does not download, scrape, or bulk-collect pirated textbooks.',
  '生成时会调用在线模型，并把教材片段作为唯一事实来源。':
    'The online model will be called and textbook excerpts are the only source of truth.',
  '本地模板会明确标注来源和生成方式，不冒充在线 AI。配置 LLM_API_KEY 后重启即可切换。':
    'The local template labels its source and generation method; it does not pretend to be online AI. Set LLM_API_KEY and restart to switch.',
  '在线模型已经配置，但本次请求超时或返回异常；系统已自动用本地模板完成。点击“重新生成”可重试。':
    'An online model is configured, but this request timed out or returned an error; the local template completed the result. Click “Regenerate” to retry.',
  '当前没有配置在线 LLM_API_KEY，内容由本地教学策略模板生成；配置后会自动切换为在线模型。':
    'No online LLM_API_KEY is configured; content was generated by the local teaching-strategy template. Configure a key to switch to the online model.',
  '本次在线模型调用失败，已回退本地模板':
    'The online model call failed; fell back to the local template',
  '编辑教学设计': 'Edit lesson design',
  '修改会保存到本地后端，刷新后保留，Word 导出也会使用修改后的内容。':
    'Edits are saved to the local backend, persist after refresh, and are used by Word export.',
  '基本信息': 'Basic information',
  '教学设计名称': 'Lesson design title',
  '建议课时': 'Suggested duration',
  '方案摘要': 'Summary',
  '例如：45分钟': 'For example: 45 minutes',
  '知识目标': 'Knowledge objectives',
  '技能目标': 'Skill objectives',
  '每行一条': 'One item per line',
  '请填写教学设计标题': 'Please enter a lesson design title',
  '请填写每个教学环节的名称': 'Please name every teaching stage',
  '请填写有效的环节时间': 'Please enter valid minutes for each stage',
  '环节 {index}': 'Stage {index}',
  '删除环节': 'Remove stage',
  '添加教学环节': 'Add stage',
  '环节名称': 'Stage name',
  '时间（分钟）': 'Minutes',
  '教师活动': 'Teacher activity',
  '学生活动': 'Student activity',
  '设计意图': 'Rationale',
  '环节': 'Stage',
  '时间': 'Time',
  '保存修改': 'Save changes',
  '教学设计已保存': 'Lesson design saved',
  '三套方案均由在线模型生成。':
    'All three designs were generated by the online model.',
}

const ZH: Record<string, string> = Object.fromEntries(
  Object.keys(EN).map((key) => [key, key]),
)

export const DICTIONARIES = { zh: ZH, en: EN }

let current: Translate | null = null

function interpolate(
  text: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

export function setTranslator(translator: Translate | null): void {
  current = translator
}

export function t(
  key: string,
  params?: Record<string, string | number>,
): string {
  // Interpolate here rather than relying on the locale runtime: missing
  // dictionary entries still receive their placeholders in the fallback key.
  return interpolate(current ? current(key) : key, params)
}
