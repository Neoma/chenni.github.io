import raw from './cb_dsat_cleaned_15_base_plus_15_variants.json'

/**
 * Infer the SAT section from a question id.
 * Defaults to "Reading and Writing" when the id does not contain "MATH".
 */
export function inferSection(id = '') {
  const s = String(id).toUpperCase()
  return s.includes('MATH') ? 'Math' : 'Reading and Writing'
}

/**
 * Normalize a raw question object into the uniform shape used by the whole app.
 * This makes custom-imported banks (which may omit some fields) safe to consume.
 */
export function normalizeQuestion(q, index = 0) {
  const id = (q && q.question_id) || `Q${index + 1}`
  const options = (q && q.options) || {}
  return {
    id,
    section: (q && q.section) || inferSection(id),
    topic: (q && q.topic) || '',
    subtopic: (q && q.subtopic) || '',
    difficulty: (q && q.difficulty) || '',
    passage: (q && q.passage) || '',
    stem: (q && q.stem) || '',
    options: {
      A: options.A ?? '',
      B: options.B ?? '',
      C: options.C ?? '',
      D: options.D ?? '',
    },
    correct: String((q && q.correct_answer) || '').trim().toUpperCase(),
    distractor_analysis: (q && q.distractor_analysis) || {},
  }
}

/**
 * The 15 "main" base questions (top-level questions array,
 * deliberately ignoring the parallel_variant duplicates).
 */
export function getBaseQuestions() {
  const list = raw && Array.isArray(raw.questions) ? raw.questions : []
  return list.map((q, i) => normalizeQuestion(q, i))
}

/**
 * Default loaded bank for a mode.
 *  - standard15 -> 15 base questions
 *  - quick10    -> first 10 questions (fast demo slice)
 */
export function getDefaultBank(mode) {
  const base = getBaseQuestions()
  if (mode === 'quick10') return base.slice(0, 10)
  return base
}

/**
 * Normalize an arbitrary imported JSON payload into an array of questions.
 * Accepts either { questions: [...] } or a bare [...].
 */
export function normalizeImportedQuestions(payload) {
  let arr = null
  if (Array.isArray(payload)) {
    arr = payload
  } else if (payload && Array.isArray(payload.questions)) {
    arr = payload.questions
  }
  if (!arr) return null
  const normalized = arr.map((q, i) => normalizeQuestion(q, i))
  return normalized
}
