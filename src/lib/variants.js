// Variant (parallel question) resolution. Never returns an original question.

/**
 * Pick a same-point variant for a base question.
 * 1) Prefer its configured `parallel_variant`.
 * 2) Otherwise find a same subtopic (then topic) question not exposed in the
 *    main test and not already used, and use that question itself as the new
 *    question (still never the original).
 */
export function resolveVariant(base, allQuestions, usedIds, exposedIds) {
  if (!base) return null
  const used = usedIds || new Set()
  const exposed = exposedIds || new Set()

  const pv = base.parallel_variant
  if (pv && pv.id && !used.has(pv.id) && !exposed.has(pv.id) && pv.stem) {
    return { ...pv, base_question_id: base.id }
  }

  const pool = allQuestions.filter(
    (q) => q.id !== base.id && !used.has(q.id) && !exposed.has(q.id) && q.stem
  )
  let cand = pool.filter((q) => base.subtopic && q.subtopic === base.subtopic)
  if (!cand.length) cand = pool.filter((q) => base.topic && q.topic === base.topic)
  if (!cand.length) return null
  return { ...cand[0], base_question_id: base.id }
}

/**
 * Build a variant set from selected base rows.
 * `selectFn(row)` decides whether a row is included.
 * Returns { variants: [question...], map: [{ baseQuestionId, variantId, topic, subtopic, mainCorrect }] }
 */
export function buildVariantSet(rows, allQuestions, selectFn, limit) {
  const exposed = new Set(allQuestions.map((q) => q.id))
  const used = new Set()
  const variants = []
  const map = []
  for (const row of rows) {
    if (limit && variants.length >= limit) break
    if (!selectFn(row)) continue
    const base = allQuestions.find((q) => q.id === row.questionId)
    if (!base) continue
    const v = resolveVariant(base, allQuestions, used, exposed)
    if (!v) continue
    used.add(v.id)
    variants.push(v)
    map.push({
      baseQuestionId: row.questionId,
      variantId: v.id,
      topic: v.topic || base.topic,
      subtopic: v.subtopic || base.subtopic,
      mainCorrect: !!row.isCorrect,
    })
  }
  return { variants, map }
}

export const VARIANT_FILTERS = [
  { id: 'incorrect', label: '做错的题 (Incorrect)' },
  { id: 'marked', label: '标记的题 (Marked)' },
  { id: 'revisit', label: '高频回看 (≥3次)' },
  { id: 'rtw', label: '对改错 (Right-to-Wrong)' },
]

export function rowMatchesFilter(row, filters) {
  return filters.some((f) => {
    if (f === 'incorrect') return row.answered && !row.isCorrect
    if (f === 'marked') return row.isMarked
    if (f === 'revisit') return row.revisitCount >= 3
    if (f === 'rtw') return row.changeType === 'right_to_wrong'
    return false
  })
}
