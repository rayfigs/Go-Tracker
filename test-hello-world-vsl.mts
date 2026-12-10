/**
 * Hello World VSL Test
 *
 * Uses the exact same pipeline as generate-colina-benny-ugc.mts:
 *  1. Generate audio via ElevenLabs
 *  2. Generate one Veo3 video clip (single chunk since "hello world" is short)
 *  3. Overlay audio + brand watermark, trim to audio duration
 *
 * Run:
 *   cd /Users/reinaldo/Documents/Marketing\ Frameworks/VSL-Cinematic-Script-Generator
 *   source ~/Documents/Marketing\ Frameworks/ClaudeClaw/claudeclaw/.env
 *   GOOGLE_API_KEY=$GOOGLE_API_KEY ELEVENLABS_API_KEY=$ELEVENLABS_API_KEY node --import tsx test-hello-world-vsl.mts
 */

import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'
import { execSync } from 'child_process'

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY!
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY!
if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY required')
if (!ELEVENLABS_API_KEY) throw new Error('ELEVENLABS_API_KEY required')

const VEO_MODEL = 'veo-2.0-generate-001'
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'

// ElevenLabs voice ID for Bella (your standard voice)
const ELEVEN_VOICE_ID = 'hpp4J3VqNfWAUOO0d1Us' // Bella - Professional, Bright, Warm
const ELEVEN_MODEL = 'eleven_multilingual_v2'

const TRANSCRIPT = 'Hello world.'
const OUTPUT_DIR = '/Users/reinaldo/Documents/Clients/test-renders'
const CACHE_DIR = '/tmp/vsl-hello-world-test'

const CHARACTER_PROMPT = `Cinematic UGC vertical portrait, 9:16. Person, 30-40, friendly approachable look, casual professional attire. Sitting in modern home office, warm natural light from window. Speaking directly to camera with genuine warmth. Natural skin texture, shallow depth of field. Shot on 35mm, warm tones. UGC style.`

fs.mkdirSync(OUTPUT_DIR, { recursive: true })
fs.mkdirSync(CACHE_DIR, { recursive: true })

const audioPath = path.join(CACHE_DIR, 'hello.mp3')
const videoPath = path.join(CACHE_DIR, 'hello.mp4')
const finalPath = path.join(OUTPUT_DIR, 'vsl-hello-world.mp4')

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)) }

function fetchJSON(url: string, method = 'GET', body?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const opts: https.RequestOptions = {
      hostname: u.hostname,
      port: 443,
      path: u.pathname + u.search,
      method,
      headers: { 'Content-Type': 'application/json' }
    }
    const req = https.request(opts, res => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try {
          resolve(JSON.parse(data))
        } catch (e) {
          reject(new Error(`Parse error: ${data.slice(0, 200)}`))
        }
      })
    })
    req.on('error', reject)
    if (body) req.write(JSON.stringify(body))
    req.end()
  })
}

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest)
    const req = https.get(url, res => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        file.close()
        downloadFile(res.headers.location!, dest).then(resolve).catch(reject)
        return
      }
      res.pipe(file)
      file.on('finish', () => file.close(() => resolve()))
    })
    req.on('error', reject)
  })
}

// === STEP 1: Generate ElevenLabs audio ===
async function generateAudio(): Promise<number> {
  console.log('[1/3] Generating ElevenLabs audio...')

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID}`
  const body = {
    text: TRANSCRIPT,
    model_id: ELEVEN_MODEL,
    voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.5, use_speaker_boost: true }
  }

  const buf = await new Promise<Buffer>((resolve, reject) => {
    const u = new URL(url)
    const opts: https.RequestOptions = {
      hostname: u.hostname,
      port: 443,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY,
        'Accept': 'audio/mpeg'
      }
    }
    const req = https.request(opts, res => {
      if (res.statusCode !== 200) {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => reject(new Error(`ElevenLabs ${res.statusCode}: ${data}`)))
        return
      }
      const chunks: Buffer[] = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => resolve(Buffer.concat(chunks)))
    })
    req.on('error', reject)
    req.write(JSON.stringify(body))
    req.end()
  })

  fs.writeFileSync(audioPath, buf)
  const probe = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`).toString().trim()
  const duration = parseFloat(probe)
  console.log(`  Audio saved: ${audioPath} (${duration.toFixed(2)}s, ${buf.length} bytes)`)
  return duration
}

