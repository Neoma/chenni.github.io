import { CheckCircle2, XCircle, ArrowRight, Home, Sparkles } from 'lucide-react'

/**
 * "前后对比验证卡" for a variant practice submission.
 * items: [{ topic, subtopic, mainCorrect, variantCorrect, statusBefore, statusAfter }]
 */
export default function VariantResult({ result, onHome }) {
  if (!result) return null
  const items = result.items || []
  const upgraded = items.filter((i) => i.statusAfter === 'Verified' && i.statusBefore === 'Unstable')

  return (
    <div className="min-h-full bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Sparkles className="text-indigo-600" size={20} /> 变体巩固 · 前后对比验证
            </h1>
            <p className="mt-1 text-sm text-slate-500">{result.student?.name} · 编号 {result.student?.testNumber}</p>
          </div>
          <button onClick={onHome} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Home size={16} /> 返回首页
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          本轮变体巩固共 {items.length} 题；其中 <b>{upgraded.length}</b> 个考点由「待巩固 Unstable」升级为「已初步稳固 Verified」。
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">考点 (Domain / Skill)</th>
                <th className="px-4 py-3">主测原题</th>
                <th className="px-4 py-3">变体新题</th>
                <th className="px-4 py-3">掌握状态跃迁</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{it.topic || '—'}</div>
                    <div className="text-xs text-slate-400">{it.subtopic}</div>
                  </td>
                  <td className="px-4 py-3">
                    {it.mainCorrect ? (
                      <span className="flex items-center gap-1 text-green-600"><CheckCircle2 size={15} /> 答对</span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-600"><XCircle size={15} /> 答错</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {it.variantCorrect ? (
                      <span className="flex items-center gap-1 text-green-600"><CheckCircle2 size={15} /> 答对</span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-600"><XCircle size={15} /> 答错</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + (it.statusBefore === 'Verified' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')}>
                      {it.statusBefore === 'Verified' ? '已初步稳固' : '待巩固'}
                    </span>
                    <ArrowRight size={13} className="mx-1 inline text-slate-400" />
                    <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + (it.statusAfter === 'Verified' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')}>
                      {it.statusAfter === 'Verified' ? '已初步稳固 Verified' : '待巩固 Unstable'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-slate-400">结果已写入服务器 submissions，并可在教师端「学生诊断与追问工作台」查看。</p>
      </div>
    </div>
  )
}
