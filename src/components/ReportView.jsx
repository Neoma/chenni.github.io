import { useState } from 'react'
import {
  AlertTriangle, FileSpreadsheet, FileJson, BookOpen, RotateCcw, Flag, User, Shuffle, Filter, CheckSquare,
} from 'lucide-react'
import { formatSeconds, clampPct, toCSV, buildSubmissionJSON, downloadFile } from '../lib/report'
import { VARIANT_FILTERS } from '../lib/variants'
import AnalysisDrawer from './AnalysisDrawer'

function ChangeBadge({ type, label }) {
  const map = {
    no_change: 'bg-slate-100 text-slate-600',
    right_to_wrong: 'bg-red-100 text-red-700',
    wrong_to_right: 'bg-green-100 text-green-700',
    wrong_to_wrong: 'bg-amber-100 text-amber-700',
  }
  return <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + (type ? map[type] : 'bg-slate-100 text-slate-400')}>{label}</span>
}

function StatCard({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={'mt-1 text-2xl font-bold ' + (tone || 'text-slate-900')}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

export default function ReportView({
  submission, drawerQid, onOpenDrawer, onCloseDrawer, onRestart,
  onVariantAll, onVariantFiltered, onPracticeVariant, variantBusy,
}) {
  const rows = submission.questions || []
  const summary = submission.summary || {}
  const [showFilter, setShowFilter] = useState(false)
  const [filters, setFilters] = useState(['incorrect'])

  const drawerRow = rows.find((r) => r.questionId === drawerQid)

  function exportCSV() {
    downloadFile(`DSAT_${submission.student?.testNumber || 'student'}_${submission.submission_id}.csv`, toCSV(rows, submission), 'text/csv;charset=utf-8')
  }
  function exportJSON() {
    downloadFile(`DSAT_${submission.student?.testNumber || 'student'}_${submission.submission_id}.json`, JSON.stringify(buildSubmissionJSON(submission), null, 2), 'application/json;charset=utf-8')
  }

  const wrongCount = rows.filter((r) => r.answered && !r.isCorrect).length

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">过程行为审计看板</h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
              <User size={14} />
              {submission.student?.name} · 测试编号 {submission.student?.testNumber}
              <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs text-slate-600">
                {submission.test_type === 'variant' ? '变体巩固' : submission.mode === 'quick10' ? '快速10题' : '标准15题'}
              </span>
              {submission.notes && submission.notes.length > 0 && (
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs font-semibold text-blue-700">已获教师批注 {submission.notes.length} 条</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onVariantAll} disabled={variantBusy || wrongCount === 0}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              <Shuffle size={16} /> 一键巩固所有错题
            </button>
            <button onClick={() => setShowFilter(true)} disabled={variantBusy}
              className="flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50">
              <Filter size={16} /> 按行为状态筛选组卷
            </button>
            <button onClick={exportCSV} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <FileSpreadsheet size={16} /> 导出 CSV
            </button>
            <button onClick={exportJSON} className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700">
              <FileJson size={16} /> 导出 JSON
            </button>
            <button onClick={onRestart} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <RotateCcw size={16} /> 返回首页
            </button>
          </div>
        </div>

        {summary.invalid && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-red-600" size={20} />
            <div>
              <div className="text-sm font-bold text-red-700">【无效样本预警】检测到提前交卷或大量秒选行为，本轮结果已禁止写入正式能力档案</div>
              <div className="mt-1 text-xs text-red-600">已作答 {summary.answeredCount}/{summary.total} 题 · 秒选(&lt;3s) {summary.speed} 题</div>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard label="总正确率" value={clampPct(summary.accuracy) + '%'} sub={`${summary.correctCount}/${summary.total} 题正确`} tone={summary.accuracy >= 0.6 ? 'text-green-600' : 'text-red-600'} />
          <StatCard label="总作答耗时" value={formatSeconds(summary.totalTime)} />
          <StatCard label="平均单题耗时" value={formatSeconds(summary.avgTime)} />
          <StatCard label="对改错" value={summary.rightToWrong} sub="Right-to-Wrong" tone={summary.rightToWrong > 0 ? 'text-red-600' : 'text-slate-900'} />
          <StatCard label="秒选(<3s)" value={summary.speed} sub="速度异常题数" tone={summary.speed > 0 ? 'text-amber-600' : 'text-slate-900'} />
          <StatCard label="高频回看(≥3次)" value={summary.highRevisit} sub="反复跳转题数" tone={summary.highRevisit > 0 ? 'text-amber-600' : 'text-slate-900'} />
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                  <th className="px-3 py-3">题号</th>
                  <th className="px-3 py-3">Domain / Skill</th>
                  <th className="px-3 py-3">难度</th>
                  <th className="px-3 py-3">初选 → 终选</th>
                  <th className="px-3 py-3">改答状态</th>
                  <th className="px-3 py-3 text-right">作答耗时(s)</th>
                  <th className="px-3 py-3 text-right">复盘耗时(s)</th>
                  <th className="px-3 py-3 text-right">回看次数</th>
                  <th className="px-3 py-3">Mark</th>
                  <th className="px-3 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const speedFlag = r.answered && r.testingSec < 3
                  const revisitFlag = r.revisitCount >= 3
                  const rtwFlag = r.changeType === 'right_to_wrong'
                  const highlight = speedFlag || revisitFlag || rtwFlag
                  const variantRow = (submission.variants || []).find((v) => v.variantId === r.questionId)
                  return (
                    <tr key={r.questionId} className={'border-b border-slate-100 ' + (highlight ? 'bg-amber-50' : r.isCorrect ? '' : 'bg-red-50/40')}>
                      <td className="px-3 py-3 font-medium text-slate-800">
                        {r.number}
                        {variantRow && <span className="ml-1 rounded bg-indigo-100 px-1 text-[10px] font-semibold text-indigo-700">变体</span>}
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-slate-700">{r.domain || '—'}</div>
                        <div className="text-xs text-slate-400">{r.skill}</div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{r.difficulty || '—'}</td>
                      <td className="px-3 py-3">
                        <span className="font-semibold text-slate-800">{r.first ?? '—'}</span>
                        <span className="mx-1 text-slate-400">→</span>
                        <span className={'font-semibold ' + (r.answered ? (r.isCorrect ? 'text-green-600' : 'text-red-600') : 'text-slate-400')}>{r.final ?? '—'}</span>
                      </td>
                      <td className="px-3 py-3">
                        <ChangeBadge type={r.changeType} label={r.changeLabel} />
                        {speedFlag && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">秒选</span>}
                        {revisitFlag && <span className="ml-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700">高频回看</span>}
                      </td>
                      <td className={'px-3 py-3 text-right tabular-nums ' + (speedFlag ? 'font-bold text-amber-600' : 'text-slate-700')}>{r.testingSec}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-700">{r.remediatingSec}</td>
                      <td className={'px-3 py-3 text-right tabular-nums ' + (revisitFlag ? 'font-bold text-purple-600' : 'text-slate-700')}>{r.revisitCount}</td>
                      <td className="px-3 py-3">{r.isMarked ? <Flag size={14} className="text-blue-500" fill="currentColor" /> : <span className="text-slate-300">—</span>}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => onOpenDrawer(r.questionId)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50">
                            <BookOpen size={13} /> 查看解析
                          </button>
                          <button onClick={() => onPracticeVariant(r)} disabled={variantBusy}
                            className="flex items-center gap-1 rounded-lg border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50">
                            <Shuffle size={13} /> 练同类变体
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          高亮说明：黄色背景表示「秒选(&lt;3s) / 高频回看(≥3次) / 对改错」之一；红底表示答错。变体巩固会以同考点平行新题替换，绝不使用原题。
        </p>
      </div>

      <AnalysisDrawer row={drawerRow} open={!!drawerQid} onClose={onCloseDrawer} />

      {showFilter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowFilter(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900"><CheckSquare size={18} /> 按行为状态筛选组卷</h3>
            <p className="mt-1 text-xs text-slate-500">多选后自动去重，并替换为同考点变体新题（最多 6 题）。</p>
            <div className="mt-4 space-y-2">
              {VARIANT_FILTERS.map((f) => {
                const on = filters.includes(f.id)
                return (
                  <button key={f.id}
                    onClick={() => setFilters((prev) => (on ? prev.filter((x) => x !== f.id) : [...prev, f.id]))}
                    className={'flex w-full items-center justify-between rounded-lg border px-3 py-2 text-sm ' + (on ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50')}>
                    <span>{f.label}</span>
                    <span className={'flex h-5 w-5 items-center justify-center rounded border ' + (on ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-slate-300')}>{on ? '✓' : ''}</span>
                  </button>
                )
              })}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowFilter(false)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">取消</button>
              <button disabled={!filters.length} onClick={() => { setShowFilter(false); onVariantFiltered(filters) }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">生成专项卷</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
