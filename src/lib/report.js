import { classifyChange } from './store.js'

export function formatSeconds(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (h > 0) return `${h}h ${m}m ${rem}s`
  if (m > 0) return `${m}m ${rem}s`
  return `${rem}s`
}

export function formatClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function clampPct(n) {
  return Math.round((Number(n) || 0) * 1000) / 10
}

export function buildRows(questions, answers, report) {
  const remediating = (report && report.remediating) || {}
  return questions.map((q, i) => {
    const a = (answers && answers[q.id]) || {}
    const answered = !!a.selected
    const correct = answered && a.selected === q.correct
    const change = classifyChange(q, a)
    return {
      index: i,
      number: i + 1,
      questionId: q.id,
      section: q.section,
      domain: q.topic,
      skill: q.subtopic,
      difficulty: q.difficulty,
      stem: q.stem,
      options: q.options,
      distractor_analysis: q.distractor_analysis,
      first: change.first,
      final: change.final,
      correctAnswer: q.correct,
      isCorrect: correct,
      answered,
      changeType: change.type,
      changeLabel: change.label,
      testingSec: Math.round(a.testingSec || 0),
      remediatingSec: Math.round(remediating[q.id] || 0),
      revisitCount: a.revisitCount || 0,
      isMarked: !!a.marked,
      eliminated: a.eliminated || [],
      answerHistory: a.history || [],
    }
  })
}

export function buildSummary(rows, total) {
  const answered = rows.filter((r) => r.answered)
  const correct = rows.filter((r) => r.isCorrect)
  const totalTime = rows.reduce((s, r) => s + (r.testingSec || 0), 0)
  const rightToWrong = rows.filter((r) => r.changeType === 'right_to_wrong').length
  const speed = answered.filter((r) => r.testingSec < 3).length
  const highRevisit = rows.filter((r) => r.revisitCount >= 3).length
  const invalid = answered.length < total * 0.5 || speed > total * 0.5
  return {
    total,
    answeredCount: answered.length,
    correctCount: correct.length,
    accuracy: total ? correct.length / total : 0,
    totalTime,
    avgTime: total ? totalTime / total : 0,
    rightToWrong,
    speed,
    highRevisit,
    invalid,
  }
}

function csvEscape(v) {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export function toCSV(rows, submission) {
  const sub = submission || {}
  const notes = sub.notes || []
  const tags = [...new Set(notes.flatMap((n) => n.tags || []))]
  const noteText = notes.map((n) => `[${n.question_ref}] ${n.text}`).join(' | ')
  const variantByQ = {}
  ;(sub.variants || []).forEach((v) => {
    variantByQ[v.variantId] = v
  })

  const headers = [
    '题号', 'question_id', 'Section', 'Domain', 'Skill', '难度', '初选', '终选', '正确答案',
    '是否答对', '改答状态', 'testing_time_sec', 'remediating_time_sec', 'revisit_count',
    'is_marked', 'eliminated_options', 'answer_history', '变体状态', '教师错因标签', '教师批注',
  ]
  const lines = [headers.join(',')]
  for (const r of rows) {
    const v = variantByQ[r.questionId]
    const cells = [
      r.number, r.questionId, r.section, r.domain, r.skill, r.difficulty,
      r.first ?? '', r.final ?? '', r.correctAnswer, r.isCorrect ? '正确' : '错误', r.changeLabel,
      r.testingSec, r.remediatingSec, r.revisitCount, r.isMarked ? '是' : '否',
      JSON.stringify(r.eliminated), JSON.stringify(r.answerHistory),
      v ? `主测${v.mainCorrect ? '对' : '错'}→变体${v.variantCorrect ? '对' : '错'}(${v.statusAfter})` : '',
      tags.join('|'),
      noteText,
    ]
    lines.push(cells.map(csvEscape).join(','))
  }
  return '\uFEFF' + lines.join('\r\n')
}

export function buildSubmissionJSON(submission) {
  return {
    meta: {
      submissionId: submission.submission_id,
      studentName: submission.student?.name,
      testNumber: submission.student?.testNumber,
      mode: submission.mode,
      testType: submission.test_type,
      submittedAt: submission.submitted_at,
      invalidSample: !!submission.summary?.invalid,
      status: submission.status,
    },
    summary: submission.summary,
    questions: submission.questions,
    variants: submission.variants || [],
    teacherNotes: submission.notes || [],
  }
}

export function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
