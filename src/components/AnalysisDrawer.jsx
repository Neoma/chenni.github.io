import { X, CheckCircle2, XCircle } from 'lucide-react'
import MathText from './MathText'

const LETTERS = ['A', 'B', 'C', 'D']

export default function AnalysisDrawer({ question, row, open, onClose }) {
  if (!open || !question || !row) return null

  const selected = row.final

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">逐项干扰项解析</h3>
            <p className="text-xs text-slate-500">
              第 {row.number} 题 · {question.section} · {question.topic || '—'}
              {question.subtopic ? ' / ' + question.subtopic : ''}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-auto px-5 py-4">
          {/* Correct & student answer summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-green-200 bg-green-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
                <CheckCircle2 size={14} /> 正确答案
              </div>
              <div className="mt-1 text-sm text-slate-800">
                <span className="font-bold">{question.correct}</span>.{' '}
                <MathText text={question.options[question.correct]} />
              </div>
            </div>
            <div
              className={
                'rounded-lg border p-3 ' +
                (row.isCorrect ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50')
              }
            >
              <div
                className={
                  'flex items-center gap-1.5 text-xs font-semibold ' +
                  (row.isCorrect ? 'text-green-700' : 'text-red-700')
                }
              >
                {row.isCorrect ? <CheckCircle2 size={14} /> : <XCircle size={14} />} 学生选择
                {row.isCorrect ? '' : '（错选）'}
              </div>
              <div className="mt-1 text-sm text-slate-800">
                {row.answered ? (
                  <>
                    <span className="font-bold">{selected}</span>.{' '}
                    <MathText text={question.options[selected]} />
                  </>
                ) : (
                  <span className="text-slate-400">未作答</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 text-sm font-medium text-slate-700">题干</div>
            <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 stem-text">
              <MathText text={question.stem} />
            </div>
          </div>

          {/* Distractor analysis */}
          <div className="mt-4">
            <div className="mb-2 text-sm font-medium text-slate-700">A / B / C / D 逐项错因拆解</div>
            <div className="space-y-2">
              {LETTERS.map((l) => {
                const text = question.distractor_analysis?.[l]
                const isCorrect = l === question.correct
                const isChosen = l === selected
                return (
                  <div
                    key={l}
                    className={
                      'rounded-lg border p-3 ' +
                      (isCorrect
                        ? 'border-green-300 bg-green-50'
                        : isChosen
                          ? 'border-red-300 bg-red-50'
                          : 'border-slate-200 bg-white')
                    }
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ' +
                          (isCorrect
                            ? 'bg-green-600 text-white'
                            : isChosen
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-200 text-slate-600')
                        }
                      >
                        {l}
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        {question.options[l] !== '' ? <MathText text={question.options[l]} /> : ''}
                      </span>
                      {isCorrect && <span className="text-xs font-medium text-green-600">正确答案</span>}
                      {isChosen && !isCorrect && <span className="text-xs font-medium text-red-600">学生错选</span>}
                    </div>
                    {text ? (
                      <div className="mt-2 text-sm leading-relaxed text-slate-600">
                        <MathText text={text} />
                      </div>
                    ) : (
                      <div className="mt-1 text-xs text-slate-400">（本题无该选项错因说明）</div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
