/**
 * Generate ElevenLabs audio for Benny's 3 new Colina avatars
 *
 * Run:
 *   cd /Users/reinaldo/Documents/Marketing\ Frameworks/VSL-Cinematic-Script-Generator
 *   ELEVENLABS_API_KEY=xxx node --import tsx generate-elevenlabs-audio-benny.mts
 */

import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY!
if (!ELEVENLABS_API_KEY) throw new Error('ELEVENLABS_API_KEY required')

const OUTPUT_DIR = '/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina'

interface AudioScript {
  id: string
  voiceId: string  // ElevenLabs voice ID
  text: string
}

// Voice IDs from ElevenLabs
// rachel: '21m00Tcm4TlvDq8ikWAM' - Calm, clear female
// domi: 'AZnzlk1XvdvUeBnXmlld' - Strong, assertive female
// adam: 'pNInz6obpgDQGcFmaJgB' - Deep, warm male
const SCRIPTS: AudioScript[] = [
  {
    id: 'avo4-tech-parent-justify',
    voiceId: '21m00Tcm4TlvDq8ikWAM',  // rachel - calm, clear female
    text: `My mother-in-law said I was being dramatic.

That sending Maya to Colina was unnecessary. That regular school worked just fine for her generation.

And then last week, Maya came home and showed me her coding project. She built a prototype that solved a problem she actually cared about. Not for a grade. Because she wanted to.

She's eight.

I don't need to justify this anymore. The results speak.`,
  },
  {
    id: 'avo5-expat-alt-ed',
    voiceId: 'pNInz6obpgDQGcFmaJgB',  // Adam (warm male)
    text: `My son used to hate Mondays.

Now? He's excited. Yesterday he told me about rockets. Not memorized facts, actual curiosity. Why they work, how propulsion changes with altitude.

Then he pivoted to business models. Then blockchain. All in the same conversation.

I'm not worried about test scores anymore. I'm watching him learn how to think. That's worth more than any report card.`,
  },
  {
    id: 'avo6-parent-grandparent-obj',
    voiceId: 'AZnzlk1XvdvUeBnXmlld',  // domi - strong, assertive female
    text: `My parents think I'm wasting money.

They keep asking when she'll learn "real subjects." But last month, my daughter pitched a startup idea to a room full of investors. Actual investors. She's ten.

She didn't just present slides. She answered questions. She defended her assumptions. She knew her numbers.

I'm not raising a straight-A student. I'm raising someone who can build something from nothing. That's the bet I'm making.`,
  },
]

async function generateAudio(voiceId: string, text: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`
    const body = JSON.stringify({
      text,
      model_id: 'eleven_monolingual_v1',
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
      },
    })

    const options: https.RequestOptions = {
      hostname: 'api.elevenlabs.io',
      path: `/v1/text-to-speech/${voiceId}`,
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }

    const file = fs.createWriteStream(outputPath)
    const req = https.request(options, (res) => {
      if (res.statusCode !== 200) {
        let errorData = ''
        res.on('data', chunk => errorData += chunk)
        res.on('end', () => reject(new Error(`ElevenLabs error ${res.statusCode}: ${errorData}`)))
        return
      }

      res.pipe(file)
      file.on('finish', () => {
        file.close()
        console.log(`✓ Generated: ${path.basename(outputPath)}`)
        resolve()
      })
    })

    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

async function main() {
  console.log('Generating ElevenLabs audio for Benny presentation...\n')

  fs.mkdirSync(OUTPUT_DIR, { recursive: true })

  for (const script of SCRIPTS) {
    const outputPath = path.join(OUTPUT_DIR, `${script.id}.mp3`)

    if (fs.existsSync(outputPath)) {
      console.log(`⊘ Skipping (exists): ${path.basename(outputPath)}`)
      continue
    }

    console.log(`Generating: ${script.id}...`)
    await generateAudio(script.voiceId, script.text, outputPath)

    // Rate limit: wait 1s between requests
    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  console.log('\n✓ All audio files generated.')
  console.log(`Location: ${OUTPUT_DIR}`)
}

main().catch(err => {
  console.error('Fatal:', err.message)
  process.exit(1)
})
