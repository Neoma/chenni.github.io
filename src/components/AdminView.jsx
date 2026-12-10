import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, Plus, Pencil, Trash2, Upload, Download, RotateCcw, Save, X, Database, Search, Users,
  AlertTriangle, MessageSquarePlus, Stethoscope, BookOpen, CheckCircle2, XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import MathText from './MathText'

const LETTERS = ['A', 'B', 'C', 'D']
const TAGS = ['词汇障碍', '长难句切分失败', '语法规则盲区', '审题漏看条件', '过度推断/脑补', '计算粗心', '配速/时间管理问题']

function emptyQuestion() {
  return {
    question_id: '', section: 'Reading and Writing', topic: '', subtopic: '', difficulty: 'Easy',
    passage: '', stem: '', options: { A: '', B: '', C: '', D: '' }, correct_answer: 'A',
    distractor_analysis: { A: '', B: '', C: '', D: '' }, parallel_variant: null,
  }
}

function Toast({ toast }) {
  if (!toast) return null
  return <div className={'fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg ' + (toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900')}>{toast.message}</div>
}

export default function AdminView() {
  const [tab, setTab] = useState('diagnose')
  return (
    <div className="min-h-full bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"><ArrowLeft size={15} /> 返回首页</a>
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Database size={18} className="text-blue-600" /> 教师端工作台</h1>
          </div>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            <button onClick={() => setTab('diagnose')} className={'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ' + (tab === 'diagnose' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
              <Stethoscope size={15} /> 学生诊断与追问工作台
            </button>
            <button onClick={() => setTab('bank')} className={'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ' + (tab === 'bank' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
              <BookOpen size={15} /> 题库与平行变体管理
            </button>
          </div>
        </div>
      </header>
      {tab === 'diagnose' ? <DiagnoseTab /> : <BankTab />}
    </div>
  )
}

/* ----------------------------- Tab 1: 诊断与追问 ----------------------------- */

function DiagnoseTab() {
  const [list, setList] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load(keepId) {
    setLoading(true)
    setError('')
    try {
      const subs = await api.listSubmissions()
      setList(subs)
      const id = keepId || selectedId || (subs[0] && subs[0].submission_id)
      setSelectedId(id)
    } catch (e) {
      setError('无法连接后端：' + e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const selected = list.find((s) => s.submission_id === selectedId) || null

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {error && <div className="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><Users size={15} /> 学生提交记录 ({list.length})</h2>
            <button onClick={() => load()} className="text-xs text-blue-600 hover:underline">刷新</button>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            {loading ? <div className="p-4 text-sm text-slate-400">加载中…</div> : list.length === 0 ? <div className="p-4 text-sm text-slate-400">暂无提交记录</div> : list.map((s) => {
              const active = s.submission_id === selectedId
              return (
                <button key={s.submission_id} onClick={() => setSelectedId(s.submission_id)}
                  className={'block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ' + (active ? 'bg-blue-50' : '')}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">{s.student?.name || '未命名'} · {s.student?.testNumber}</span>
                    <span className={'rounded-full px-1.5 py-0.5 text-[10px] font-semibold ' + (s.status === 'followed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')}>{s.status === 'followed' ? '已追问' : '待追问'}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span>{new Date(s.submitted_at).toLocaleString('zh-CN')}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{s.test_type === 'variant' ? '变体巩固' : s.mode === 'quick10' ? '快速10题' : '标准15题'}</span>
                    <span className="text-slate-600">正确率 {Math.round((s.summary?.accuracy || 0) * 100)}%</span>
                    {s.summary?.invalid && <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-700">无效样本</span>}
                  </div>
                </button>
              )
            })}
          </div>
        </aside>

        <section>{selected ? <SubmissionDetail submission={selected} onChanged={() => load(selectedId)} /> : <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">选择左侧记录查看诊断</div>}</section>
      </div>
    </div>
  )
}

function buildWarnings(rows) {
  const out = []
  for (const r of rows || []) {
    if (!r.answered) { out.push(`第 ${r.number} 题未作答`); continue }
    if (r.testingSec < 3) out.push(`第 ${r.number} 题用时 ${r.testingSec} 秒属秒选猜题`)
    if (r.revisitCount >= 3 && r.changeType === 'right_to_wrong') out.push(`第 ${r.number} 题回看 ${r.revisitCount} 次且由对改错，疑似干扰项诱惑`)
    if (!r.isCorrect && (r.remediatingSec || 0) === 0) out.push(`第 ${r.number} 题答错但未查看解析`)
  }
  return out.slice(0, 8)
}

function SubmissionDetail({ submission, onChanged }) {
  const rows = submission.questions || []
  const warnings = buildWarnings(rows)
  const abnormalRows = rows.filter((r) => !r.isCorrect || r.testingSec < 3 || r.revisitCount >= 3 || r.changeType === 'right_to_wrong')

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-base font-semibold text-slate-900">{submission.student?.name} · {submission.student?.testNumber}</div>
            <div className="text-xs text-slate-500">{new Date(submission.submitted_at).toLocaleString('zh-CN')} · {submission.test_type === 'variant' ? '变体巩固' : submission.mode}</div>
          </div>
          <div className="flex gap-2 text-sm">
            <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700">正确率 {Math.round((submission.summary?.accuracy || 0) * 100)}%</span>
            {submission.summary?.invalid && <span className="rounded-lg bg-red-100 px-2 py-1 font-semibold text-red-700">无效样本</span>}
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800"><AlertTriangle size={14} /> 系统行为异常预警摘要</div>
          {warnings.length ? (
            <ul className="mt-1 list-disc pl-5 text-sm text-amber-800">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          ) : <div className="mt-1 text-sm text-amber-700">未发现显著异常行为。</div>}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800">逐题过程审计明细</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500">
                <th className="px-3 py-2">题号</th>
                <th className="px-3 py-2">题干</th>
                <th className="px-3 py-2">初选→终选</th>
                <th className="px-3 py-2">改答轨迹(时间戳)</th>
                <th className="px-3 py-2 text-right">Testing</th>
                <th className="px-3 py-2 text-right">Remediating</th>
                <th className="px-3 py-2 text-right">Revisit</th>
                <th className="px-3 py-2">Mark/排除</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.questionId} className={'border-b border-slate-100 ' + (r.answered && !r.isCorrect ? 'bg-red-50/40' : '')}>
                  <td className="px-3 py-2 font-medium text-slate-800">{r.number}</td>
                  <td className="max-w-[220px] px-3 py-2 text-xs text-slate-600"><div className="line-clamp-2"><MathText text={r.stem} /></div></td>
                  <td className="px-3 py-2"><span className="font-semibold">{r.first ?? '—'}</span> → <span className={r.isCorrect ? 'font-semibold text-green-600' : 'font-semibold text-red-600'}>{r.final ?? '—'}</span></td>
                  <td className="px-3 py-2 text-xs text-slate-500">{(r.answerHistory || []).map((h) => `${h.option}@${h.ts}s`).join(' → ') || '—'}</td>
                  <td className={'px-3 py-2 text-right ' + (r.testingSec < 3 ? 'font-bold text-amber-600' : '')}>{r.testingSec}</td>
                  <td className="px-3 py-2 text-right">
                    {r.remediatingSec}
                    {r.answered && !r.isCorrect && (r.remediatingSec || 0) === 0 && <span className="ml-1 rounded bg-red-100 px-1 text-[10px] font-semibold text-red-700">未查看解析</span>}
                  </td>
                  <td className={'px-3 py-2 text-right ' + (r.revisitCount >= 3 ? 'font-bold text-purple-600' : '')}>{r.revisitCount}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{r.isMarked ? '标记 ' : ''}{(r.eliminated || []).join(',') || (r.isMarked ? '' : '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <NoteForm submission={submission} abnormalRows={abnormalRows} onSaved={onChanged} />
    </div>
  )
}

function NoteForm({ submission, abnormalRows, onSaved }) {
  const [questionRef, setQuestionRef] = useState('全卷整体诊断')
  const [tags, setTags] = useState([])
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const notes = submission.notes || []

  function toggleTag(t) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
  }

  async function save() {
    if (!text.trim() && tags.length === 0) { setToast({ message: '请至少填写批注或勾选错因标签', type: 'error' }); setTimeout(() => setToast(null), 2000); return }
    setSaving(true)
    try {
      await api.addNote(submission.submission_id, { question_ref: questionRef, tags, text: text.trim() })
      setText(''); setTags([]); setQuestionRef('全卷整体诊断')
      setToast({ message: '已保存追问批注（状态更新为已追问）' })
      setTimeout(() => setToast(null), 2200)
      onSaved && onSaved()
    } catch (e) {
      setToast({ message: '保存失败：' + e.message, type: 'error' })
      setTimeout(() => setToast(null), 2500)
    } finally { setSaving(false) }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><MessageSquarePlus size={15} /> 课后追问与督学批注</h3>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">关联题号</span>
          <select value={questionRef} onChange={(e) => setQuestionRef(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option>全卷整体诊断</option>
            {abnormalRows.map((r) => <option key={r.questionId} value={`第${r.number}题`}>{`第 ${r.number} 题（${r.domain || r.section}）`}</option>)}
          </select>
        </label>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-600">高频错因标签（多选）</span>
          <div className="flex flex-wrap gap-1.5">
            {TAGS.map((t) => {
              const on = tags.includes(t)
              return <button key={t} onClick={() => toggleTag(t)} className={'rounded-full border px-2.5 py-1 text-xs font-medium ' + (on ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}>{t}</button>
            })}
          </div>
        </div>
      </div>

      <label className="mt-3 block">
        <span className="mb-1 block text-xs font-medium text-slate-600">追问记录与下一步处方</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="记录 15 分钟诊断追问的核心发现及课后训练建议…"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
      </label>

      <div className="mt-3 flex justify-end">
        <button onClick={save} disabled={saving} className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Save size={15} /> 保存追问批注</button>
      </div>

      {notes.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold text-slate-500">历史批注（{notes.length}）</div>
          <div className="mt-2 space-y-2">
            {notes.slice().reverse().map((n) => (
              <div key={n.note_id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{n.question_ref}</span>
                  <span>{new Date(n.created_at).toLocaleString('zh-CN')}</span>
                  {(n.tags || []).map((t) => <span key={t} className="rounded-full bg-blue-100 px-1.5 py-0.5 font-medium text-blue-700">{t}</span>)}
                </div>
                {n.text && <div className="mt-1 text-slate-700">{n.text}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      <Toast toast={toast} />
    </div>
  )
}

/* ----------------------------- Tab 2: 题库管理 ----------------------------- */

function BankTab() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)

  function notify(message, type = 'success') { setToast({ message, type }); setTimeout(() => setToast(null), 2400) }

  async function load() {
    setLoading(true); setError('')
    try { setQuestions(await api.listQuestions()) } catch (e) { setError('无法连接后端 API：' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const k = search.trim().toLowerCase()
    if (!k) return questions
    return questions.filter((q) => [q.question_id, q.topic, q.subtopic, q.stem, q.section].join(' ').toLowerCase().includes(k))
  }, [questions, search])

  function openCreate() { setEditing({ ...emptyQuestion(), __isNew: true }); setShowForm(true) }
  function openEdit(q) { setEditing(JSON.parse(JSON.stringify(q))); setShowForm(true) }

  async function save() {
    if (!editing) return
    setBusy(true)
    try {
      const payload = { ...editing, question_id: editing.question_id.trim() || undefined }
      if (editing.__isNew) await api.createQuestion(payload)
      else await api.updateQuestion(editing.question_id, payload)
      notify(editing.__isNew ? '已新增题目' : '已保存修改')
      setShowForm(false); setEditing(null); await load()
    } catch (e) { notify('保存失败：' + e.message, 'error') } finally { setBusy(false) }
  }
  async function del(q) {
    if (!window.confirm(`确认删除题目 ${q.question_id} ？`)) return
    try { await api.deleteQuestion(q.question_id); notify('已删除'); await load() } catch (e) { notify('删除失败：' + e.message, 'error') }
  }
  async function reset() {
    if (!window.confirm('确认重置为内置题库（含平行变体）？')) return
    try { await api.resetQuestions(); notify('已重置'); await load() } catch (e) { notify('重置失败：' + e.message, 'error') }
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify({ questions }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'question-bank.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function importFile(e) {
    const file = e.target.files && e.target.files[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const payload = JSON.parse(reader.result); const arr = Array.isArray(payload) ? payload : payload.questions
        if (!Array.isArray(arr) || !arr.length) throw new Error('未找到 questions 数组')
        if (!window.confirm(`将用 ${arr.length} 道题覆盖当前题库，确认？`)) return
        await api.importQuestions(arr); notify(`已导入 ${arr.length} 道题`); await load()
      } catch (err) { notify('导入失败：' + err.message, 'error') }
    }
    reader.readAsText(file, 'utf-8'); e.target.value = ''
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索题号 / 主题 / 题干…" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openCreate} className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={15} /> 新增题目</button>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Upload size={15} /> 导入 JSON<input type="file" accept=".json" className="hidden" onChange={importFile} /></label>
          <button onClick={exportJson} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Download size={15} /> 导出 JSON</button>
          <button onClick={reset} className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100"><RotateCcw size={15} /> 重置内置题库</button>
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500">
                <th className="px-3 py-3">题号</th><th className="px-3 py-3">Section</th><th className="px-3 py-3">Domain / Skill</th>
                <th className="px-3 py-3">答案</th><th className="px-3 py-3">平行变体</th><th className="px-3 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-400">加载中…</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-400">暂无题目</td></tr>
                : filtered.map((q) => (
                  <tr key={q.question_id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-3 font-medium text-slate-800">{q.question_id}</td>
                    <td className="px-3 py-3 text-slate-600">{q.section}</td>
                    <td className="px-3 py-3"><div className="text-slate-700">{q.topic || '—'}</div><div className="text-xs text-slate-400">{q.subtopic}</div></td>
                    <td className="px-3 py-3 font-semibold text-green-600">{q.correct_answer}</td>
                    <td className="px-3 py-3 text-xs">{q.parallel_variant ? <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-700">已配置 {q.parallel_variant.question_id}</span> : <span className="text-slate-400">无</span>}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(q)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"><Pencil size={13} /> 编辑</button>
                        <button onClick={() => del(q)} className="flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"><Trash2 size={13} /> 删除</button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && editing && <QuestionForm value={editing} onChange={setEditing} busy={busy} onCancel={() => { setShowForm(false); setEditing(null) }} onSave={save} />}
      <Toast toast={toast} />
    </div>
  )
}

function Field({ label, children }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>{children}</label>
}
const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

function QuestionForm({ value, onChange, onCancel, onSave, busy }) {
  const [variantText, setVariantText] = useState(value.parallel_variant ? JSON.stringify(value.parallel_variant, null, 2) : '')
  const [variantErr, setVariantErr] = useState('')
  const set = (k, v) => onChange({ ...value, [k]: v })
  const setOpt = (l, v) => onChange({ ...value, options: { ...value.options, [l]: v } })
  const setDis = (l, v) => onChange({ ...value, distractor_analysis: { ...value.distractor_analysis, [l]: v } })

  function commitVariant(next) {
    setVariantText(next)
    if (!next.trim()) { setVariantErr(''); onChange({ ...value, parallel_variant: null }); return }
    try {
      const parsed = JSON.parse(next)
      setVariantErr('')
      onChange({ ...value, parallel_variant: parsed })
    } catch (e) { setVariantErr('JSON 格式错误：' + e.message) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4" onClick={onCancel}>
      <div className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="text-base font-semibold text-slate-900">{value.__isNew ? '新增题目' : '编辑题目'}</h3>
          <button onClick={onCancel} className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="grid max-h-[70vh] grid-cols-1 gap-3 overflow-auto px-5 py-4 sm:grid-cols-2">
          <Field label="题号 (question_id)"><input className={inputCls} value={value.question_id || ''} placeholder="留空自动生成" onChange={(e) => set('question_id', e.target.value)} /></Field>
          <Field label="难度"><select className={inputCls} value={value.difficulty} onChange={(e) => set('difficulty', e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></Field>
          <Field label="Section"><select className={inputCls} value={value.section} onChange={(e) => set('section', e.target.value)}><option>Reading and Writing</option><option>Math</option></select></Field>
          <Field label="正确答案"><select className={inputCls} value={value.correct_answer} onChange={(e) => set('correct_answer', e.target.value)}>{LETTERS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="主题 (Domain/topic)"><input className={inputCls} value={value.topic} onChange={(e) => set('topic', e.target.value)} /></Field>
          <Field label="子技能 (Skill/subtopic)"><input className={inputCls} value={value.subtopic} onChange={(e) => set('subtopic', e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="阅读材料 (passage)"><textarea className={inputCls + ' min-h-[70px]'} value={value.passage} onChange={(e) => set('passage', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="题干 (stem，支持 $...$ 公式)"><textarea className={inputCls + ' min-h-[70px]'} value={value.stem} onChange={(e) => set('stem', e.target.value)} /></Field></div>
          {LETTERS.map((l) => <Field key={l} label={`选项 ${l}`}><input className={inputCls} value={value.options[l]} onChange={(e) => setOpt(l, e.target.value)} /></Field>)}
          <div className="sm:col-span-2 text-xs font-medium text-slate-500">逐项干扰项解析</div>
          {LETTERS.map((l) => <div key={l} className="sm:col-span-2"><Field label={`${l} 错因解析`}><textarea className={inputCls + ' min-h-[48px]'} value={value.distractor_analysis[l] || ''} onChange={(e) => setDis(l, e.target.value)} /></Field></div>)}

          <div className="sm:col-span-2">
            <Field label="平行变体 parallel_variant（JSON，可空）">
              <textarea className={inputCls + ' min-h-[110px] font-mono text-xs'} value={variantText} placeholder='{"question_id":"...","stem":"...","options":{"A":""},"correct_answer":"B"}' onChange={(e) => commitVariant(e.target.value)} />
            </Field>
            {variantErr && <div className="mt-1 text-xs text-red-600">{variantErr}</div>}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button onClick={onCancel} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">取消</button>
          <button onClick={onSave} disabled={busy || !!variantErr} className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Save size={15} /> 保存</button>
        </div>
      </div>
    </div>
  )
}
