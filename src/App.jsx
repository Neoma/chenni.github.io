import { useEffect, useRef, useState } from 'react'
import {
  loadState, saveState, clearDraft, applyTick, makeAnswerEntry, DEFAULT_STATE,
  setLastSubmissionId, getLastSubmissionId,
} from './lib/store'
import { getDefaultBank, normalizeImportedQuestions, normalizeQuestion } from './data/questions'
import { fetchBank } from './lib/api'
import { api } from './lib/api'
import { buildRows, buildSummary } from './lib/report'
import { buildVariantSet, rowMatchesFilter, resolveVariant } from './lib/variants'
import Onboarding from './components/Onboarding'
import ExamView from './components/ExamView'
import ReportView from './components/ReportView'
import VariantResult from './components/VariantResult'
import AdminView from './components/AdminView'

export default function App() {
  const [state, setState] = useState(() => loadState())
  const [customBank, setCustomBank] = useState(null)
  const [submission, setSubmission] = useState(null)
  const [variantResult, setVariantResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [variantBusy, setVariantBusy] = useState(false)
  const [lastId, setLastId] = useState(() => getLastSubmissionId())

  const stateRef = useRef(state)
  stateRef.current = state
  const lastTickRef = useRef(Date.now())
  const bankRef = useRef([])
  const postingRef = useRef(false)

  // Draft cache: only while an exam is active (or in-progress draft on home).
  useEffect(() => {
    if (state.phase === 'exam' || (state.phase === 'onboarding' && state.questions.length > 0)) {
      saveState(state)
    }
  }, [state])

  // Clock: countdown + testing_time_sec + remediating_time_sec
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now()
      const delta = (now - lastTickRef.current) / 1000
      lastTickRef.current = now
      const s = stateRef.current
      if (s.phase !== 'exam' && !(s.phase === 'report' && s.report && s.report.drawerQid)) return
      const next = applyTick(s, delta, now)
      if (next !== s) setState(next)
    }, 1000)
    return () => clearInterval(id)
  }, [])

  async function ensureBank() {
    if (bankRef.current && bankRef.current.length) return bankRef.current
    const remote = await fetchBank()
    const norm = remote ? remote.map((q, i) => normalizeQuestion(q, i)) : getDefaultBank('standard15')
    bankRef.current = norm
    return norm
  }

  async function startExam(name, testNumber, mode) {
    let bank = customBank && customBank.length ? customBank : null
    if (!bank) bank = await ensureBank()
    bankRef.current = bank
    const selected = mode === 'quick10' ? bank.slice(0, 10) : bank
    const answers = {}
    selected.forEach((q) => { answers[q.id] = makeAnswerEntry() })
    if (selected.length) answers[selected[0].id] = { ...answers[selected[0].id], visited: true, firstEnteredAt: Date.now() }
    lastTickRef.current = Date.now()
    setSubmission(null)
    setVariantResult(null)
    setSubmitError('')
    setState({
      ...DEFAULT_STATE,
      phase: 'exam',
      student: { name, testNumber },
      mode,
      testType: 'formal',
      questions: selected,
      answers,
      timer: { ...DEFAULT_STATE.timer },
      report: { ...DEFAULT_STATE.report },
    })
  }

  function resume() {
    lastTickRef.current = Date.now()
    setState((prev) => ({ ...prev, phase: 'exam' }))
  }

  // -------- answer interactions --------
  function selectOption(letter) {
    setState((prev) => {
      const qid = prev.questions[prev.currentIndex].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      const ts = entry.firstEnteredAt ? Math.max(0, Math.round((Date.now() - entry.firstEnteredAt) / 1000)) : 0
      const history = [...(entry.history || []), { option: letter, ts }]
      return { ...prev, answers: { ...prev.answers, [qid]: { ...entry, selected: letter, history } } }
    })
  }
  function toggleEliminate(letter) {
    setState((prev) => {
      const qid = prev.questions[prev.currentIndex].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      const eliminated = (entry.eliminated || []).includes(letter)
        ? entry.eliminated.filter((x) => x !== letter)
        : [...(entry.eliminated || []), letter]
      return { ...prev, answers: { ...prev.answers, [qid]: { ...entry, eliminated } } }
    })
  }
  function toggleMark() {
    setState((prev) => {
      const qid = prev.questions[prev.currentIndex].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      return { ...prev, answers: { ...prev.answers, [qid]: { ...entry, marked: !entry.marked } } }
    })
  }
  function goTo(index) {
    setState((prev) => {
      if (index < 0 || index >= prev.questions.length || index === prev.currentIndex) return prev
      const qid = prev.questions[index].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      const newEntry = entry.visited
        ? { ...entry, revisitCount: (entry.revisitCount || 0) + 1 }
        : { ...entry, visited: true, revisitCount: 0, firstEnteredAt: Date.now() }
      return { ...prev, currentIndex: index, answers: { ...prev.answers, [qid]: newEntry } }
    })
  }
  function toggleTimerHidden() {
    setState((prev) => ({ ...prev, timer: { ...prev.timer, hidden: !prev.timer.hidden } }))
  }
  function saveAndExit() {
    setState((prev) => ({ ...prev, phase: 'onboarding' }))
  }

  // -------- submit -> backend --------
  async function finalize(snap) {
    if (postingRef.current) return
    postingRef.current = true
    setSubmitting(true)
    setSubmitError('')
    try {
      const rows = buildRows(snap.questions, snap.answers, snap.report)
      const summary = buildSummary(rows, snap.questions.length)
      let variants = []
      if (snap.testType === 'variant') {
        variants = (snap.variantMap || []).map((m) => {
          const vRow = rows.find((r) => r.questionId === m.variantId)
          const variantCorrect = !!(vRow && vRow.isCorrect)
          const statusBefore = m.mainCorrect ? 'Verified' : 'Unstable'
          const statusAfter = m.mainCorrect || variantCorrect ? 'Verified' : 'Unstable'
          return {
            baseQuestionId: m.baseQuestionId, variantId: m.variantId,
            topic: m.topic, subtopic: m.subtopic,
            mainCorrect: !!m.mainCorrect, variantCorrect, statusBefore, statusAfter,
          }
        })
      }
      const created = await api.createSubmission({
        student: snap.student, mode: snap.mode, test_type: snap.testType,
        submitted_at: new Date().toISOString(),
        summary, questions: rows, main_submission_id: snap.mainSubmissionId || null, variants,
      })
      setLastSubmissionId(created.submission_id)
      setLastId(created.submission_id)
      clearDraft()
      setSubmission(created)
      if (snap.testType === 'variant') {
        setVariantResult({ items: variants, student: snap.student })
        setState((prev) => ({ ...prev, phase: 'variant-report' }))
      } else {
        setState((prev) => ({ ...prev, phase: 'report' }))
      }
    } catch (e) {
      setSubmitError('提交到服务器失败：' + e.message)
    } finally {
      postingRef.current = false
      setSubmitting(false)
    }
  }

  function submitExam() {
    const prev = stateRef.current
    const next = { ...prev, phase: 'report', report: { ...prev.report, submittedAt: Date.now(), drawerQid: null } }
    setState(next)
    finalize(next)
  }

  // Auto-submit (timer expiry) fallback: ensure a report gets persisted.
  useEffect(() => {
    if (state.phase !== 'report' || !state.report.submittedAt) return
    if (submission || postingRef.current || submitError) return
    finalize(stateRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.report.submittedAt])

  // -------- report interactions --------
  function openDrawer(qid) {
    setState((prev) => {
      const rem = prev.report.remediating || {}
      return { ...prev, report: { ...prev.report, drawerQid: qid, remediating: { ...rem, [qid]: rem[qid] || 0 } } }
    })
  }
  function closeDrawer() {
    setState((prev) => ({ ...prev, report: { ...prev.report, drawerQid: null } }))
  }

  async function startVariantSession(variants, map, mainSubmissionId, student, mode) {
    if (!variants.length) { window.alert('未找到可用的同考点新题（可能题库不足）。'); return }
    const answers = {}
    variants.forEach((q) => { answers[q.id] = makeAnswerEntry() })
    answers[variants[0].id] = { ...answers[variants[0].id], visited: true, firstEnteredAt: Date.now() }
    lastTickRef.current = Date.now()
    setVariantBusy(false)
    setVariantResult(null)
    setSubmission(null)
    setState({
      ...DEFAULT_STATE,
      phase: 'exam',
      student, mode,
      testType: 'variant',
      questions: variants,
      answers,
      variantMap: map,
      mainSubmissionId,
      timer: { ...DEFAULT_STATE.timer },
      report: { ...DEFAULT_STATE.report },
    })
  }

  async function handleVariantAll() {
    if (!submission) return
    setVariantBusy(true)
    try {
      const bank = await ensureBank()
      const { variants, map } = buildVariantSet(submission.questions, bank, (r) => r.answered && !r.isCorrect)
      if (!variants.length) { window.alert('本轮没有答错的题，或暂无可替换的同考点新题。'); setVariantBusy(false); return }
      startVariantSession(variants, map, submission.submission_id, submission.student, submission.mode)
    } catch (e) { window.alert('生成变体卷失败：' + e.message); setVariantBusy(false) }
  }

  async function handleVariantFiltered(filters) {
    if (!submission) return
    setVariantBusy(true)
    try {
      const bank = await ensureBank()
      const { variants, map } = buildVariantSet(submission.questions, bank, (r) => rowMatchesFilter(r, filters), 6)
      if (!variants.length) { window.alert('按所选行为状态未匹配到可组卷的题目。'); setVariantBusy(false); return }
      startVariantSession(variants, map, submission.submission_id, submission.student, submission.mode)
    } catch (e) { window.alert('生成变体卷失败：' + e.message); setVariantBusy(false) }
  }

  async function handlePracticeVariant(row) {
    setVariantBusy(true)
    try {
      const bank = await ensureBank()
      const base = bank.find((q) => q.id === row.questionId)
      const v = resolveVariant(base, bank, new Set(), new Set(bank.map((q) => q.id)))
      if (!v) { window.alert('该题暂无可用的同考点新题。'); setVariantBusy(false); return }
      const map = [{ baseQuestionId: row.questionId, variantId: v.id, topic: v.topic || base?.topic, subtopic: v.subtopic || base?.subtopic, mainCorrect: !!row.isCorrect }]
      startVariantSession([v], map, submission?.submission_id || null, submission?.student, submission?.mode)
    } catch (e) { window.alert('生成变体失败：' + e.message); setVariantBusy(false) }
  }

  // -------- last report --------
  async function viewLastSubmission() {
    const id = getLastSubmissionId()
    if (!id) return
    try {
      const sub = await api.getSubmission(id)
      setSubmission(sub)
      setVariantResult(null)
      setSubmitError('')
      lastTickRef.current = Date.now()
      setState({ ...DEFAULT_STATE, phase: 'report', student: sub.student, mode: sub.mode, report: { ...DEFAULT_STATE.report } })
    } catch (e) {
      window.alert('读取上次报告失败：' + e.message)
    }
  }

  function restart() {
    clearDraft()
    setSubmission(null)
    setVariantResult(null)
    setSubmitError('')
    postingRef.current = false
    lastTickRef.current = Date.now()
    setState({ ...DEFAULT_STATE })
  }

  function handleImport(payload) {
    const qs = normalizeImportedQuestions(payload)
    if (!qs || !qs.length) return 0
    setCustomBank(qs)
    bankRef.current = qs
    return qs.length
  }

  const hasInProgress = state.phase === 'exam' || (state.phase === 'onboarding' && state.questions.length > 0 && Object.keys(state.answers || {}).length > 0)

  // Report rendered from backend submission, with live remediating overlay.
  const remediating = (state.report && state.report.remediating) || {}
  const reportSubmission = submission
    ? {
        ...submission,
        questions: (submission.questions || []).map((r) => ({
          ...r,
          remediatingSec: remediating[r.questionId] != null ? Math.round(remediating[r.questionId]) : r.remediatingSec,
        })),
      }
    : null

  const pathname = typeof window !== 'undefined' ? window.location.pathname : ''
  if (/\/admin\/?$/.test(pathname)) return <AdminView />

  if (state.phase === 'exam') {
    const actions = { selectOption, toggleEliminate, toggleMark, goTo, toggleTimerHidden, submitExam, saveAndExit }
    return <ExamView state={state} actions={actions} variantMode={state.testType === 'variant'} />
  }

  if (state.phase === 'variant-report') {
    return <VariantResult result={variantResult} onHome={restart} />
  }

  if (state.phase === 'report') {
    if (!reportSubmission) {
      return (
        <div className="flex min-h-full items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            {submitError ? (
              <>
                <div className="text-sm font-semibold text-red-600">提交失败</div>
                <p className="mt-2 text-sm text-slate-500">{submitError}</p>
                <div className="mt-4 flex justify-center gap-2">
                  <button onClick={() => { setSubmitError(''); finalize(stateRef.current) }} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">重新提交</button>
                  <button onClick={restart} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">返回首页</button>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500">{submitting ? '正在将埋点数据写入服务器…' : '正在加载报告…'}</div>
            )}
          </div>
        </div>
      )
    }
    return (
      <ReportView
        submission={reportSubmission}
        drawerQid={state.report.drawerQid}
        onOpenDrawer={openDrawer}
        onCloseDrawer={closeDrawer}
        onRestart={restart}
        onVariantAll={handleVariantAll}
        onVariantFiltered={handleVariantFiltered}
        onPracticeVariant={handlePracticeVariant}
        variantBusy={variantBusy}
      />
    )
  }

  return (
    <Onboarding
      onStart={startExam}
      onImport={handleImport}
      hasInProgress={hasInProgress}
      onResume={resume}
      hasLastSubmission={!!lastId}
      onViewLast={viewLastSubmission}
    />
  )
}
