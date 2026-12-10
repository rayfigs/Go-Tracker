/**
 * Colina UGC Avatar Videos for Benny Presentation — 3 New Avatars
 *
 * Process:
 *  1. Chunk each transcript into ~8s segments (~19 words at 145 WPM)
 *  2. Generate one Veo3 clip per segment (avatar appearing to speak that dialog)
 *  3. Concatenate all clips per avatar
 *  4. Overlay existing ElevenLabs audio (already generated, consistent voice per avatar)
 *  5. Trim to audio duration
 *
 * Run:
 *   cd /Users/reinaldo/Documents/Marketing\ Frameworks/VSL-Cinematic-Script-Generator
 *   GOOGLE_API_KEY=xxx node --import tsx generate-colina-benny-ugc.mts
 */

import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'
import { execSync } from 'child_process'

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY!
if (!GOOGLE_API_KEY) throw new Error('GOOGLE_API_KEY required')

const VEO_MODEL = 'veo-2.0-generate-001'
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'

const AUDIO_DIR = '/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina'
const OUTPUT_DIR = '/Users/reinaldo/Documents/Marketing Frameworks/Sales Wingman/public/videos/colina'
const CACHE_DIR = '/tmp/colina-veo3-benny'

// ~19 words per 8s clip at 145 WPM
const WORDS_PER_CHUNK = 19

interface AvatarConfig {
  id: string
  audioFile: string
  outputFile: string
  audioDuration: number  // seconds (from ffprobe)
  characterPrompt: string  // character description for Veo3
  transcript: string
}

