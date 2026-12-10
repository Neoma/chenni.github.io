import raw from './cb_dsat_cleaned_15_base_plus_15_variants.json'

export function inferSection(id = '') {
  return String(id).toUpperCase().includes('MATH') ? 'Math' : 'Reading and Writing'
}

function normOptions(o) {
  return { A: (o && o.A) ?? '', B: (o && o.B) ?? '', C: (o && o.C) ?? '', D: (o && o.D) ?? '' }
}

function normVariant(v, parent) {
  if (!v || typeof v !== 'object') return null
  return {
    id: String(v.question_id || `${parent.id}-V`),
    question_id: String(v.question_id || `${parent.id}-V`),
    section: v.section || parent.section,
    topic: v.topic || parent.topic,
    subtopic: v.subtopic || parent.subtopic,
    difficulty: v.difficulty || parent.difficulty,
    passage: v.passage || '',
    stem: v.stem || '',
    options: normOptions(v.options),
    correct: String(v.correct_answer || '').trim().toUpperCase(),
    distractor_analysis: v.distractor_analysis || {},
    parallel_variant: null,
  }
}

export function normalizeQuestion(q, index = 0) {
  const id = (q && (q.question_id || q.id)) || `Q${index + 1}`
  const base = {
    id,
    question_id: id,
    section: (q && q.section) || inferSection(id),
    topic: (q && q.topic) || '',
    subtopic: (q && q.subtopic) || '',
    difficulty: (q && q.difficulty) || '',
    passage: (q && q.passage) || '',
    stem: (q && q.stem) || '',
    options: normOptions(q && q.options),
    correct: String((q && q.correct_answer) || '').trim().toUpperCase(),
    distractor_analysis: (q && q.distractor_analysis) || {},
    parallel_variant: null,
  }
  base.parallel_variant = normVariant(q && q.parallel_variant, base)
  return base
}

export function getBaseQuestions() {
  const list = raw && Array.isArray(raw.questions) ? raw.questions : []
  return list.map((q, i) => normalizeQuestion(q, i))
}

export function getDefaultBank(mode) {
  const base = getBaseQuestions()
  if (mode === 'quick10') return base.slice(0, 10)
  return base
}

export function normalizeImportedQuestions(payload) {
  let arr = null
  if (Array.isArray(payload)) arr = payload
  else if (payload && Array.isArray(payload.questions)) arr = payload.questions
  if (!arr) return null
  return arr.map((q, i) => normalizeQuestion(q, i))
}
