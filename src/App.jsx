import { useEffect, useRef, useState } from 'react'
import {
  loadState,
  saveState,
  clearState,
  applyTick,
  makeAnswerEntry,
  DEFAULT_STATE,
  loadLastReport,
  saveLastReport,
} from './lib/store'
import { getDefaultBank, normalizeImportedQuestions, normalizeQuestion } from './data/questions'
import { fetchBank } from './lib/api'
import Onboarding from './components/Onboarding'
import ExamView from './components/ExamView'
import ReportView from './components/ReportView'
import AdminView from './components/AdminView'

export default function App() {
  const [state, setState] = useState(() => loadState())
  const [customBank, setCustomBank] = useState(null)
  const [archive, setArchive] = useState(() => loadLastReport())

  const stateRef = useRef(state)
  stateRef.current = state
  const lastTickRef = useRef(Date.now())
  const archiveRef = useRef(archive)

  // Persist every change to localStorage (100% retention across refresh).
  useEffect(() => {
    saveState(state)
  }, [state])

  // Keep a copy of the most recent submitted report so it can be reviewed later.
  useEffect(() => {
    archiveRef.current = archive
  }, [archive])

  useEffect(() => {
    if (state.phase !== 'report' || !state.report.submittedAt) return
    const a = archiveRef.current
    if (a && a.report && a.report.submittedAt === state.report.submittedAt) return
    const snap = {
      student: state.student,
      mode: state.mode,
      questions: state.questions,
      answers: state.answers,
      report: {
        submittedAt: state.report.submittedAt,
        remediating: { ...(state.report.remediating || {}) },
        drawerQid: null,
      },
      submittedAt: state.report.submittedAt,
    }
    saveLastReport(snap)
    archiveRef.current = snap
    setArchive(snap)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.report.submittedAt])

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
      let newEntry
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

  function viewArchive() {
    if (!archive) return
    lastTickRef.current = Date.now()
    setState({
      ...DEFAULT_STATE,
      phase: 'report',
      student: archive.student || DEFAULT_STATE.student,
      mode: archive.mode || 'standard15',
      questions: archive.questions || [],
      answers: archive.answers || {},
      report: { ...DEFAULT_STATE.report, ...(archive.report || {}), drawerQid: null },
    })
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
    return <ReportView state={state} onOpenDrawer={openDrawer} onCloseDrawer={closeDrawer} onRestart={restart} />
  }

  return (
    <Onboarding
      onStart={startExam}
      onImport={handleImport}
      hasInProgress={hasInProgress}
      onResume={resume}
      hasArchive={!!archive}
      onViewArchive={viewArchive}
    />
  )
}
