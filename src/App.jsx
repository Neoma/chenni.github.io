import { useEffect, useRef, useState } from 'react'
import { loadState, saveState, clearState, applyTick, makeAnswerEntry, DEFAULT_STATE } from './lib/store'
import { getDefaultBank, normalizeImportedQuestions, normalizeQuestion } from './data/questions'
import { fetchBank } from './lib/api'
import Onboarding from './components/Onboarding'
import ExamView from './components/ExamView'
import ReportView from './components/ReportView'
import AdminView from './components/AdminView'

export default function App() {
  const [state, setState] = useState(() => loadState())
  const [customBank, setCustomBank] = useState(null)

  const stateRef = useRef(state)
  stateRef.current = state
  const lastTickRef = useRef(Date.now())

  // Persist every change to localStorage (100% retention across refresh).
  useEffect(() => {
    saveState(state)
  }, [state])

  // Single 1s clock drives countdown + testing_time_sec + remediating_time_sec.
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now()
      const delta = (now - lastTickRef.current) / 1000
      lastTickRef.current = now
      const s = stateRef.current
      if (s.phase !== 'exam' && !(s.phase === 'report' && s.report && s.report.drawerQid)) {
        return
      }
      const next = applyTick(s, delta, now)
      if (next !== s) setState(next)
    }, 1000)
    return () => clearInterval(id)
  }, [])

  const hasInProgress =
    state.phase !== 'report' &&
    Array.isArray(state.questions) &&
    state.questions.length > 0 &&
    Object.keys(state.answers || {}).length > 0

  function handleImport(payload) {
    const qs = normalizeImportedQuestions(payload)
    if (!qs || !qs.length) return 0
    setCustomBank(qs)
    return qs.length
  }

  async function startExam(name, testNumber, mode) {
    // Prefer a custom import, then the backend bank, then the bundled bank.
    let bank = customBank && customBank.length ? customBank : null
    if (!bank) {
      const remote = await fetchBank()
      bank = remote ? remote.map((q, i) => normalizeQuestion(q, i)) : getDefaultBank(mode)
    }
    if (mode === 'quick10' && bank.length > 10) bank = bank.slice(0, 10)
    const answers = {}
    bank.forEach((q) => {
      answers[q.id] = makeAnswerEntry()
    })
    if (bank.length) {
      answers[bank[0].id] = { ...answers[bank[0].id], visited: true, firstEnteredAt: Date.now() }
    }
    lastTickRef.current = Date.now()
    setState({
      ...DEFAULT_STATE,
      phase: 'exam',
      student: { name, testNumber },
      mode,
      questions: bank,
      answers,
      timer: { ...DEFAULT_STATE.timer },
      report: { ...DEFAULT_STATE.report },
    })
  }

  function resume() {
    lastTickRef.current = Date.now()
    setState((prev) => ({ ...prev, phase: 'exam' }))
  }

  function selectOption(letter) {
    setState((prev) => {
      const qid = prev.questions[prev.currentIndex].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      const ts = entry.firstEnteredAt ? Math.max(0, Math.round((Date.now() - entry.firstEnteredAt) / 1000)) : 0
      const history = [...(entry.history || []), { option: letter, ts }]
      return {
        ...prev,
        answers: { ...prev.answers, [qid]: { ...entry, selected: letter, history } },
      }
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
      if (index < 0 || index >= prev.questions.length) return prev
      if (index === prev.currentIndex) return prev
      const qid = prev.questions[index].id
      const entry = prev.answers[qid] || makeAnswerEntry()
      let newEntry = entry
      if (!entry.visited) {
        newEntry = { ...entry, visited: true, revisitCount: 0, firstEnteredAt: Date.now() }
      } else {
        newEntry = { ...entry, revisitCount: (entry.revisitCount || 0) + 1 }
      }
      return { ...prev, currentIndex: index, answers: { ...prev.answers, [qid]: newEntry } }
    })
  }

  function toggleTimerHidden() {
    setState((prev) => ({ ...prev, timer: { ...prev.timer, hidden: !prev.timer.hidden } }))
  }

  function submitExam() {
    setState((prev) => ({
      ...prev,
      phase: 'report',
      report: { ...prev.report, submittedAt: Date.now(), drawerQid: null },
    }))
  }

  function saveAndExit() {
    setState((prev) => ({ ...prev, phase: 'onboarding' }))
  }

  function openDrawer(qid) {
    setState((prev) => {
      const remediating = prev.report.remediating || {}
      return {
        ...prev,
        report: { ...prev.report, drawerQid: qid, remediating: { ...remediating, [qid]: remediating[qid] || 0 } },
      }
    })
  }

  function closeDrawer() {
    setState((prev) => ({ ...prev, report: { ...prev.report, drawerQid: null } }))
  }

  function restart() {
    clearState()
    setCustomBank(null)
    lastTickRef.current = Date.now()
    setState({ ...DEFAULT_STATE })
  }

  const actions = {
    selectOption,
    toggleEliminate,
    toggleMark,
    goTo,
    toggleTimerHidden,
    submitExam,
    saveAndExit,
  }

  const pathname = typeof window !== 'undefined' ? window.location.pathname : ''
  if (/\/admin\/?$/.test(pathname)) {
    return <AdminView />
  }

  if (state.phase === 'exam') {
    return <ExamView state={state} actions={actions} />
  }

  if (state.phase === 'report') {
    return (
      <ReportView
        state={state}
        onOpenDrawer={openDrawer}
        onCloseDrawer={closeDrawer}
        onRestart={restart}
      />
    )
  }

  return (
    <Onboarding
      onStart={startExam}
      onImport={handleImport}
      hasInProgress={hasInProgress}
      onResume={resume}
    />
  )
}
