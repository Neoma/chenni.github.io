/**
 * Zero-dependency Node.js 20 backend for the DSAT simulator.
 *
 * File-based database: server/data/db.json with three collections:
 *   - questions       (built-in + admin CRUD, each may carry a parallel_variant)
 *   - submissions      (every student submission: formal + variant)
 *   - teacher_notes    (structured follow-up notes bound to a submission_id)
 *
 * The app directory is immutable on the deployment runtime, so the data
 * directory falls back to ${TMPDIR} when server/data is not writable.
 */
'use strict'

const http = require('node:http')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')

const ROOT = (() => {
  if (process.env.STATIC_DIR) return path.resolve(process.env.STATIC_DIR)
  const parent = path.resolve(__dirname, '..')
  const nestedDist = path.resolve(__dirname, '../dist')
  if (fs.existsSync(path.join(nestedDist, 'index.html'))) return nestedDist
  return parent
})()

const SEED_FILE = path.join(__dirname, 'seed.json')
const PORT = Number(process.env.PORT) || 8000
const MAX_BODY = 8 * 1024 * 1024

// Pick the first writable data directory.
const DATA_DIR = (() => {
  const candidates = [
    process.env.DATA_DIR,
    path.join(__dirname, 'data'),
    path.join(process.env.TMPDIR || '/tmp', 'dsat-data'),
  ].filter(Boolean)
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true })
      const probe = path.join(dir, '.wtest')
      fs.writeFileSync(probe, 'ok')
      fs.unlinkSync(probe)
      return dir
    } catch (e) {
      /* try next */
    }
  }
  return path.join(process.env.TMPDIR || '/tmp', 'dsat-data')
})()
const DB_FILE = path.join(DATA_DIR, 'db.json')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

// ---------- normalization ----------

function normOptions(o) {
  return {
    A: (o && o.A) ?? '',
    B: (o && o.B) ?? '',
    C: (o && o.C) ?? '',
    D: (o && o.D) ?? '',
  }
}

function normQuestion(q, index, parent) {
  const p = parent || {}
  const id = (q && (q.question_id || q.id)) || `Q-${Date.now()}-${index}`
  const variantRaw = q && q.parallel_variant
  return {
    question_id: String(id),
    source: (q && q.source) || p.source || 'Custom Bank',
    section: (q && q.section) || p.section || (String(id).toUpperCase().includes('MATH') ? 'Math' : 'Reading and Writing'),
    topic: (q && q.topic) || p.topic || '',
    subtopic: (q && q.subtopic) || p.subtopic || '',
    difficulty: (q && q.difficulty) || p.difficulty || '',
    passage: (q && q.passage) || '',
    stem: (q && q.stem) || '',
    options: normOptions(q && q.options),
    correct_answer: String((q && q.correct_answer) || '').trim().toUpperCase(),
    distractor_analysis: (q && q.distractor_analysis) || {},
    parallel_variant:
      variantRaw && typeof variantRaw === 'object'
        ? {
            question_id: String(variantRaw.question_id || `${id}-V`),
            source: variantRaw.source || 'Parallel Variant',
            section: variantRaw.section || p.section || (q && q.section) || '',
            topic: variantRaw.topic || p.topic || (q && q.topic) || '',
            subtopic: variantRaw.subtopic || p.subtopic || (q && q.subtopic) || '',
            difficulty: variantRaw.difficulty || (q && q.difficulty) || '',
            passage: variantRaw.passage || '',
            stem: variantRaw.stem || '',
            options: normOptions(variantRaw.options),
            correct_answer: String(variantRaw.correct_answer || '').trim().toUpperCase(),
            distractor_analysis: variantRaw.distractor_analysis || {},
          }
        : null,
  }
}

function isValidQuestion(q) {
  return (
    q &&
    typeof q === 'object' &&
    typeof q.stem === 'string' &&
    q.stem.trim() &&
    q.options &&
    ['A', 'B', 'C', 'D'].every((l) => typeof q.options[l] === 'string') &&
    ['A', 'B', 'C', 'D'].includes(String(q.correct_answer || '').toUpperCase())
  )
}

