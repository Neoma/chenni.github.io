import {
  AlertTriangle,
  FileSpreadsheet,
  FileJson,
  BookOpen,
  RotateCcw,
  Flag,
  User,
} from 'lucide-react'
import { buildRows, buildSummary, formatSeconds, clampPct, toCSV, buildFullJSON, downloadFile } from '../lib/report'
import AnalysisDrawer from './AnalysisDrawer'

function ChangeBadge({ type, label }) {
  const map = {
    no_change: 'bg-slate-100 text-slate-600',
    right_to_wrong: 'bg-red-100 text-red-700',
    wrong_to_right: 'bg-green-100 text-green-700',
    wrong_to_wrong: 'bg-amber-100 text-amber-700',
  }
  const cls = type ? map[type] : 'bg-slate-100 text-slate-400'
  return <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + cls}>{label}</span>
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

export default function ReportView({ state, onOpenDrawer, onCloseDrawer, onRestart }) {
  const rows = buildRows(state.questions, state.answers, state.report)
  const summary = buildSummary(rows, state.questions.length)
  const drawerQid = state.report.drawerQid
  const drawerRow = rows.find((r) => r.questionId === drawerQid)
  const drawerQuestion = state.questions.find((q) => q.id === drawerQid)

  function handleExportCSV() {
    downloadFile(
      `DSAT_process_telemetry_${state.student.testNumber || 'student'}.csv`,
      toCSV(rows),
      'text/csv;charset=utf-8'
    )
  }

  function handleExportJSON() {
    const payload = buildFullJSON(state.student, state.mode, rows, summary)
    downloadFile(
      `DSAT_process_telemetry_${state.student.testNumber || 'student'}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    )
  }

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">过程行为审计看板</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <User size={14} />
              {state.student.name} · 测试编号 {state.student.testNumber}
              <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs text-slate-600">
                {state.mode === 'quick10' ? '快速10题' : '标准15题'}
              </span>
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet size={16} /> 导出过程埋点 CSV
            </button>
            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              <FileJson size={16} /> 导出完整 JSON
            </button>
            <button
              onClick={onRestart}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw size={16} /> 返回首页
            </button>
          </div>
        </div>

        {/* Invalid sample warning */}
        {summary.invalid && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-red-600" size={20} />
            <div>
              <div className="text-sm font-bold text-red-700">
                【无效样本预警】检测到提前交卷或大量秒选行为，本轮结果已禁止写入正式能力档案
              </div>
              <div className="mt-1 text-xs text-red-600">
                已作答 {summary.answeredCount}/{summary.total} 题 · 秒选(&lt;3s) {summary.speed} 题
              </div>
            </div>
          </div>
        )}

        {/* Audit cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            label="总正确率"
            value={clampPct(summary.accuracy) + '%'}
            sub={`${summary.correctCount}/${summary.total} 题正确`}
            tone={summary.accuracy >= 0.6 ? 'text-green-600' : 'text-red-600'}
          />
          <StatCard label="总作答耗时" value={formatSeconds(summary.totalTime)} />
          <StatCard label="平均单题耗时" value={formatSeconds(summary.avgTime)} />
          <StatCard
            label="对改错"
            value={summary.rightToWrong}
            sub="Right-to-Wrong"
            tone={summary.rightToWrong > 0 ? 'text-red-600' : 'text-slate-900'}
          />
          <StatCard
            label="秒选(<3s)"
            value={summary.speed}
            sub="速度异常题数"
            tone={summary.speed > 0 ? 'text-amber-600' : 'text-slate-900'}
          />
          <StatCard
            label="高频回看(≥3次)"
            value={summary.highRevisit}
            sub="反复跳转题数"
            tone={summary.highRevisit > 0 ? 'text-amber-600' : 'text-slate-900'}
          />
        </div>

        {/* Detail table */}
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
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
                  <th className="px-3 py-3 text-right">解析</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const speedFlag = r.answered && r.testingSec < 3
                  const revisitFlag = r.revisitCount >= 3
                  const rtwFlag = r.changeType === 'right_to_wrong'
                  const highlight = speedFlag || revisitFlag || rtwFlag
                  return (
                    <tr
                      key={r.questionId}
                      className={
                        'border-b border-slate-100 ' +
                        (highlight ? 'bg-amber-50' : r.isCorrect ? '' : 'bg-red-50/40')
                      }
                    >
                      <td className="px-3 py-3 font-medium text-slate-800">{r.number}</td>
                      <td className="px-3 py-3">
                        <div className="text-slate-700">{r.domain || '—'}</div>
                        <div className="text-xs text-slate-400">{r.skill}</div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{r.difficulty || '—'}</td>
                      <td className="px-3 py-3">
                        <span className="font-semibold text-slate-800">{r.first ?? '—'}</span>
                        <span className="mx-1 text-slate-400">→</span>
                        <span
                          className={
                            'font-semibold ' +
                            (r.answered
                              ? r.isCorrect
                                ? 'text-green-600'
                                : 'text-red-600'
                              : 'text-slate-400')
                          }
                        >
                          {r.final ?? '—'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <ChangeBadge type={r.changeType} label={r.changeLabel} />
                        {speedFlag && (
                          <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                            秒选
                          </span>
                        )}
                        {revisitFlag && (
                          <span className="ml-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700">
                            高频回看
                          </span>
                        )}
                      </td>
                      <td className={'px-3 py-3 text-right tabular-nums ' + (speedFlag ? 'font-bold text-amber-600' : 'text-slate-700')}>
                        {r.testingSec}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-700">{r.remediatingSec}</td>
                      <td className={'px-3 py-3 text-right tabular-nums ' + (revisitFlag ? 'font-bold text-purple-600' : 'text-slate-700')}>
                        {r.revisitCount}
                      </td>
                      <td className="px-3 py-3">
                        {r.isMarked ? <Flag size={14} className="text-blue-500" fill="currentColor" /> : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={() => onOpenDrawer(r.questionId)}
                          className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          <BookOpen size={13} /> 查看逐项解析
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          高亮说明：黄色背景表示存在「秒选(&lt;3s) / 高频回看(≥3次) / 对改错」之一的过程异常；红色淡背景表示答错。
        </p>
      </div>

      <AnalysisDrawer
        question={drawerQuestion}
        row={drawerRow}
        open={!!drawerQid}
        onClose={onCloseDrawer}
      />
    </div>
  )
}
