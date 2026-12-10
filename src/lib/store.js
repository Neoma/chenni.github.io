// Active-exam draft cache (localStorage) + telemetry engine.
// localStorage is used ONLY for the in-progress draft; submitted reports live
// on the backend.

export const STORAGE_KEY = 'dsat_bluebook_draft_v2'
export const LAST_SUBMISSION_KEY = 'dsat_last_submission_id'

export const TIMER_TOTAL_SEC = 32 * 60

export const DEFAULT_STATE = {
  version: 2,
  phase: 'onboarding', // onboarding | exam | report | variant-report
  student: { name: '', testNumber: '' },
  mode: 'standard15',
  testType: 'formal', // formal | variant
  questions: [],
  currentIndex: 0,
  answers: {},
  timer: { total: TIMER_TOTAL_SEC, remainingSec: TIMER_TOTAL_SEC, hidden: false },
  report: { submittedAt: null, remediating: {}, drawerQid: null },
  variantMap: [], // [{ baseQuestionId, variantId, topic, subtopic, mainCorrect }]
  mainSubmissionId: null,
  lastSubmission: null, // submission returned by backend (report source)
  variantResult: null, // comparison card payload
}

export function makeAnswerEntry() {
  return {
    selected: null,
    history: [],
    eliminated: [],
    marked: false,
    testingSec: 0,
    firstEnteredAt: null,
    visited: false,
    revisitCount: 0,
  }
}

export function loadState() {
  try {
    const rawStr = localStorage.getItem(STORAGE_KEY)
    if (!rawStr) return { ...DEFAULT_STATE }
    const parsed = JSON.parse(rawStr)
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
    /* ignore */
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (e) {
    /* ignore */
  }
}

export function setLastSubmissionId(id) {
  try {
    if (id) localStorage.setItem(LAST_SUBMISSION_KEY, id)
  } catch (e) {
    /* ignore */
  }
}

export function getLastSubmissionId() {
  try {
    return localStorage.getItem(LAST_SUBMISSION_KEY)
  } catch (e) {
    return null
  }
}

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