// ---------- db ----------

function readSeedQuestions() {
  try {
    const raw = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'))
    const list = Array.isArray(raw) ? raw : raw.questions
    return (list || []).map((q, i) => normQuestion(q, i))
  } catch (e) {
    return []
  }
}

function ensureDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(DB_FILE)) {
    const db = { questions: readSeedQuestions(), submissions: [], teacher_notes: [] }
    writeDb(db)
  }
}

function readDb() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
    return {
      questions: Array.isArray(db.questions) ? db.questions : [],
      submissions: Array.isArray(db.submissions) ? db.submissions : [],
      teacher_notes: Array.isArray(db.teacher_notes) ? db.teacher_notes : [],
    }
  } catch (e) {
    return { questions: readSeedQuestions(), submissions: [], teacher_notes: [] }
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmp = DB_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8')
  fs.renameSync(tmp, DB_FILE)
}

// ---------- http helpers ----------

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) {
        reject(new Error('body_too_large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve(null)
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (e) {
        reject(new Error('invalid_json'))
      }
    })
    req.on('error', reject)
  })
}

function newId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

// ---------- static ----------

async function serveStatic(res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname
  const hasExt = path.extname(rel) !== ''
  if (!hasExt) rel = '/index.html'

  const abs = path.resolve(ROOT, '.' + rel)
  if (!abs.startsWith(ROOT)) {
    res.writeHead(403)
    return res.end('Forbidden')
  }
  let data
  try {
    data = await fsp.readFile(abs)
  } catch (e) {
    if (rel !== '/index.html') {
      try {
        data = await fsp.readFile(path.join(ROOT, 'index.html'))
      } catch (e2) {
        res.writeHead(404)
        return res.end('Not Found')
      }
    } else {
      res.writeHead(404)
      return res.end('Not Found')
    }
  }
  const ext = path.extname(abs) || '.html'
  const isHtml = ext === '.html'
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
  })
  res.end(data)
}

// ---------- api ----------

function submissionWithNotes(db, s) {
  const notes = db.teacher_notes.filter((n) => n.submission_id === s.submission_id)
  return { ...s, notes, status: s.status || (notes.length ? 'followed' : 'pending') }
}

