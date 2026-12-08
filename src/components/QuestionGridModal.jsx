import { X, Flag } from 'lucide-react'

function cellState(qid, answers) {
  const a = answers[qid]
  const answered = !!a?.selected
  const marked = !!a?.marked
  return { answered, marked }
}

export default function QuestionGridModal({ open, onClose, questions, answers, currentIndex, onGo }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">题目导航</h3>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-blue-600" /> 已作答
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-slate-300 bg-white" /> 未作答
          </span>
          <span className="flex items-center gap-1.5">
            <Flag size={12} className="text-blue-500" /> 已标记
          </span>
        </div>

        <div className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-7">
          {questions.map((q, i) => {
            const { answered, marked } = cellState(q.id, answers)
            const isCurrent = i === currentIndex
            return (
              <button
                key={q.id}
                onClick={() => onGo(i)}
                className={
                  'relative flex h-11 items-center justify-center rounded-lg text-sm font-semibold transition ' +
                  (isCurrent
                    ? 'ring-2 ring-blue-400 ring-offset-1'
                    : '') +
                  ' ' +
                  (answered ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
                }
              >
                {i + 1}
                {marked && (
                  <Flag
                    size={11}
                    className={
                      'absolute -right-1 -top-1 ' + (answered ? 'text-white' : 'text-blue-500')
                    }
                    fill="currentColor"
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
