/**
 * Colina UGC Avatar Videos — Veo3 text-to-video + ElevenLabs audio
 *
 * Generates one 8s Veo3 clip per avatar (portrait 9:16),
 * then loops it to match the ElevenLabs VO duration via ffmpeg.
 *
 * Run: GOOGLE_API_KEY=xxx node --import tsx generate-colina-ugc.mts
 */

import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'
import { execSync } from 'child_process'

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY!
if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY required')

const VEO_MODEL = 'veo-3.0-generate-001'
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'

const AUDIO_DIR = '/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina'
const OUTPUT_DIR = '/Users/reinaldo/Documents/Marketing Frameworks/Sales Wingman/public/videos/colina'

interface Avatar {
  id: string
  audioFile: string
  outputFile: string
  duration: number  // seconds
  prompt: string
}

const AVATARS: Avatar[] = [
  {
    id: 'avo1-cluj-tech-parent',
    audioFile: path.join(AUDIO_DIR, 'avo1-cluj-tech-parent.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo1-cluj-tech-parent.mp4'),
    duration: 38,
    prompt: `Cinematic UGC portrait video, 9:16 vertical. Romanian man, mid-30s, dark hair, clean-cut, wearing a casual tech-company hoodie or simple crew neck. Standing or sitting in a modern home, warm ambient light from a window. He speaks directly to camera with measured confidence — the kind of person who thinks before he speaks. Natural skin texture, no dramatic makeup, no filters. Shallow depth of field, bokeh background. He is talking, mouth moving naturally. Shot on 35mm, warm golden-hour tone. Real, grounded, slightly self-aware. UGC style, not commercial.`,
  },
  {
    id: 'avo2-expat-parent',
    audioFile: path.join(AUDIO_DIR, 'avo2-expat-parent.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo2-expat-parent.mp4'),
    duration: 44,
    prompt: `Cinematic UGC portrait video, 9:16 vertical. Woman, early 30s, international look — could be Dutch, British, or Northern European. Light skin, natural hair pulled back casually, wearing a simple linen top. She is sitting in a cozy apartment, afternoon light, books or plants softly blurred in the background. She speaks to camera with quiet earnestness — like she is trusting the viewer with something real. Natural skin texture, no dramatic makeup. Shallow depth of field. Shot on 35mm, soft warm tones. UGC style, not commercial.`,
  },
  {
    id: 'avo3-alt-ed-believer',
    audioFile: path.join(AUDIO_DIR, 'avo3-alt-ed-believer.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo3-alt-ed-believer.mp4'),
    duration: 39,
    prompt: `Cinematic UGC portrait video, 9:16 vertical. Romanian woman, early 30s, dark hair down or loosely tied, wearing a simple cotton shirt. She is standing in a kitchen or living room — lived-in, real home with objects in the background. She speaks directly to camera with quiet conviction — the kind of person who has made a decision and does not need you to agree. Calm, grounded, a slight intensity behind the eyes. Natural skin texture, no dramatic makeup. Shot on 35mm, earthy warm tones. UGC style, not commercial.`,
  },
]

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function fetchJSON(url: string, method = 'GET', body?: object): Promise<any> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    }
    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try { resolve(JSON.parse(data)) }
        catch (e) { reject(new Error(`JSON parse error: ${data}`)) }
      })
    })
    req.on('error', reject)
    if (body) req.write(JSON.stringify(body))
    req.end()
  })
}

async function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: 'GET',
    }
    const file = fs.createWriteStream(dest)
    const req = https.request(options, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close()
        downloadFile(res.headers.location!, dest).then(resolve).catch(reject)
        return
      }
      res.pipe(file)
      file.on('finish', () => file.close(() => resolve()))
    })
    req.on('error', reject)
    req.end()
  })
}

