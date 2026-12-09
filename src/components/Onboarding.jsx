import { useState, useRef } from 'react'
import { User, FileJson, Play, Upload, RotateCcw, GraduationCap, Database, History } from 'lucide-react'

const MODES = [
  {
    id: 'standard15',
    title: '标准15题高仿真测评',
    desc: '完整加载主测题（Reading & Writing + Math），全程计时与埋点。',
  },
  {
    id: 'quick10',
    title: '快速10题切片验证',
    desc: '仅加载前 10 题，便于快速演示与验收完整埋点流程。',
  },
]

export default function Onboarding({ onStart, onImport, hasInProgress, onResume, hasArchive, onViewArchive }) {
  const [name, setName] = useState('')
  const [testNumber, setTestNumber] = useState('')
  const [mode, setMode] = useState('standard15')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [starting, setStarting] = useState(false)
  const fileRef = useRef(null)

  function fillDemo() {
    setName('测试考生')
    setTestNumber('B01')
  }

  async function handleStart() {
    if (!name.trim() || !testNumber.trim()) {
      setError('请先填写学生姓名与测试编号（可点击“一键填入”）。')
      return
    }
    setError('')
    setStarting(true)
    try {
      await onStart(name.trim(), testNumber.trim(), mode)
    } finally {
      setStarting(false)
    }
  }

  function handleFile(e) {
    const file = e.target.files && e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const payload = JSON.parse(reader.result)
        const count = onImport(payload)
        if (!count) {
          setSuccess('')
          setError('导入失败：JSON 中未找到 questions 数组（或裸题目数组）。')
        } else {
          setError('')
          setSuccess(`已导入 ${count} 道题，点击「开始测评」即可使用自定义题库。`)
        }
      } catch (err) {
        setSuccess('')
        setError('导入失败：文件不是有效的 JSON。')
      }
    }
    reader.readAsText(file, 'utf-8')
    e.target.value = ''
  }

  return (
    <div className="min-h-full bg-gradient-to-br from-slate-50 to-blue-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <GraduationCap size={30} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">DSAT 高仿真机考模拟</h1>
          <p className="mt-2 text-sm text-slate-500">
            Bluebook 风格作答界面 · 全维度过程行为埋点 · 本地持久化
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-700">
                <User size={14} /> 学生姓名
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="请输入学生姓名"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-sm font-medium text-slate-700">
                <FileJson size={14} /> 测试编号
              </label>
              <input
                value={testNumber}
                onChange={(e) => setTestNumber(e.target.value)}
                placeholder="请输入测试编号"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <button
            onClick={fillDemo}
            className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
          >
            一键填入「测试考生_B01」
          </button>

          <div className="mt-6">
            <label className="mb-2 block text-sm font-medium text-slate-700">选择测评模式</label>
            <div className="grid gap-3 sm:grid-cols-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={
                    'rounded-xl border p-4 text-left transition ' +
                    (mode === m.id
                      ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                      : 'border-slate-200 bg-white hover:border-slate-300')
                  }
                >
                  <div className="text-sm font-semibold text-slate-800">{m.title}</div>
                  <div className="mt-1 text-xs leading-relaxed text-slate-500">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}
          {success && <div className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{success}</div>}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleStart}
              disabled={starting}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Play size={16} /> {starting ? '正在加载题库…' : '开始测评'}
            </button>
            <button
              onClick={() => fileRef.current && fileRef.current.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload size={16} /> 导入自定义题库 JSON
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleFile} />
          </div>

          {hasInProgress && (
            <button
              onClick={onResume}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700 hover:bg-amber-100"
            >
              <RotateCcw size={16} /> 继续上次未完成的测评
            </button>
          )}

          {hasArchive && (
            <button
              onClick={onViewArchive}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
            >
              <History size={16} /> 查看我上次交卷的过程行为审计报告
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center">
          <a href="/admin" className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
            <Database size={15} /> 教师端 · 题库管理（增删改查）
          </a>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          所有答题进度、计时器与过程埋点数据均保存在浏览器 localStorage，刷新页面 100% 保留 · Build v1.2
        </p>
      </div>
    </div>
  )
}
