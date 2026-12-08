import { useState } from 'react'
import {
  Eye,
  EyeOff,
  Calculator,
  BookOpen,
  LogOut,
  Flag,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Check,
} from 'lucide-react'
import MathText from './MathText'
import CalculatorModal from './CalculatorModal'
import QuestionGridModal from './QuestionGridModal'
import { formatClock } from '../lib/report'

const LETTERS = ['A', 'B', 'C', 'D']

function OptionRow({ letter, text, selected, eliminated, onSelect, onEliminate }) {
  const isEliminated = eliminated.includes(letter)
  return (
    <div
      className={
        'flex items-stretch rounded-xl border transition ' +
        (selected
          ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
          : 'border-slate-200 bg-white hover:border-slate-300')
      }
    >
      <button
        onClick={onSelect}
        className="flex flex-1 items-center gap-3 px-4 py-3 text-left"
      >
        <span
          className={
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ' +
            (selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600')
          }
        >
          {letter}
        </span>
        <span
          className={
            'text-[15px] leading-relaxed text-slate-800 ' +
            (isEliminated ? 'text-slate-400 line-through' : '')
          }
        >
          <MathText text={text} />
        </span>
      </button>
      <button
        onClick={onEliminate}
        title={isEliminated ? '恢复选项' : '划除该选项（ABC）'}
        className={
          'flex w-14 shrink-0 items-center justify-center border-l text-xs font-bold transition ' +
          (isEliminated
            ? 'border-slate-200 bg-slate-200 text-slate-500'
            : 'border-slate-100 text-slate-400 hover:bg-slate-100 hover:text-slate-600')
        }
      >
        {isEliminated ? '恢复' : 'ABC'}
      </button>
    </div>
  )
}

const EMPTY_ENTRY = { selected: null, history: [], eliminated: [], marked: false }

export default function ExamView({ state, actions }) {
  const q = state.questions[state.currentIndex]
  const entry = state.answers[q.id] || EMPTY_ENTRY
  const isRW = q.section !== 'Math'
  const isLast = state.currentIndex === state.questions.length - 1
  const [showGrid, setShowGrid] = useState(false)
  const [showCalc, setShowCalc] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)

  const answeredCount = Object.values(state.answers).filter((a) => a.selected).length

  return (
    <div className="flex h-full flex-col bg-slate-50">
      {/* Top toolbar */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
            {q.section}
          </span>
          <span className="text-sm text-slate-500">
            第 {state.currentIndex + 1} / {state.questions.length} 题
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={actions.toggleTimerHidden}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            title={state.timer.hidden ? '显示倒计时' : '隐藏倒计时'}
          >
            {state.timer.hidden ? (
              <>
                <EyeOff size={15} />
                <span className="text-slate-400">--:--</span>
              </>
            ) : (
              <>
                <Eye size={15} />
                <span
                  className={
                    'tabular-nums ' + (state.timer.remainingSec <= 60 ? 'text-red-600' : '')
                  }
                >
                  {formatClock(state.timer.remainingSec)}
                </span>
              </>
            )}
          </button>

          <button
            onClick={() => setShowCalc((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Calculator size={15} /> Calculator & 公式表
          </button>

          <button
            onClick={() => setConfirmExit(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut size={15} /> 保存并退出
          </button>
        </div>
      </header>

      {/* Main answer area (anti-squeeze layout) */}
      <main className="flex-1 overflow-auto px-4 py-6 sm:px-6">
        {isRW ? (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 md:grid-cols-2">
            {/* Left: reading material */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Reading
              </div>
              <div className="passage-text text-slate-800">{q.passage}</div>
            </section>

            {/* Right: stem + options */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="stem-text text-[16px] text-slate-800">
                <MathText text={q.stem} />
              </div>

              <div className="mt-5">
                <button
                  onClick={actions.toggleMark}
                  className={
                    'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition ' +
                    (entry.marked
                      ? 'border-blue-400 bg-blue-50 text-blue-700'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50')
                  }
                >
                  <Flag size={15} fill={entry.marked ? 'currentColor' : 'none'} />
                  {entry.marked ? '已标记（Mark for Review）' : 'Mark for Review'}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {LETTERS.map((l) => (
                  <OptionRow
                    key={l}
                    letter={l}
                    text={q.options[l]}
                    selected={entry.selected === l}
                    eliminated={entry.eliminated}
                    onSelect={() => actions.selectOption(l)}
                    onEliminate={() => actions.toggleEliminate(l)}
                  />
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl">
            <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Math
              </div>
              <div className="stem-text text-[17px] text-slate-800">
                <MathText text={q.stem} />
              </div>

              <div className="mt-6">
                <button
                  onClick={actions.toggleMark}
                  className={
                    'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition ' +
                    (entry.marked
                      ? 'border-blue-400 bg-blue-50 text-blue-700'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50')
                  }
                >
                  <Flag size={15} fill={entry.marked ? 'currentColor' : 'none'} />
                  {entry.marked ? '已标记（Mark for Review）' : 'Mark for Review'}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {LETTERS.map((l) => (
                  <OptionRow
                    key={l}
                    letter={l}
                    text={q.options[l]}
                    selected={entry.selected === l}
                    eliminated={entry.eliminated}
                    onSelect={() => actions.selectOption(l)}
                    onEliminate={() => actions.toggleEliminate(l)}
                  />
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Bottom navigation */}
      <footer className="border-t border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <button
            onClick={() => setShowGrid(true)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LayoutGrid size={16} /> 题目导航
          </button>

          <div className="text-xs text-slate-400">
            已作答 {answeredCount} / {state.questions.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => actions.goTo(state.currentIndex - 1)}
              disabled={state.currentIndex === 0}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={16} /> 上一题
            </button>

            {isLast ? (
              <button
                onClick={() => setConfirmSubmit(true)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Check size={16} /> 提交本模块
              </button>
            ) : (
              <button
                onClick={() => actions.goTo(state.currentIndex + 1)}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                下一题 <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Modals */}
      <QuestionGridModal
        open={showGrid}
        onClose={() => setShowGrid(false)}
        questions={state.questions}
        answers={state.answers}
        currentIndex={state.currentIndex}
        onGo={(i) => {
          actions.goTo(i)
          setShowGrid(false)
        }}
      />

      <CalculatorModal open={showCalc} onClose={() => setShowCalc(false)} />

      {/* Save & exit confirm */}
      {confirmExit && (
        <ConfirmDialog
          title="保存并退出？"
          body="当前进度、计时器与埋点数据已自动保存到本地。退出后可在首页继续上次测评。"
          confirmText="保存并退出"
          onCancel={() => setConfirmExit(false)}
          onConfirm={() => {
            setConfirmExit(false)
            actions.saveAndExit()
          }}
        />
      )}

      {/* Submit confirm */}
      {confirmSubmit && (
        <ConfirmDialog
          title="确认提交本模块？"
          body="提交后将进入过程行为审计看板，无法再修改答案。"
          confirmText="确认提交"
          onCancel={() => setConfirmSubmit(false)}
          onConfirm={() => {
            setConfirmSubmit(false)
            actions.submitExam()
          }}
        />
      )}
    </div>
  )
}

function ConfirmDialog({ title, body, confirmText, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onCancel}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