const AVATARS: AvatarConfig[] = [
  {
    id: 'avo4-tech-parent-justify',
    audioFile: path.join(AUDIO_DIR, 'avo4-tech-parent-justify.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo4-tech-parent-justify.mp4'),
    audioDuration: 24.3,
    characterPrompt: `Cinematic UGC vertical portrait, 9:16. Woman, 35-40, professional but approachable, dark hair pulled back in low ponytail, wearing simple knit sweater or casual blazer. Sitting in home office or kitchen, warm natural light from window. She speaks directly to camera with quiet confidence, protective maternal energy. Natural skin texture, shallow depth of field, bokeh background. Shot on 35mm, warm golden tones. Real, grounded. UGC style.`,
    transcript: `My mother-in-law said I was being dramatic.

That sending Maya to Colina was unnecessary. That regular school worked just fine for her generation.

And then last week, Maya came home and showed me her coding project. She built a prototype that solved a problem she actually cared about. Not for a grade. Because she wanted to.

She's eight.

I don't need to justify this anymore. The results speak.`,
  },
  {
    id: 'avo5-expat-alt-ed',
    audioFile: path.join(AUDIO_DIR, 'avo5-expat-alt-ed.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo5-expat-alt-ed.mp4'),
    audioDuration: 23.6,
    characterPrompt: `Cinematic UGC vertical portrait, 9:16. Man, 32-38, international expat look, light stubble, wearing simple crew neck or casual button-down. Standing or sitting in modern living room, plants or books softly blurred in background, afternoon light. He speaks to camera with genuine enthusiasm, relaxed but engaged. Natural skin texture, shallow depth of field. Shot on 35mm, warm soft tones. UGC style.`,
    transcript: `My son used to hate Mondays.

Now? He's excited. Yesterday he told me about rockets. Not memorized facts, actual curiosity. Why they work, how propulsion changes with altitude.

Then he pivoted to business models. Then blockchain. All in the same conversation.

I'm not worried about test scores anymore. I'm watching him learn how to think. That's worth more than any report card.`,
  },
  {
    id: 'avo6-parent-grandparent-obj',
    audioFile: path.join(AUDIO_DIR, 'avo6-parent-grandparent-obj.mp3'),
    outputFile: path.join(OUTPUT_DIR, 'avo6-parent-grandparent-obj.mp4'),
    audioDuration: 24.5,
    characterPrompt: `Cinematic UGC vertical portrait, 9:16. Woman, 38-45, authoritative but warm, medium-length hair natural and loose, wearing simple linen shirt or soft knit. Sitting in kitchen or living room, lived-in home with real objects visible. She speaks directly to camera with protective conviction, slight intensity behind calm delivery. Natural skin texture, shallow depth of field. Shot on 35mm, earthy warm tones. UGC style.`,
    transcript: `My parents think I'm wasting money.

They keep asking when she'll learn "real subjects." But last month, my daughter pitched a startup idea to a room full of investors. Actual investors. She's ten.

She didn't just present slides. She answered questions. She defended her assumptions. She knew her numbers.

I'm not raising a straight-A student. I'm raising someone who can build something from nothing. That's the bet I'm making.`,
  },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function fetchJSON(url: string, method = 'GET', body?: object): Promise<any> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const options: https.RequestOptions = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method,
      headers: { 'Content-Type': 'application/json' },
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
    const options: https.RequestOptions = {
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

/**
 * Chunk a transcript into segments of ~wordsPerChunk words each.
 * Preserves natural sentence breaks where possible.
 */
function chunkTranscript(text: string, wordsPerChunk: number): string[] {
  // Flatten to sentences
  const sentences = text
    .split(/\n+/)
    .map(s => s.trim())
    .filter(s => s.length > 0)

  const chunks: string[] = []
  let currentChunk: string[] = []
  let currentWordCount = 0

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter(w => w.length > 0)

    // If adding this sentence would overflow and we already have content, flush
    if (currentWordCount > 0 && currentWordCount + words.length > wordsPerChunk * 1.4) {
      chunks.push(currentChunk.join(' '))
      currentChunk = []
      currentWordCount = 0
    }

    currentChunk.push(sentence)
    currentWordCount += words.length

    // If we've hit the target, flush
    if (currentWordCount >= wordsPerChunk) {
      chunks.push(currentChunk.join(' '))
      currentChunk = []
      currentWordCount = 0
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '))
  }

  return chunks
}

/**
 * Generate one Veo3 clip — purely visual, no dialog in prompt.
 * Veo3's audio generation triggers RAI filters when dialog is specified,
 * so we generate visual-only "person talking to camera" clips and overlay
 * ElevenLabs audio separately.
 *
 * clipIndex drives subtle visual variation (expression, gesture) across clips.
 */
async function generateVeo3Clip(
  characterPrompt: string,
  clipIndex: number,
  clipPath: string,
  retries = 3
): Promise<void> {
  // Vary visual mood slightly per segment to avoid identical clips
  const moods = [
    'speaking with quiet intensity, direct eye contact, slight pause before speaking',
    'speaking confidently, head tilting slightly, natural hand gesture near chest',
    'speaking earnestly, brief look away then back to camera, nodding slightly',
    'speaking with conviction, leaning slightly forward, measured delivery',
    'speaking thoughtfully, brief breath, then direct delivery to camera',
    'speaking openly, relaxed posture, genuine expression',
  ]
  const mood = moods[clipIndex % moods.length]
  const fullPrompt = `${characterPrompt} ${mood}. Mouth moving naturally, realistic talking motion, 8 second clip.`

  console.log(`    Submitting clip ${clipIndex + 1} to Veo3...`)

  const endpoint = `${BASE_URL}/models/${VEO_MODEL}:predictLongRunning?key=${GOOGLE_API_KEY}`
  const body = {
    instances: [{ prompt: fullPrompt }],
    parameters: {
      sampleCount: 1,
      aspectRatio: '9:16',
    },
  }

  let lastError: Error | null = null

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const initRes = await fetchJSON(endpoint, 'POST', body)
      if (!initRes.name) throw new Error(`No operation name: ${JSON.stringify(initRes)}`)

      const operationName = initRes.name
      console.log(`    Operation: ${operationName}`)

      // Poll up to 10 min
      for (let i = 0; i < 120; i++) {
        await sleep(5000)
        const pollUrl = `${BASE_URL}/${operationName}?key=${GOOGLE_API_KEY}`
        const pollRes = await fetchJSON(pollUrl)

        if (pollRes.error) throw new Error(`Veo3 error: ${pollRes.error.message}`)

        if (pollRes.done) {
          const genResp = pollRes.response?.generateVideoResponse

          // RAI filter: no video generated
          if (genResp?.raiMediaFilteredCount && genResp.raiMediaFilteredCount > 0) {
            const reason = genResp.raiMediaFilteredReasons?.[0] || 'RAI filter'
            throw new Error(`RAI filtered: ${reason.slice(0, 100)}`)
          }

          const sample = genResp?.generatedSamples?.[0]
          if (!sample?.video?.uri) throw new Error(`No video URI — response: ${JSON.stringify(pollRes.response).slice(0, 200)}`)

          const videoUrl = sample.video.uri.includes('key=')
            ? sample.video.uri
            : `${sample.video.uri}&key=${GOOGLE_API_KEY}`

          await downloadFile(videoUrl, clipPath)
          console.log(`    Clip saved: ${path.basename(clipPath)}`)
          return
        }

        if (i % 6 === 0 && i > 0) console.log(`    Still generating... (${i * 5}s)`)
      }

      throw new Error('Veo3 timed out after 10 minutes')
    } catch (err: any) {
      lastError = err
      console.error(`    Attempt ${attempt}/${retries} failed: ${err.message}`)
      if (attempt < retries) {
        console.log(`    Waiting 15s before retry...`)
        await sleep(15000)
      }
    }
  }

  throw lastError!
}

