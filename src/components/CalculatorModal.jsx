import { useState } from 'react'
import { X, Delete } from 'lucide-react'
import MathText from './MathText'

function tokenize(expr) {
  const t = []
  let i = 0
  while (i < expr.length) {
    const c = expr[i]
    if (/\s/.test(c)) { i++; continue }
    if (/[0-9.]/.test(c)) {
      let n = ''
      while (i < expr.length && /[0-9.]/.test(expr[i])) n += expr[i++]
      t.push({ type: 'num', value: parseFloat(n) })
      continue
    }
    if (c === '-' && (t.length === 0 || (t[t.length - 1].type === 'op' && t[t.length - 1].value !== ')'))) {
      t.push({ type: 'num', value: -1 }); t.push({ type: 'op', value: '*' }); i++; continue
    }
    if ('+-*/()'.includes(c)) { t.push({ type: 'op', value: c }); i++; continue }
    i++
  }
  return t
}

function evaluate(expr) {
  const tokens = tokenize(expr)
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2 }
  const out = []
  const ops = []
  for (const tk of tokens) {
    if (tk.type === 'num') out.push(tk.value)
    else if (tk.value === '(') ops.push(tk.value)
    else if (tk.value === ')') { while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop()); ops.pop() }
    else {
      while (ops.length && ops[ops.length - 1] !== '(' && prec[ops[ops.length - 1]] >= prec[tk.value]) out.push(ops.pop())
      ops.push(tk.value)
    }
  }
  while (ops.length) out.push(ops.pop())
  const st = []
  for (const tk of out) {
    if (typeof tk === 'number') st.push(tk)
    else {
      const b = st.pop(); const a = st.pop()
      if (tk === '+') st.push(a + b)
      else if (tk === '-') st.push(a - b)
      else if (tk === '*') st.push(a * b)
      else if (tk === '/') st.push(b === 0 ? NaN : a / b)
    }
  }
  const r = st[0]
  return r === undefined || Number.isNaN(r) ? 'Error' : String(Math.round(r * 1e10) / 1e10)
}

const KEYS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']
const map = (k) => (k === '×' ? '*' : k === '÷' ? '/' : k === '−' ? '-' : k === '⌫' ? 'backspace' : k)

const FORMULAS = [
  ['圆面积', 'A = \\pi r^2'], ['圆周长', 'C = 2\\pi r'], ['矩形面积', 'A = l w'],
  ['三角形面积', 'A = \\tfrac{1}{2} b h'], ['圆柱体积', 'V = \\pi r^2 h'], ['圆锥体积', 'V = \\tfrac{1}{3}\\pi r^2 h'],
  ['球体积', 'V = \\tfrac{4}{3}\\pi r^3'], ['勾股定理', 'a^2 + b^2 = c^2'], ['30°-60°-90°', 'x : x\\sqrt{3} : 2x'],
  ['45°-45°-90°', 'x : x : x\\sqrt{2}'], ['斜率公式', 'm = \\dfrac{y_2 - y_1}{x_2 - x_1}'],
  ['距离公式', 'd = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}'],
  ['中点公式', 'M = \\left(\\dfrac{x_1+x_2}{2},\\ \\dfrac{y_1+y_2}{2}\\right)'],
  ['二次公式', 'x = \\dfrac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'],
  ['指数法则', 'x^a \\cdot x^b = x^{a+b},\\quad \\dfrac{x^a}{x^b} = x^{a-b}'],
  ['百分比变化', '\\text{new} = \\text{original} \\times (1 \\pm r)'],
]

export default function CalculatorModal({ open, onClose }) {
  const [expr, setExpr] = useState('')
  const [tab, setTab] = useState('calc')
  if (!open) return null
  function press(k) {
    const key = map(k)
    if (key === 'C') return setExpr('')
    if (key === 'backspace') return setExpr((e) => e.slice(0, -1))
    if (key === '=') return setExpr((e) => (e ? evaluate(e) : ''))
    setExpr((e) => e + key)
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="flex gap-1">
            {['calc', 'formula'].map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={'rounded-lg px-3 py-1.5 text-sm font-medium ' + (tab === t ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100')}>
                {t === 'calc' ? 'Calculator' : '公式表'}
              </button>
            ))}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="max-h-[calc(85vh-3.5rem)] overflow-auto">
          {tab === 'calc' ? (
            <div className="mx-auto max-w-xs p-4">
              <div className="min-h-[3rem] rounded-lg bg-slate-50 px-3 py-2 text-right text-2xl font-medium text-slate-800">{expr || '0'}</div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {KEYS.map((k) => (
                  <button key={k} onClick={() => press(k)}
                    className={'h-12 rounded-lg text-base font-medium ' + (k === '=' ? 'bg-blue-600 text-white hover:bg-blue-700' : k === 'C' ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}>
                    {k === '⌫' ? <Delete size={18} className="mx-auto" /> : k}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 p-5 sm:grid-cols-2">
              {FORMULAS.map(([name, tex]) => (
                <div key={name} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="text-xs font-medium text-slate-500">{name}</div>
                  <div className="mt-1 text-sm text-slate-800"><MathText text={`$$${tex}$$`} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
