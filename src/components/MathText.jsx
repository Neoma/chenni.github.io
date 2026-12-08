import katex from 'katex'

/**
 * Parse a string containing LaTeX math delimiters.
 * Supports display math `$$...$$` and inline math `$...$`.
 * Returns an array of parts: { type: 'text'|'math', value, display }.
 */
function parseMath(text) {
  if (!text) return []
  const parts = []
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g
  let last = 0
  let m
  while ((m = regex.exec(text))) {
    if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) })
    if (m[1] !== undefined) parts.push({ type: 'math', value: m[1], display: true })
    else parts.push({ type: 'math', value: m[2], display: false })
    last = regex.lastIndex
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })
  return parts
}

function renderKatex(value, display) {
  try {
    return katex.renderToString(value, {
      throwOnError: false,
      displayMode: display,
      strict: false,
      output: 'htmlAndMathml',
    })
  } catch (e) {
    return value
  }
}

/**
 * Renders text with LaTeX math. Non-math segments preserve newlines
 * via the `stem-text` / `passage-text` whitespace rules from CSS.
 */
export default function MathText({ text, className = '', displayClassName = '' }) {
  const parts = parseMath(text)
  if (!parts.length) return <span className={className}>{text}</span>

  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (p.type === 'text') {
          return <span key={i}>{p.value}</span>
        }
        return (
          <span
            key={i}
            className={p.display ? displayClassName : undefined}
            dangerouslySetInnerHTML={{ __html: renderKatex(p.value, p.display) }}
          />
        )
      })}
    </span>
  )
}