/**
 * Concatenate video clips and overlay audio + disclaimer text, trimmed to audioDuration.
 */
function assembleWithAudio(
  clipPaths: string[],
  audioPath: string,
  outputPath: string,
  audioDuration: number
): void {
  console.log(`  → Assembling ${clipPaths.length} clips + audio (${audioDuration}s)`)

  const listPath = outputPath + '.concat.txt'
  const listContent = clipPaths.map(p => `file '${p}'`).join('\n')
  fs.writeFileSync(listPath, listContent)

  // Disclaimer burned into bottom of frame
  const disclaimer = 'AI-Simulated Avatar'
  const drawtext = [
    `drawtext=text='${disclaimer}'`,
    `fontcolor=white@0.75`,
    `fontsize=28`,
    `fontfile=/System/Library/Fonts/Helvetica.ttc`,
    `x=(w-text_w)/2`,
    `y=h-80`,
    `box=1`,
    `boxcolor=black@0.35`,
    `boxborderw=10`,
  ].join(':')

  const cmd = `ffmpeg -y \
    -f concat -safe 0 -i "${listPath}" \
    -i "${audioPath}" \
    -t ${audioDuration} \
    -vf "${drawtext}" \
    -c:v libx264 -preset fast -crf 22 \
    -c:a aac -b:a 128k \
    -map 0:v:0 -map 1:a:0 \
    -shortest \
    "${outputPath}" 2>&1`

  try {
    execSync(cmd, { stdio: 'pipe' })
    fs.unlinkSync(listPath)
    console.log(`  ✓ Final video: ${outputPath}`)
  } catch (e: any) {
    const output = e.stdout?.toString() || e.stderr?.toString() || e.message
    console.error(`ffmpeg error: ${output}`)
    throw e
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function processAvatar(avatar: AvatarConfig): Promise<void> {
  console.log(`\n${'═'.repeat(60)}`)
  console.log(`Avatar: ${avatar.id}`)
  console.log(`${'═'.repeat(60)}`)

  // Check audio exists
  if (!fs.existsSync(avatar.audioFile)) {
    throw new Error(`Audio file missing: ${avatar.audioFile}`)
  }

  // Ensure cache dir exists
  const avatarCacheDir = path.join(CACHE_DIR, avatar.id)
  fs.mkdirSync(avatarCacheDir, { recursive: true })

  // Chunk the transcript
  const chunks = chunkTranscript(avatar.transcript, WORDS_PER_CHUNK)
  console.log(`\n${chunks.length} segments:`)
  chunks.forEach((c, i) => {
    const wc = c.split(/\s+/).length
    console.log(`  [${i + 1}] (${wc}w) "${c.slice(0, 70)}${c.length > 70 ? '...' : ''}"`)
  })

  // Generate Veo3 clip for each chunk
  const clipPaths: string[] = []

  for (let i = 0; i < chunks.length; i++) {
    const clipPath = path.join(avatarCacheDir, `clip-${String(i + 1).padStart(2, '0')}.mp4`)

    if (fs.existsSync(clipPath)) {
      console.log(`\n  [${i + 1}/${chunks.length}] Using cached: ${path.basename(clipPath)}`)
    } else {
      console.log(`\n  [${i + 1}/${chunks.length}] Generating Veo3 clip...`)
      await generateVeo3Clip(avatar.characterPrompt, i, clipPath)
    }

    clipPaths.push(clipPath)
  }

  // Assemble clips + audio
  console.log(`\n  Assembling final video...`)
  assembleWithAudio(clipPaths, avatar.audioFile, avatar.outputFile, avatar.audioDuration)
}

async function main() {
  console.log('Colina UGC Avatar Video Generator — Benny Presentation')
  console.log('Multi-clip Veo3 + ElevenLabs audio pipeline\n')

  fs.mkdirSync(CACHE_DIR, { recursive: true })
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })

  // Run avatars sequentially (Veo3 API rate limits)
  for (const avatar of AVATARS) {
    await processAvatar(avatar)
  }

  console.log('\n✓ All 3 UGC videos generated for Benny presentation.')
  console.log(`Output: ${OUTPUT_DIR}`)
}

main().catch(err => {
  console.error('Fatal:', err.message)
  process.exit(1)
})
