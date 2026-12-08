// Thin client for the backend question-bank API (same origin).

async function req(path, opts = {}) {
  const res = await fetch(path, opts)
  let data = null
  try {
    data = await res.json()
  } catch (e) {
    data = null
  }
  if (!res.ok) {
    throw new Error((data && (data.error || data.message)) || `HTTP ${res.status}`)
  }
  return data
}

function jsonBody(method, payload) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }
}

export const api = {
  listQuestions: () => req('/api/questions').then((d) => (d && d.questions) || []),
  createQuestion: (q) => req('/api/questions', jsonBody('POST', q)),
  updateQuestion: (id, q) => req('/api/questions/' + encodeURIComponent(id), jsonBody('PUT', q)),
  deleteQuestion: (id) => req('/api/questions/' + encodeURIComponent(id), { method: 'DELETE' }),
  importQuestions: (arr) => req('/api/questions/import', jsonBody('POST', { questions: arr })),
  resetQuestions: () => req('/api/questions/reset', { method: 'POST' }),
}

/**
 * Fetch the backend bank; return null when the API is unavailable so callers
 * can fall back to the bundled bank.
 */
export async function fetchBank() {
  try {
    const list = await api.listQuestions()
    return Array.isArray(list) && list.length ? list : null
  } catch (e) {
    return null
  }
}
