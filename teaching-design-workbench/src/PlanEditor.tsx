import { React } from './runtime'
import { getApiErrorMessage, updateLessonPlan } from './api'
import { t } from './i18n'
import { Alert, Button, Field } from './ui'
import type {
  LessonPlan,
  LessonPlanUpdatePayload,
  LessonProcessStage,
} from './types'

interface PlanEditorProps {
  plan: LessonPlan
  onCancel: () => void
  onSaved: (plan: LessonPlan) => void
}

interface StageDraft {
  stage: string
  minutes: string
  teacher: string
  student: string
  intent: string
}

function listToText(values: string[] | undefined): string {
  return (values ?? []).join('\n')
}

function textToList(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function stagesToDraft(process: LessonProcessStage[] | undefined): StageDraft[] {
  return (process ?? []).map((stage) => ({
    stage: stage.stage ?? '',
    minutes: String(stage.minutes ?? ''),
    teacher: stage.teacher ?? '',
    student: stage.student ?? '',
    intent: stage.intent ?? '',
  }))
}

export function PlanEditor(props: PlanEditorProps) {
  const plan = props.plan
  const content = plan.content ?? ({} as LessonPlan['content'])

  const [title, setTitle] = React.useState(plan.title)
  const [summary, setSummary] = React.useState(plan.summary)
  const [duration, setDuration] = React.useState(content.duration ?? '')
  const [knowledge, setKnowledge] = React.useState(
    listToText(content.objectives?.knowledge),
  )
  const [skills, setSkills] = React.useState(listToText(content.objectives?.skills))
  const [attitude, setAttitude] = React.useState(
    listToText(content.objectives?.attitude),
  )
  const [keyPoints, setKeyPoints] = React.useState(listToText(content.key_points))
  const [difficulties, setDifficulties] = React.useState(
    listToText(content.difficulties),
  )
  const [materials, setMaterials] = React.useState(listToText(content.materials))
  const [stages, setStages] = React.useState<StageDraft[]>(() =>
    stagesToDraft(content.process),
  )
  const [blackboard, setBlackboard] = React.useState(
    listToText(content.blackboard),
  )
  const [basicHomework, setBasicHomework] = React.useState(
    listToText(content.homework?.basic),
  )
  const [extendedHomework, setExtendedHomework] = React.useState(
    listToText(content.homework?.extended),
  )
  const [assessment, setAssessment] = React.useState(
    listToText(content.assessment),
  )
  const [error, setError] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  function updateStage<K extends keyof StageDraft>(
    index: number,
    key: K,
    value: StageDraft[K],
  ) {
    setStages((current) =>
      current.map((stage, stageIndex) =>
        stageIndex === index ? { ...stage, [key]: value } : stage,
      ),
    )
  }

  function addStage() {
    setStages((current) => [
      ...current,
      { stage: '', minutes: '5', teacher: '', student: '', intent: '' },
    ])
  }

  function removeStage(index: number) {
    setStages((current) => current.filter((_, stageIndex) => stageIndex !== index))
  }

  async function save() {
    if (!title.trim()) {
      setError(t('请填写教学设计标题'))
      return
    }

    const populatedStages = stages.filter(
      (stage) =>
        stage.stage.trim() ||
        stage.teacher.trim() ||
        stage.student.trim() ||
        stage.intent.trim(),
    )
    if (populatedStages.some((stage) => !stage.stage.trim())) {
      setError(t('请填写每个教学环节的名称'))
      return
    }
    const invalidMinutes = populatedStages.some((stage) => {
      const value = Number(stage.minutes)
      return !stage.minutes.trim() || !Number.isFinite(value) || value < 0
    })
    if (invalidMinutes) {
      setError(t('请填写有效的环节时间'))
      return
    }

    const payload: LessonPlanUpdatePayload = {
      title: title.trim(),
      summary: summary.trim(),
      content: {
        duration: duration.trim(),
        objectives: {
          knowledge: textToList(knowledge),
          skills: textToList(skills),
          attitude: textToList(attitude),
        },
        key_points: textToList(keyPoints),
        difficulties: textToList(difficulties),
        materials: textToList(materials),
        process: populatedStages.map((stage) => ({
          stage: stage.stage.trim(),
          minutes: Math.max(0, Math.round(Number(stage.minutes))),
          teacher: stage.teacher.trim(),
          student: stage.student.trim(),
          intent: stage.intent.trim(),
        })),
        blackboard: textToList(blackboard),
        homework: {
          basic: textToList(basicHomework),
          extended: textToList(extendedHomework),
        },
        assessment: textToList(assessment),
      },
    }

    setSaving(true)
    setError('')
    try {
      const updated = await updateLessonPlan(plan.id, payload)
      props.onSaved(updated)
    } catch (caught) {
      setError(getApiErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="tdw-panel tdw-plan-editor">
      <div className="tdw-plan-editor__head">
        <div>
          <p className="tdw-eyebrow">EDIT LESSON DESIGN</p>
          <h2>{t('编辑教学设计')}</h2>
        </div>
        <p>{t('修改会保存到本地后端，刷新后保留，Word 导出也会使用修改后的内容。')}</p>
      </div>

      {error ? <Alert tone="danger" title={error} /> : null}

      <div className="tdw-plan-editor__section">
        <h3>{t('基本信息')}</h3>
        <div className="tdw-editor-grid">
          <Field label={t('教学设计名称')} required>
            <input
              className="tdw-input"
              value={title}
              maxLength={300}
              onChange={(event: any) => setTitle(event.target.value)}
            />
          </Field>
          <Field label={t('建议课时')}>
            <input
              className="tdw-input"
              value={duration}
              maxLength={100}
              placeholder={t('例如：45分钟')}
              onChange={(event: any) => setDuration(event.target.value)}
            />
          </Field>
          <Field label={t('方案摘要')} className="tdw-span-2">
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={summary}
              onChange={(event: any) => setSummary(event.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('教学目标')}</h3>
        <div className="tdw-editor-grid tdw-editor-grid--three">
          <Field label={t('知识目标')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={knowledge}
              onChange={(event: any) => setKnowledge(event.target.value)}
            />
          </Field>
          <Field label={t('技能目标')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={skills}
              onChange={(event: any) => setSkills(event.target.value)}
            />
          </Field>
          <Field label={t('过程与素养')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={attitude}
              onChange={(event: any) => setAttitude(event.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('教学重点与难点')}</h3>
        <div className="tdw-editor-grid">
          <Field label={t('重点')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={keyPoints}
              onChange={(event: any) => setKeyPoints(event.target.value)}
            />
          </Field>
          <Field label={t('难点')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={difficulties}
              onChange={(event: any) => setDifficulties(event.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('教学准备')}</h3>
        <Field label={t('教学准备')} hint={t('每行一条')}>
          <textarea
            className="tdw-input tdw-textarea"
            rows={3}
            value={materials}
            onChange={(event: any) => setMaterials(event.target.value)}
          />
        </Field>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('教学过程')}</h3>
        <div className="tdw-editor-stages">
          {stages.map((stage, index) => (
            <div className="tdw-editor-stage" key={index}>
              <div className="tdw-editor-stage__head">
                <strong>{t('环节 {index}', { index: index + 1 })}</strong>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  onClick={() => removeStage(index)}
                >
                  {t('删除环节')}
                </Button>
              </div>
              <div className="tdw-editor-grid tdw-editor-grid--stage">
                <Field label={t('环节名称')}>
                  <input
                    className="tdw-input"
                    value={stage.stage}
                    onChange={(event: any) =>
                      updateStage(index, 'stage', event.target.value)
                    }
                  />
                </Field>
                <Field label={t('时间（分钟）')}>
                  <input
                    className="tdw-input"
                    type="number"
                    min={0}
                    max={600}
                    value={stage.minutes}
                    onChange={(event: any) =>
                      updateStage(index, 'minutes', event.target.value)
                    }
                  />
                </Field>
                <Field label={t('教师活动')} className="tdw-span-2">
                  <textarea
                    className="tdw-input tdw-textarea"
                    rows={2}
                    value={stage.teacher}
                    onChange={(event: any) =>
                      updateStage(index, 'teacher', event.target.value)
                    }
                  />
                </Field>
                <Field label={t('学生活动')} className="tdw-span-2">
                  <textarea
                    className="tdw-input tdw-textarea"
                    rows={2}
                    value={stage.student}
                    onChange={(event: any) =>
                      updateStage(index, 'student', event.target.value)
                    }
                  />
                </Field>
                <Field label={t('设计意图')} className="tdw-span-2">
                  <textarea
                    className="tdw-input tdw-textarea"
                    rows={2}
                    value={stage.intent}
                    onChange={(event: any) =>
                      updateStage(index, 'intent', event.target.value)
                    }
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>
        <Button icon="spark" onClick={addStage}>
          {t('添加教学环节')}
        </Button>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('板书设计')}</h3>
        <Field label={t('板书设计')} hint={t('每行一条')}>
          <textarea
            className="tdw-input tdw-textarea"
            rows={3}
            value={blackboard}
            onChange={(event: any) => setBlackboard(event.target.value)}
          />
        </Field>
      </div>

      <div className="tdw-plan-editor__section">
        <h3>{t('作业与评价')}</h3>
        <div className="tdw-editor-grid tdw-editor-grid--three">
          <Field label={t('基础作业')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={basicHomework}
              onChange={(event: any) => setBasicHomework(event.target.value)}
            />
          </Field>
          <Field label={t('拓展作业')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={extendedHomework}
              onChange={(event: any) => setExtendedHomework(event.target.value)}
            />
          </Field>
          <Field label={t('评价方式')} hint={t('每行一条')}>
            <textarea
              className="tdw-input tdw-textarea"
              rows={3}
              value={assessment}
              onChange={(event: any) => setAssessment(event.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="tdw-plan-editor__actions">
        <Button onClick={props.onCancel} disabled={saving}>
          {t('取消')}
        </Button>
        <Button
          variant="primary"
          icon="check"
          loading={saving}
          onClick={() => void save()}
        >
          {t('保存修改')}
        </Button>
      </div>
    </section>
  )
}
