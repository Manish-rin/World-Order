if (!process.env.VK_DRIVER_FILES && existsSync('/usr/share/vulkan/icd.d/nvidia_icd.json'))
  process.env.VK_DRIVER_FILES = '/usr/share/vulkan/icd.d/nvidia_icd.json'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { getLlama, LlamaCompletion, LlamaText, SpecialTokensText } from 'node-llama-cpp'
import rules from '../data/negotiation.json' with { type: 'json' }

function findModel() {
  for (const dir of [
    process.env.OLLAMA_MODELS,
    join(homedir(), '.ollama/models'),
    '/usr/share/ollama/.ollama/models',
  ]) {
    if (!dir) continue
    const manifest = join(dir, 'manifests/registry.ollama.ai/library/qwen3/4b')
    if (!existsSync(manifest)) continue
    const layer = JSON.parse(readFileSync(manifest, 'utf8')).layers.find(
      (l) => l.mediaType === 'application/vnd.ollama.image.model',
    )
    if (!/^sha256:[0-9a-f]{64}$/.test(layer?.digest)) continue
    const file = join(dir, 'blobs', layer.digest.replace(':', '-'))
    if (existsSync(file)) return file
  }
  throw Error('Run ollama pull qwen3:4b before starting the accelerated engine.')
}
const modelPath = findModel()
const llama = await getLlama({ gpu: 'vulkan', build: 'never', vramPadding: 128 * 1024 * 1024 })
const grammar = await llama.createGrammarForJsonSchema(rules.schema)
let model,
  ctx,
  idle,
  working = false
async function release() {
  const old = model
  ctx = undefined
  model = undefined
  await old?.dispose()
}
async function generate(payload, signal) {
  clearTimeout(idle)
  try {
    if (!model) {
      model = await llama.loadModel({ modelPath, gpuLayers: 'max', useMmap: true })
      console.log('Loaded local Qwen 3 with', model.gpuLayers, 'GPU layers')
      ctx = await model.createContext({ contextSize: 4096, batchSize: 256, sequences: 1 })
    }
    const completion = new LlamaCompletion({
      contextSequence: ctx.getSequence(),
      autoDisposeSequence: true,
    })
    try {
      const role = (text) => new SpecialTokensText(text)
      const prompt = LlamaText(
        role('<|im_start|>system\n'),
        rules.instructions,
        role('<|im_end|>\n<|im_start|>user\n'),
        JSON.stringify(payload),
        role('<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'),
      )
      const response = await completion.generateCompletion(prompt, {
        grammar,
        temperature: 0.25,
        maxTokens: 300,
        signal,
      })
      return JSON.parse(response)
    } finally {
      completion.dispose()
    }
  } finally {
    idle = setTimeout(async () => {
      working = true
      try {
        await release()
      } finally {
        working = false
      }
    }, 180000)
  }
}
const server = createServer(async (req, res) => {
  const origin = req.headers.origin
  const end = (code, data = {}) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  if (
    !/^http:\/\/(127\.0\.0\.1|localhost):(5173|4173)$/.test(origin || '') ||
    req.headers.host !== '127.0.0.1:5182'
  )
    return end(403)
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
  if (req.method === 'OPTIONS') return end(200)
  if (req.url === '/ready' && req.method === 'GET') return end(200, { model: 'qwen3:4b' })
  if (req.url !== '/talk' || req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
    return end(400)
  if (working) return end(429)
  working = true
  const controller = new AbortController()
  res.on('close', () => controller.abort())
  try {
    let raw = ''
    req.setEncoding('utf8')
    for await (const part of req) {
      raw += part
      if (raw.length > 11000) return end(413)
    }
    const input = JSON.parse(raw)
    if (
      typeof input.playerMessage !== 'string' ||
      input.playerMessage.length > 500 ||
      typeof input.delegation !== 'string'
    )
      return end(400)
    const output = await generate(input, controller.signal)
    end(200, output)
  } catch (err) {
    if (!controller.signal.aborted) {
      console.warn('Generation failed', err.message.slice(0, 130))
      end(503)
    }
    if (!ctx) await release()
  } finally {
    working = false
  }
})
server.listen(5182, '127.0.0.1', () => console.log('Local diplomacy ready · http://127.0.0.1:5182'))
