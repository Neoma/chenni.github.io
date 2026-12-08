import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Download,
  RotateCcw,
  Save,
  X,
  Database,
  Search,
} from 'lucide-react'
import { api } from '../lib/api'

const LETTERS = ['A', 'B', 'C', 'D']

function emptyQuestion() {
  return {
    question_id: '',
    section: 'Reading and Writing',
    topic: '',
    subtopic: '',
    difficulty: 'Easy',
    passage: '',
    stem: '',
    options: { A: '', B: '', C: '', D: '' },
    correct_answer: 'A',
    distractor_analysis: { A: '', B: '', C: '', D: '' },
  }
}

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div
      className={
        'fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg ' +
        (toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900')
      }
    >
      {toast.message}
    </div>
  )
}

export default function AdminView() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [editing, setEditing] = useState(null) // question object or null
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)

  function notify(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 2600)
  }

  async function load() {
    setLoading(true)
    setError('')
    try {
      const list = await api.listQuestions()
      setQuestions(list)
    } catch (e) {
      setError('无法连接后端 API：' + e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const k = search.trim().toLowerCase()
    if (!k) return questions
    return questions.filter((q) =>
      [q.question_id, q.topic, q.subtopic, q.stem, q.section, q.difficulty]
        .join(' ')
        .toLowerCase()
        .includes(k)
    )
  }, [questions, search])

  function openCreate() {
    setEditing({ ...emptyQuestion(), __isNew: true })
    setShowForm(true)
  }
  function openEdit(q) {
    setEditing(JSON.parse(JSON.stringify(q)))
    setShowForm(true)
  }

  async function handleSave() {
    if (!editing) return
    setBusy(true)
    try {
      const payload = {
        ...editing,
        question_id: editing.question_id.trim() || undefined,
      }
      if (editing.__isNew) {
        await api.createQuestion(payload)
        notify('已新增题目')
      } else {
        await api.updateQuestion(editing.question_id, payload)
        notify('已保存修改')
      }
      setShowForm(false)
      setEditing(null)
      await load()
    } catch (e) {
      notify('保存失败：' + e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(q) {
    if (!window.confirm(`确认删除题目 ${q.question_id} ？此操作不可撤销。`)) return
    try {
      await api.deleteQuestion(q.question_id)
      notify('已删除该题')
      await load()
    } catch (e) {
      notify('删除失败：' + e.message, 'error')
    }
  }

  async function handleReset() {
    if (!window.confirm('确认将题库重置为内置 15 道主测题？当前自定义题目将被覆盖。')) return
    try {
      await api.resetQuestions()
      notify('已重置为内置题库')
      await load()
    } catch (e) {
      notify('重置失败：' + e.message, 'error')
    }
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify({ questions }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'question-bank.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function handleImportFile(e) {
    const file = e.target.files && e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const payload = JSON.parse(reader.result)
        const arr = Array.isArray(payload) ? payload : payload.questions
        if (!Array.isArray(arr) || !arr.length) throw new Error('未找到 questions 数组')
        if (!window.confirm(`将用该文件中的 ${arr.length} 道题覆盖当前题库，确认？`)) return
        await api.importQuestions(arr)
        notify(`已导入 ${arr.length} 道题`)
        await load()
      } catch (err) {
        notify('导入失败：' + err.message, 'error')
      }
    }
    reader.readAsText(file, 'utf-8')
    e.target.value = ''
  }

  return (
    <div className="min-h-full bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft size={15} /> 返回首页
            </a>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Database size={18} className="text-blue-600" /> 教师端 · 题库管理
              </h1>
              <p className="text-xs text-slate-500">后端题库增删改查（共 {questions.length} 题）</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={15} /> 新增题目
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Upload size={15} /> 导入 JSON
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
            </label>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download size={15} /> 导出 JSON
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100"
            >
              <RotateCcw size={15} /> 重置内置题库
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索题号 / 主题 / 题干…"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <th className="px-3 py-3">题号</th>
                  <th className="px-3 py-3">Section</th>
                  <th className="px-3 py-3">Domain / Skill</th>
                  <th className="px-3 py-3">难度</th>
                  <th className="px-3 py-3">答案</th>
                  <th className="px-3 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                      加载中…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                      暂无题目，点击「新增题目」或「导入 JSON」。
                    </td>
                  </tr>
                ) : (
                  filtered.map((q) => (
                    <tr key={q.question_id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-3 font-medium text-slate-800">{q.question_id}</td>
                      <td className="px-3 py-3 text-slate-600">{q.section}</td>
                      <td className="px-3 py-3">
                        <div className="text-slate-700">{q.topic || '—'}</div>
                        <div className="text-xs text-slate-400">{q.subtopic}</div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{q.difficulty || '—'}</td>
                      <td className="px-3 py-3 font-semibold text-green-600">{q.correct_answer}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(q)}
                            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil size={13} /> 编辑
                          </button>
                          <button
                            onClick={() => handleDelete(q)}
                            className="flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={13} /> 删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {showForm && editing && (
        <QuestionForm
          value={editing}
          busy={busy}
          onChange={setEditing}
          onCancel={() => {
            setShowForm(false)
            setEditing(null)
          }}
          onSave={handleSave}
        />
      )}

      <Toast toast={toast} />
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  )
}

const inputCls =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

function QuestionForm({ value, onChange, onCancel, onSave, busy }) {
  function set(key, v) {
    onChange({ ...value, [key]: v })
  }
  function setOption(letter, v) {
    onChange({ ...value, options: { ...value.options, [letter]: v } })
  }
  function setDistractor(letter, v) {
    onChange({ ...value, distractor_analysis: { ...value.distractor_analysis, [letter]: v } })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4" onClick={onCancel}>
      <div
        className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="text-base font-semibold text-slate-900">{value.__isNew ? '新增题目' : '编辑题目'}</h3>
          <button onClick={onCancel} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="grid max-h-[70vh] grid-cols-1 gap-3 overflow-auto px-5 py-4 sm:grid-cols-2">
          <Field label="题号 (question_id)">
            <input
              className={inputCls}
              value={value.question_id || ''}
              placeholder="留空自动生成"
              onChange={(e) => set('question_id', e.target.value)}
            />
          </Field>
          <Field label="难度">
            <select className={inputCls} value={value.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </Field>
          <Field label="Section">
            <select className={inputCls} value={value.section} onChange={(e) => set('section', e.target.value)}>
              <option>Reading and Writing</option>
              <option>Math</option>
            </select>
          </Field>
          <Field label="主题 (Domain/topic)">
            <input className={inputCls} value={value.topic} onChange={(e) => set('topic', e.target.value)} />
          </Field>
          <Field label="子技能 (Skill/subtopic)">
            <input className={inputCls} value={value.subtopic} onChange={(e) => set('subtopic', e.target.value)} />
          </Field>
          <Field label="正确答案">
            <select className={inputCls} value={value.correct_answer} onChange={(e) => set('correct_answer', e.target.value)}>
              {LETTERS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>

          <div className="sm:col-span-2">
            <Field label="阅读材料 (passage，可空)">
              <textarea
                className={inputCls + ' min-h-[80px]'}
                value={value.passage}
                onChange={(e) => set('passage', e.target.value)}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="题干 (stem，支持 $...$ 公式)">
              <textarea
                className={inputCls + ' min-h-[70px]'}
                value={value.stem}
                onChange={(e) => set('stem', e.target.value)}
              />
            </Field>
          </div>

          {LETTERS.map((l) => (
            <Field key={l} label={`选项 ${l}`}>
              <input className={inputCls} value={value.options[l]} onChange={(e) => setOption(l, e.target.value)} />
            </Field>
          ))}

          <div className="sm:col-span-2 text-xs font-medium text-slate-500">逐项干扰项解析（可空）</div>
          {LETTERS.map((l) => (
            <div key={l} className="sm:col-span-2">
              <Field label={`${l} 错因解析`}>
                <textarea
                  className={inputCls + ' min-h-[52px]'}
                  value={value.distractor_analysis[l] || ''}
                  onChange={(e) => setDistractor(l, e.target.value)}
                />
              </Field>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            取消
          </button>
          <button
            onClick={onSave}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save size={15} /> 保存
          </button>
        </div>
      </div>
    </div>
  )
}
