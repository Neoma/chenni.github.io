/**
 * Zero-dependency Node.js 20 backend for the DSAT simulator.
 *
 * - Serves the built frontend from the runtime root (dist/).
 * - Exposes a question-bank CRUD API under /api.
 * - Persists the bank to a JSON file under ${TMPDIR:-/tmp} (the only writable
 *   location on the deployment runtime). It is re-seeded automatically when the
 *   file is missing, so the app always starts with a usable bank.
 *
 * Runtime files are treated as immutable; only the data file is written.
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
  // Deployment: server lives in <output>/server, so the parent already is the
  // built root. Local dev: server lives in <project>/server and the build is in
  // <project>/dist, so prefer that when present.
  if (fs.existsSync(path.join(nestedDist, 'index.html'))) return nestedDist
  return parent
})()
const SEED_FILE = path.join(__dirname, 'seed.json')
const DATA_DIR = path.join(process.env.TMPDIR || '/tmp', 'dsat-data')
const DATA_FILE = path.join(DATA_DIR, 'questions.json')
const PORT = Number(process.env.PORT) || 8000
const MAX_BODY = 5 * 1024 * 1024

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

// ---------- persistence ----------

function readSeed() {
  try {
    const raw = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'))
    const list = Array.isArray(raw) ? raw : raw.questions
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

async function ensureStore() {
  await fsp.mkdir(DATA_DIR, { recursive: true })
  try {
    await fsp.access(DATA_FILE)
  } catch (e) {
    const seed = readSeed().map((q, i) => normalizeQuestion(q, i))
    await writeBank(seed)
  }
}

async function readBank() {
  try {
    const raw = await fsp.readFile(DATA_FILE, 'utf8')
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch (e) {
    return readSeed()
  }
}

async function writeBank(list) {
  await fsp.mkdir(DATA_DIR, { recursive: true })
  const tmp = DATA_FILE + '.tmp'
  await fsp.writeFile(tmp, JSON.stringify(list, null, 2), 'utf8')
  await fsp.rename(tmp, DATA_FILE)
}

function normalizeQuestion(q, index) {
  const id = (q && q.question_id) || `Q-${Date.now()}-${index}`
  const options = (q && q.options) || {}
  return {
    question_id: String(id),
    source: (q && q.source) || 'Custom Bank',
    section: (q && q.section) || (String(id).toUpperCase().includes('MATH') ? 'Math' : 'Reading and Writing'),
    topic: (q && q.topic) || '',
    subtopic: (q && q.subtopic) || '',
    difficulty: (q && q.difficulty) || '',
    passage: (q && q.passage) || '',
    stem: (q && q.stem) || '',
    options: {
      A: options.A ?? '',
      B: options.B ?? '',
      C: options.C ?? '',
      D: options.D ?? '',
    },
    correct_answer: String((q && q.correct_answer) || '').trim().toUpperCase(),
    distractor_analysis: (q && q.distractor_analysis) || {},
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

async function serveStatic(res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname
  const hasExt = path.extname(rel) !== ''
  if (!hasExt) rel = '/index.html' // SPA fallback (/admin etc.)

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
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
  }
  res.writeHead(200, headers)
  res.end(data)
}

// ---------- api ----------

async function handleApi(req, res, pathname) {
  if (req.method === 'OPTIONS') return sendJson(res, 204, {})

  // GET /api/health
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'dsat-backend' })
  }

  // Collection
  if (pathname === '/api/questions') {
    if (req.method === 'GET') {
      const list = await readBank()
      return sendJson(res, 200, { questions: list })
    }
    if (req.method === 'POST') {
      const body = await readBody(req)
      if (!isValidQuestion(body)) return sendJson(res, 400, { error: 'invalid_question' })
      const list = await readBank()
      const created = normalizeQuestion(body, list.length)
      if (list.some((q) => q.question_id === created.question_id)) {
        created.question_id = `${created.question_id}-${Date.now()}`
      }
      list.push(created)
      await writeBank(list)
      return sendJson(res, 201, { question: created })
    }
  }

  // Import (replace all) / reset
  if (pathname === '/api/questions/import' && req.method === 'POST') {
    const body = await readBody(req)
    const arr = Array.isArray(body) ? body : body && body.questions
    if (!Array.isArray(arr)) return sendJson(res, 400, { error: 'invalid_payload' })
    const normalized = arr.map((q, i) => normalizeQuestion(q, i))
    const bad = normalized.find((q) => !isValidQuestion(q))
    if (bad) return sendJson(res, 400, { error: 'invalid_question', question_id: bad.question_id })
    await writeBank(normalized)
    return sendJson(res, 200, { count: normalized.length })
  }

  if (pathname === '/api/questions/reset' && req.method === 'POST') {
    const seed = readSeed().map((q, i) => normalizeQuestion(q, i))
    await writeBank(seed)
    return sendJson(res, 200, { count: seed.length })
  }

  // Item: /api/questions/:id
  const m = pathname.match(/^\/api\/questions\/(.+)$/)
  if (m) {
    const id = decodeURIComponent(m[1])
    if (req.method === 'PUT') {
      const body = await readBody(req)
      if (!body || typeof body !== 'object') return sendJson(res, 400, { error: 'invalid_payload' })
      const list = await readBank()
      const idx = list.findIndex((q) => q.question_id === id)
      if (idx === -1) return sendJson(res, 404, { error: 'not_found' })
      const merged = normalizeQuestion({ ...list[idx], ...body, question_id: id }, idx)
      if (!isValidQuestion(merged)) return sendJson(res, 400, { error: 'invalid_question' })
      list[idx] = merged
      await writeBank(list)
      return sendJson(res, 200, { question: merged })
    }
    if (req.method === 'DELETE') {
      const list = await readBank()
      const next = list.filter((q) => q.question_id !== id)
      if (next.length === list.length) return sendJson(res, 404, { error: 'not_found' })
      await writeBank(next)
      return sendJson(res, 200, { ok: true })
    }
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

async function start() {
  await ensureStore()
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DSAT server listening on 0.0.0.0:${PORT}`)
  })
  // Exit non-zero if startup fails so the platform marks the deployment failed.
  server.on('error', (err) => {
    console.error('Server error:', err)
    process.exit(1)
  })
}

start().catch((err) => {
  console.error('Failed to start:', err)
  process.exit(1)
})
