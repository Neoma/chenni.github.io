import { useState } from 'react'
import { X, Delete } from 'lucide-react'
import MathText from './MathText'

// --- Safe arithmetic expression evaluator (no eval) ---
function tokenize(expr) {
  const tokens = []
  let i = 0
  while (i < expr.length) {
    const c = expr[i]
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (/[0-9.]/.test(c)) {
      let num = ''
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i]
        i++
      }
      tokens.push({ type: 'num', value: parseFloat(num) })
      continue
    }
    if (c === '-' && (tokens.length === 0 || (tokens[tokens.length - 1].type === 'op' && tokens[tokens.length - 1].value !== ')'))) {
      tokens.push({ type: 'num', value: -1 })
      tokens.push({ type: 'op', value: '*' })
      i++
      continue
    }
    if ('+-*/()'.includes(c)) {
      tokens.push({ type: 'op', value: c })
      i++
      continue
    }
    i++
  }
  return tokens
}

function evaluate(expr) {
  const tokens = tokenize(expr)
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2 }
  const output = []
  const ops = []
  for (const t of tokens) {
    if (t.type === 'num') {
      output.push(t.value)
    } else if (t.value === '(') {
      ops.push(t.value)
    } else if (t.value === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') output.push(ops.pop())
      ops.pop()
    } else {
      while (ops.length && ops[ops.length - 1] !== '(' && prec[ops[ops.length - 1]] >= prec[t.value]) {
        output.push(ops.pop())
      }
      ops.push(t.value)
    }
  }
  while (ops.length) output.push(ops.pop())

  const stack = []
  for (const t of output) {
    if (typeof t === 'number') {
      stack.push(t)
    } else {
      const b = stack.pop()
      const a = stack.pop()
      if (t === '+') stack.push(a + b)
      else if (t === '-') stack.push(a - b)
      else if (t === '*') stack.push(a * b)
      else if (t === '/') stack.push(b === 0 ? NaN : a / b)
    }
  }
  const result = stack[0]
  if (result === undefined || Number.isNaN(result)) return 'Error'
  return String(Math.round(result * 1e10) / 1e10)
}

const KEYS = [
  'C', '(', ')', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '−',
  '1', '2', '3', '+',
  '0', '.', '⌫', '=',
]

function keyToExpr(key) {
  if (key === '×') return '*'
  if (key === '÷') return '/'
  if (key === '−') return '-'
  if (key === '⌫') return 'backspace'
  return key
}

const FORMULAS = [
  { name: '圆面积', tex: 'A = \\pi r^2' },
  { name: '圆周长', tex: 'C = 2\\pi r' },
  { name: '矩形面积', tex: 'A = l w' },
  { name: '三角形面积', tex: 'A = \\tfrac{1}{2} b h' },
  { name: '圆柱体积', tex: 'V = \\pi r^2 h' },
  { name: '圆锥体积', tex: 'V = \\tfrac{1}{3}\\pi r^2 h' },
  { name: '球体积', tex: 'V = \\tfrac{4}{3}\\pi r^3' },
  { name: '勾股定理', tex: 'a^2 + b^2 = c^2' },
  { name: '30°-60°-90°', tex: 'x : x\\sqrt{3} : 2x' },
  { name: '45°-45°-90°', tex: 'x : x : x\\sqrt{2}' },
  { name: '斜率公式', tex: 'm = \\dfrac{y_2 - y_1}{x_2 - x_1}' },
  { name: '距离公式', tex: 'd = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}' },
  { name: '中点公式', tex: 'M = \\left(\\dfrac{x_1+x_2}{2},\\ \\dfrac{y_1+y_2}{2}\\right)' },
  { name: '二次公式', tex: 'x = \\dfrac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { name: '指数法则', tex: 'x^a \\cdot x^b = x^{a+b},\\quad \\dfrac{x^a}{x^b} = x^{a-b}' },
  { name: '百分比变化', tex: '\\text{new} = \\text{original} \\times (1 \\pm r)' },
]

export default function CalculatorModal({ open, onClose }) {
  const [expr, setExpr] = useState('')
  const [tab, setTab] = useState('calc')

  if (!open) return null

  function press(key) {
    const k = keyToExpr(key)
    if (k === 'C') return setExpr('')
    if (k === 'backspace') return setExpr((e) => e.slice(0, -1))
    if (k === '=') return setExpr((e) => (e ? evaluate(e) : ''))
    setExpr((e) => e + k)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="flex gap-1">
            <TabButton active={tab === 'calc'} onClick={() => setTab('calc')}>
              Calculator
            </TabButton>
            <TabButton active={tab === 'formula'} onClick={() => setTab('formula')}>
              公式表
            </TabButton>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[calc(85vh-3.5rem)] overflow-auto">
          {tab === 'calc' ? (
            <div className="mx-auto max-w-xs p-4">
              <div className="min-h-[3rem] rounded-lg bg-slate-50 px-3 py-2 text-right text-2xl font-medium text-slate-800">
                {expr || '0'}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {KEYS.map((key) => {
                  const isEq = key === '='
                  const isC = key === 'C'
                  return (
                    <button
                      key={key}
                      onClick={() => press(key)}
                      className={
                        'h-12 rounded-lg text-base font-medium transition ' +
                        (isEq
                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                          : isC
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200')
                      }
                    >
                      {key === '⌫' ? <Delete size={18} className="mx-auto" /> : key}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 p-5 sm:grid-cols-2">
              {FORMULAS.map((f) => (
                <div key={f.name} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="text-xs font-medium text-slate-500">{f.name}</div>
                  <div className="mt-1 text-sm text-slate-800">
                    <MathText text={`$$${f.tex}$$`} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={
        'rounded-lg px-3 py-1.5 text-sm font-medium transition ' +
        (active ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100')
      }
    >
      {children}
    </button>
  )
}
