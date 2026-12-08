// localStorage-backed application state + telemetry engine.

export const STORAGE_KEY = 'dsat_bluebook_state_v1'

export const TIMER_TOTAL_SEC = 32 * 60 // 32:00

export const DEFAULT_STATE = {
  version: 1,
  phase: 'onboarding', // 'onboarding' | 'exam' | 'report'
  student: { name: '', testNumber: '' },
  mode: 'standard15', // 'standard15' | 'quick10'
  questions: [],
  currentIndex: 0,
  answers: {}, // questionId -> answer entry
  timer: { total: TIMER_TOTAL_SEC, remainingSec: TIMER_TOTAL_SEC, hidden: false },
  report: { submittedAt: null, remediating: {}, drawerQid: null },
}

export function makeAnswerEntry() {
  return {
    selected: null, // final selected option letter
    history: [], // [{ option, ts }] relative seconds since first entry
    eliminated: [], // e.g. ['A', 'C']
    marked: false,
    testingSec: 0, // cumulative seconds spent on this question (float)
    firstEnteredAt: null, // absolute ms, used for relative ts in history
    visited: false,
    revisitCount: 0,
  }
}

export function loadState() {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY)
    if (!rawStr) return { ...DEFAULT_STATE }
    const parsed = JSON.parse(rawStr)
    // Defensive merge so older/partial states don't crash the UI.
    return {
      ...DEFAULT_STATE,
      ...parsed,
      student: { ...DEFAULT_STATE.student, ...(parsed.student || {}) },
      timer: { ...DEFAULT_STATE.timer, ...(parsed.timer || {}) },
      report: { ...DEFAULT_STATE.report, ...(parsed.report || {}) },
      answers: parsed.answers || {},
      questions: parsed.questions || [],
    }
  } catch (e) {
    return { ...DEFAULT_STATE }
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (e) {
    // localStorage may be unavailable in some private contexts; ignore.
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (e) {
    /* ignore */
  }
}

export function hasInProgressExam() {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY)
    if (!rawStr) return false
    const parsed = JSON.parse(rawStr)
    return parsed && parsed.phase === 'exam' && Array.isArray(parsed.questions) && parsed.questions.length > 0
  } catch (e) {
    return false
  }
}

/**
 * Apply one clock tick (delta seconds elapsed since the previous tick).
 * This single function drives BOTH the module countdown AND the per-question
 * `testing_time_sec` accumulator, plus the post-submit `remediating_time_sec`.
 */
export function applyTick(state, delta, now) {
  if (delta <= 0) return state
  let next = { ...state }

  if (state.phase === 'exam') {
    const remaining = Math.max(0, state.timer.remainingSec - delta)
    next.timer = { ...state.timer, remainingSec: remaining }

    const q = state.questions[state.currentIndex]
    if (q) {
      const entry = state.answers[q.id] || makeAnswerEntry()
      next.answers = {
        ...state.answers,
        [q.id]: { ...entry, testingSec: (entry.testingSec || 0) + delta },
      }
    }

    if (remaining <= 0) {
      // Time expired -> auto-submit.
      next.phase = 'report'
      next.report = { ...state.report, submittedAt: now, drawerQid: null }
    }
  } else if (state.phase === 'report' && state.report && state.report.drawerQid) {
    const qid = state.report.drawerQid
    const remediating = state.report.remediating || {}
    const cur = remediating[qid] || 0
    next.report = { ...state.report, remediating: { ...remediating, [qid]: cur + delta } }
  }

  return next
}

/**
 * Classify the change trajectory for a question into one of 4 states.
 * Returns { type, label, first, final, firstCorrect, finalCorrect }.
 */
export function classifyChange(question, entry) {
  const history = entry && entry.history ? entry.history : []
  const none = { type: null, label: '未作答', first: null, final: null, firstCorrect: null, finalCorrect: null }

  if (!history.length) return none

  const first = history[0].option
  const final = history[history.length - 1].option
  const firstCorrect = first === question.correct
  const finalCorrect = final === question.correct

  let type
  let label
  if (first === final) {
    type = 'no_change'
    label = '无修改'
  } else if (firstCorrect && !finalCorrect) {
    type = 'right_to_wrong'
    label = '对改错'
  } else if (!firstCorrect && finalCorrect) {
    type = 'wrong_to_right'
    label = '错改对'
  } else {
    type = 'wrong_to_wrong'
    label = '错改错'
  }

  return { type, label, first, final, firstCorrect, finalCorrect }
}