async function handleApi(req, res, pathname) {
  if (req.method === 'OPTIONS') return sendJson(res, 204, {})

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'dsat-backend', dataDir: DATA_DIR })
  }

  // ---------------- questions ----------------
  if (pathname === '/api/questions') {
    if (req.method === 'GET') {
      const db = readDb()
      return sendJson(res, 200, { questions: db.questions })
    }
    if (req.method === 'POST') {
      const body = await readBody(req)
      if (!isValidQuestion(body)) return sendJson(res, 400, { error: 'invalid_question' })
      const db = readDb()
      const created = normQuestion(body, db.questions.length)
      if (db.questions.some((q) => q.question_id === created.question_id)) {
        created.question_id = `${created.question_id}-${Date.now()}`
      }
      db.questions.push(created)
      writeDb(db)
      return sendJson(res, 201, { question: created })
    }
  }

  if (pathname === '/api/questions/import' && req.method === 'POST') {
    const body = await readBody(req)
    const arr = Array.isArray(body) ? body : body && body.questions
    if (!Array.isArray(arr)) return sendJson(res, 400, { error: 'invalid_payload' })
    const db = readDb()
    db.questions = arr.map((q, i) => normQuestion(q, i))
    writeDb(db)
    return sendJson(res, 200, { count: db.questions.length })
  }

  if (pathname === '/api/questions/reset' && req.method === 'POST') {
    const db = readDb()
    db.questions = readSeedQuestions()
    writeDb(db)
    return sendJson(res, 200, { count: db.questions.length })
  }

  const qm = pathname.match(/^\/api\/questions\/(.+)$/)
  if (qm) {
    const id = decodeURIComponent(qm[1])
    if (req.method === 'PUT') {
      const body = await readBody(req)
      if (!body || typeof body !== 'object') return sendJson(res, 400, { error: 'invalid_payload' })
      const db = readDb()
      const idx = db.questions.findIndex((q) => q.question_id === id)
      if (idx === -1) return sendJson(res, 404, { error: 'not_found' })
      const merged = normQuestion({ ...db.questions[idx], ...body, question_id: id }, idx)
      if (!isValidQuestion(merged)) return sendJson(res, 400, { error: 'invalid_question' })
      db.questions[idx] = merged
      writeDb(db)
      return sendJson(res, 200, { question: merged })
    }
    if (req.method === 'DELETE') {
      const db = readDb()
      const next = db.questions.filter((q) => q.question_id !== id)
      if (next.length === db.questions.length) return sendJson(res, 404, { error: 'not_found' })
      db.questions = next
      writeDb(db)
      return sendJson(res, 200, { ok: true })
    }
  }

  // ---------------- submissions ----------------
  if (pathname === '/api/submissions') {
    if (req.method === 'GET') {
      const db = readDb()
      const list = db.submissions
        .slice()
        .sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at)))
        .map((s) => submissionWithNotes(db, s))
      return sendJson(res, 200, { submissions: list })
    }
    if (req.method === 'POST') {
      const body = await readBody(req)
      if (!body || !Array.isArray(body.questions)) return sendJson(res, 400, { error: 'invalid_payload' })
      const db = readDb()
      const submission = {
        submission_id: newId('sub'),
        student: body.student || { name: '', testNumber: '' },
        mode: body.mode || 'standard15',
        test_type: body.test_type || 'formal',
        submitted_at: body.submitted_at || new Date().toISOString(),
        summary: body.summary || {},
        questions: body.questions,
        main_submission_id: body.main_submission_id || null,
        variants: Array.isArray(body.variants) ? body.variants : [],
        status: 'pending',
      }
      db.submissions.push(submission)
      writeDb(db)
      return sendJson(res, 201, { submission: submissionWithNotes(db, submission) })
    }
  }

  const sm = pathname.match(/^\/api\/submissions\/([^/]+)$/)
  if (sm && req.method === 'GET') {
    const db = readDb()
    const s = db.submissions.find((x) => x.submission_id === decodeURIComponent(sm[1]))
    if (!s) return sendJson(res, 404, { error: 'not_found' })
    return sendJson(res, 200, { submission: submissionWithNotes(db, s) })
  }

  const nm = pathname.match(/^\/api\/submissions\/([^/]+)\/note$/)
  if (nm && req.method === 'POST') {
    const sid = decodeURIComponent(nm[1])
    const body = await readBody(req)
    if (!body || typeof body !== 'object') return sendJson(res, 400, { error: 'invalid_payload' })
    const db = readDb()
    const s = db.submissions.find((x) => x.submission_id === sid)
    if (!s) return sendJson(res, 404, { error: 'not_found' })
    const note = {
      note_id: newId('note'),
      submission_id: sid,
      question_ref: body.question_ref || '全卷整体诊断',
      tags: Array.isArray(body.tags) ? body.tags : [],
      text: String(body.text || ''),
      created_at: new Date().toISOString(),
    }
    db.teacher_notes.push(note)
    s.status = 'followed'
    writeDb(db)
    return sendJson(res, 201, { note, submission: submissionWithNotes(db, s) })
  }

  return sendJson(res, 404, { error: 'not_found' })
}

// ---------- server ----------

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, 'http://localhost')
    let pathname
    try {
      pathname = decodeURIComponent(parsed.pathname)
    } catch (e) {
      pathname = parsed.pathname
    }
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname)
    } else {
      await serveStatic(res, pathname)
    }
  } catch (e) {
    if (!res.headersSent) sendJson(res, 500, { error: 'server_error', message: String(e && e.message) })
    else res.end()
  }
})

ensureDb()
server.listen(PORT, '0.0.0.0', () => {
  console.log(`DSAT server on 0.0.0.0:${PORT} (data: ${DB_FILE})`)
})
server.on('error', (err) => {
  console.error('Server error:', err)
  process.exit(1)
})