// === STEP 2: Generate Veo3 clip ===
async function generateVeo3(): Promise<void> {
  console.log('[2/3] Generating Veo3 clip...')

  const fullPrompt = `${CHARACTER_PROMPT} Speaking warmly with a brief greeting. Mouth moving naturally, realistic talking motion, 8 second clip.`

  const endpoint = `${BASE_URL}/models/${VEO_MODEL}:predictLongRunning?key=${GOOGLE_API_KEY}`
  const body = {
    instances: [{ prompt: fullPrompt }],
    parameters: { sampleCount: 1, aspectRatio: '9:16' }
  }

  const initRes = await fetchJSON(endpoint, 'POST', body)
  if (!initRes.name) throw new Error(`No operation: ${JSON.stringify(initRes)}`)

  const operationName = initRes.name
  console.log(`  Operation: ${operationName}`)

  for (let i = 0; i < 120; i++) {
    await sleep(5000)
    const pollRes = await fetchJSON(`${BASE_URL}/${operationName}?key=${GOOGLE_API_KEY}`)
    if (pollRes.error) throw new Error(`Veo3: ${pollRes.error.message}`)

    if (pollRes.done) {
      const genResp = pollRes.response?.generateVideoResponse
      if (genResp?.raiMediaFilteredCount > 0) {
        throw new Error(`RAI filtered: ${genResp.raiMediaFilteredReasons?.[0]}`)
      }
      const sample = genResp?.generatedSamples?.[0]
      if (!sample?.video?.uri) throw new Error('No video URI')

      const videoUrl = sample.video.uri.includes('key=')
        ? sample.video.uri
        : `${sample.video.uri}&key=${GOOGLE_API_KEY}`

      await downloadFile(videoUrl, videoPath)
      console.log(`  Video saved: ${videoPath}`)
      return
    }

    if (i % 6 === 0 && i > 0) console.log(`  Still generating... (${i * 5}s)`)
  }

  throw new Error('Veo3 timed out after 10 minutes')
}

// === STEP 3: Overlay audio + branding, trim ===
function composite(audioDuration: number): void {
  console.log('[3/3] Compositing final video...')

  const cmd = [
    'ffmpeg', '-y',
    '-i', `"${videoPath}"`,
    '-i', `"${audioPath}"`,
    '-filter_complex',
    `"[0:v]trim=duration=${audioDuration},setpts=PTS-STARTPTS,drawtext=text='AI-Simulated Avatar':fontcolor=white:fontsize=28:x=(w-text_w)/2:y=h-100:fontfile=/System/Library/Fonts/Helvetica.ttc:alpha=0.6,drawtext=text='reinaldofigueroa.com':fontcolor=#FFB800:fontsize=22:x=w-text_w-30:y=h-50:fontfile=/System/Library/Fonts/Helvetica.ttc:alpha=0.6[v]"`,
    '-map', '"[v]"',
    '-map', '1:a',
    '-c:v', 'libx264',
    '-c:a', 'aac',
    '-pix_fmt', 'yuv420p',
    '-shortest',
    `"${finalPath}"`
  ].join(' ')

  execSync(cmd, { stdio: 'inherit' })
  console.log(`  Final: ${finalPath}`)
}

// === RUN ===
(async () => {
  try {
    const audioDuration = await generateAudio()
    await generateVeo3()
    composite(audioDuration)
    console.log(`\nDone. Open: ${finalPath}`)
    execSync(`open "${finalPath}"`)
  } catch (err: any) {
    console.error(`FAILED: ${err.message}`)
    process.exit(1)
  }
})()
