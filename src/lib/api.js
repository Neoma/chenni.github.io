// Relative-path backend client. Never hardcode an absolute host.

async function req(path, opts = {}) {
  const res = await fetch(path, opts)
  let data = null
  try {
    data = await res.json()
  } catch (e) {
    data = null
  }
  if (!res.ok) throw new Error((data && (data.error || data.message)) || `HTTP ${res.status}`)
  return data
}

const jsonBody = (method, payload) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
})

export const api = {
  // questions
  listQuestions: () => req('/api/questions').then((d) => (d && d.questions) || []),
  createQuestion: (q) => req('/api/questions', jsonBody('POST', q)),
  updateQuestion: (id, q) => req('/api/questions/' + encodeURIComponent(id), jsonBody('PUT', q)),
  deleteQuestion: (id) => req('/api/questions/' + encodeURIComponent(id), { method: 'DELETE' }),
  importQuestions: (arr) => req('/api/questions/import', jsonBody('POST', { questions: arr })),
  resetQuestions: () => req('/api/questions/reset', { method: 'POST' }),

  // submissions
  listSubmissions: () => req('/api/submissions').then((d) => (d && d.submissions) || []),
  getSubmission: (id) => req('/api/submissions/' + encodeURIComponent(id)).then((d) => d.submission),
  createSubmission: (payload) => req('/api/submissions', jsonBody('POST', payload)).then((d) => d.submission),
  addNote: (id, payload) =>
    req('/api/submissions/' + encodeURIComponent(id) + '/note', jsonBody('POST', payload)).then((d) => d),
}

export async function fetchBank() {
  try {
    const list = await api.listQuestions()
    return Array.isArray(list) && list.length ? list : null
  } catch (e) {
    return null
  }
}
