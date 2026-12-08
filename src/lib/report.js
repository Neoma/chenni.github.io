// Utilities for the review/audit report and one-click export.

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
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function clampPct(n) {
  return Math.round((Number(n) || 0) * 1000) / 10
}

/**
 * Build the flat, per-question audit rows used by both the table and the exports.
 */
export function buildRows(questions, answers, report) {
  const remediating = (report && report.remediating) || {}
  return questions.map((q, i) => {
    const a = (answers && answers[q.id]) || {}
    const answered = !!a.selected
    const correct = answered && a.selected === q.correct
    const history = a.history || []
    const first = history.length ? history[0].option : null
    const final = history.length ? history[history.length - 1].option : a.selected

    // change classification
    let changeType = null
    let changeLabel = '未作答'
    if (history.length) {
      const firstCorrect = first === q.correct
      const finalCorrect = final === q.correct
      if (first === final) {
        changeType = 'no_change'
        changeLabel = '无修改'
      } else if (firstCorrect && !finalCorrect) {
        changeType = 'right_to_wrong'
        changeLabel = '对改错'
      } else if (!firstCorrect && finalCorrect) {
        changeType = 'wrong_to_right'
        changeLabel = '错改对'
      } else {
        changeType = 'wrong_to_wrong'
        changeLabel = '错改错'
      }
    }

    const testingSec = Math.round(a.testingSec || 0)
    const remediatingSec = Math.round(remediating[q.id] || 0)
    const revisitCount = a.revisitCount || 0

    return {
      index: i,
      number: i + 1,
      questionId: q.id,
      section: q.section,
      domain: q.topic,
      skill: q.subtopic,
      difficulty: q.difficulty,
      first,
      final,
      correctAnswer: q.correct,
      isCorrect: correct,
      answered,
      changeType,
      changeLabel,
      testingSec,
      remediatingSec,
      revisitCount,
      isMarked: !!a.marked,
      eliminated: a.eliminated || [],
      answerHistory: history,
    }
  })
}

export function buildSummary(rows, total) {
  const answered = rows.filter((r) => r.answered)
  const correct = rows.filter((r) => r.isCorrect)
  const totalTime = rows.reduce((s, r) => s + r.testingSec, 0)
  const avgTime = total ? totalTime / total : 0
  const rightToWrong = rows.filter((r) => r.changeType === 'right_to_wrong').length
  const speed = answered.filter((r) => r.testingSec < 3).length
  const highRevisit = rows.filter((r) => r.revisitCount >= 3).length

  const invalid =
    answered.length < total * 0.5 || speed > total * 0.5

  return {
    total,
    answeredCount: answered.length,
    correctCount: correct.length,
    accuracy: total ? correct.length / total : 0,
    totalTime,
    avgTime,
    rightToWrong,
    speed,
    highRevisit,
    invalid,
  }
}

function csvEscape(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

export function toCSV(rows) {
  const headers = [
    '题号',
    'question_id',
    'Section',
    'Domain',
    'Skill',
    '难度',
    '初选',
    '终选',
    '正确答案',
    '是否答对',
    '改答状态',
    'testing_time_sec',
    'remediating_time_sec',
    'revisit_count',
    'is_marked',
    'eliminated_options',
    'answer_history',
  ]

  const lines = [headers.join(',')]
  for (const r of rows) {
    const cells = [
      r.number,
      r.questionId,
      r.section,
      r.domain,
      r.skill,
      r.difficulty,
      r.first ?? '',
      r.final ?? '',
      r.correctAnswer,
      r.isCorrect ? '正确' : '错误',
      r.changeLabel,
      r.testingSec,
      r.remediatingSec,
      r.revisitCount,
      r.isMarked ? '是' : '否',
      JSON.stringify(r.eliminated),
      JSON.stringify(r.answerHistory),
    ]
    lines.push(cells.map(csvEscape).join(','))
  }
  return '\uFEFF' + lines.join('\r\n')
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

export function buildFullJSON(student, mode, rows, summary) {
  return {
    meta: {
      exportedAt: new Date().toISOString(),
      studentName: student.name,
      testNumber: student.testNumber,
      mode,
      totalQuestions: summary.total,
      answeredCount: summary.answeredCount,
      accuracy: clampPct(summary.accuracy) + '%',
      invalidSample: summary.invalid,
    },
    summary: {
      correctCount: summary.correctCount,
      answeredCount: summary.answeredCount,
      totalTimeSec: summary.totalTime,
      avgTimeSec: Math.round(summary.avgTime * 10) / 10,
      rightToWrongCount: summary.rightToWrong,
      speedAnswerCount: summary.speed,
      highRevisitCount: summary.highRevisit,
    },
    questions: rows,
  }
}