async function generateVeo3Clip(prompt: string, tempPath: string): Promise<void> {
  console.log('  → Submitting to Veo3...')

  const endpoint = `${BASE_URL}/models/${VEO_MODEL}:predictLongRunning?key=${GOOGLE_API_KEY}`
  const body = {
    instances: [{ prompt }],
    parameters: {
      sampleCount: 1,
      aspectRatio: '9:16',
    },
  }

  const initRes = await fetchJSON(endpoint, 'POST', body)
  if (!initRes.name) throw new Error(`No operation name: ${JSON.stringify(initRes)}`)

  const operationName = initRes.name
  console.log(`  → Operation: ${operationName}`)

  // Poll until done (max 10 min)
  for (let i = 0; i < 120; i++) {
    await sleep(5000)
    const pollUrl = `${BASE_URL}/${operationName}?key=${GOOGLE_API_KEY}`
    const pollRes = await fetchJSON(pollUrl)

    if (pollRes.error) throw new Error(`Veo3 error: ${pollRes.error.message}`)

    if (pollRes.done) {
      const sample = pollRes.response?.generateVideoResponse?.generatedSamples?.[0]
      if (!sample?.video?.uri) throw new Error('No video URI in response')

      const videoUrl = sample.video.uri.includes('key=')
        ? sample.video.uri
        : `${sample.video.uri}&key=${GOOGLE_API_KEY}`

      console.log(`  → Downloading clip...`)
      await downloadFile(videoUrl, tempPath)
      console.log(`  → Clip saved: ${tempPath}`)
      return
    }

    if (i % 6 === 0) console.log(`  → Still generating... (${(i * 5)}s elapsed)`)
  }

  throw new Error('Veo3 timed out after 10 minutes')
}

function loopVideoToAudio(clipPath: string, audioPath: string, outputPath: string, duration: number) {
  console.log(`  → Looping ${duration}s with audio via ffmpeg...`)

  // Create loop list file for ffmpeg concat
  const listPath = clipPath + '.concat.txt'
  const loopsNeeded = Math.ceil(duration / 8) + 1
  const listContent = Array(loopsNeeded).fill(`file '${clipPath}'`).join('\n')
  fs.writeFileSync(listPath, listContent)

  const cmd = `ffmpeg -y \
    -f concat -safe 0 -i "${listPath}" \
    -i "${audioPath}" \
    -t ${duration} \
    -c:v libx264 -preset fast -crf 23 \
    -c:a aac -b:a 128k \
    -map 0:v:0 -map 1:a:0 \
    -shortest \
    "${outputPath}" 2>&1`

  try {
    execSync(cmd, { stdio: 'pipe' })
    fs.unlinkSync(listPath)
    console.log(`  → Final video: ${outputPath}`)
  } catch (e: any) {
    console.error(`ffmpeg error: ${e.stdout?.toString() || e.message}`)
    throw e
  }
}

async function processAvatar(avatar: Avatar): Promise<void> {
  console.log(`\n=== ${avatar.id} ===`)

  const tempClip = path.join('/tmp', `colina-veo3-${avatar.id}.mp4`)

  // Check if we already have the raw Veo3 clip cached
  if (fs.existsSync(tempClip)) {
    console.log(`  → Using cached Veo3 clip: ${tempClip}`)
  } else {
    await generateVeo3Clip(avatar.prompt, tempClip)
  }

  loopVideoToAudio(tempClip, avatar.audioFile, avatar.outputFile, avatar.duration)
  console.log(`  ✓ Done: ${path.basename(avatar.outputFile)}`)
}

async function main() {
  console.log('Colina UGC Avatar Video Generator')
  console.log('Veo3 text-to-video + ElevenLabs audio\n')

  // Run all three in sequence (Veo3 API rate limits make parallel risky)
  for (const avatar of AVATARS) {
    await processAvatar(avatar)
  }

  console.log('\n✓ All 3 UGC videos generated.')
  console.log('Next step: commit and deploy to Vercel.')
}

main().catch(err => {
  console.error('Fatal:', err.message)
  process.exit(1)
})
