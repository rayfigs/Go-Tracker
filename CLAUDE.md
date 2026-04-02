# VSL Cinematic Script Generator

AI-powered Video Sales Letter and Cinematic Script Generator for marketers and content creators.

## Project Overview

This application generates professional video scripts, storyboards, and animatics using two distinct frameworks:

- **VSL Format (V4 Framework)**: Traditional video sales letter scripts with copywriting elements (hook, problem, solution, benefits, social proof, offer, guarantee, urgency)
- **Cinematic Format (Hype Jet 8.2)**: High-retention short films using pattern interrupts and micro-turns for maximum engagement

### Key Features
- AI script element extraction from business descriptions
- Scene-by-scene storyboard generation with shot types and camera movements
- Image generation via multiple providers (fal.ai, OpenAI DALL-E, Stability AI, Replicate)
- **Image-to-video generation** via multiple providers (Runway ML, Kling AI, Luma Dream Machine)
- Voiceover generation using ElevenLabs
- Animatic video export combining images with audio (FFmpeg)
- **After Effects bundle export** (ZIP with organized assets, manifest, and text overlays)
- AI prompt refinement with vision capability
- Character profiles for visual consistency
- Reference image uploads linked to scenes
- Multi-aspect ratio support (16:9, 9:16, 1:1)
- Project persistence via PostgreSQL

## Tech Stack

**Frontend**: React 18, TypeScript, Vite, TailwindCSS, Radix UI, React Query, React Hook Form, Wouter

**Backend**: Express.js 5, Node.js, Drizzle ORM, PostgreSQL (Neon)

**AI/APIs**: Anthropic Claude, ElevenLabs, multiple image providers, multiple video providers (Runway, Kling, Luma)

**Build**: Vite (frontend), ESBuild (server bundle)

## Project Structure

```
├── client/src/
│   ├── pages/home.tsx           # Main app - state management & tab navigation
│   ├── components/
│   │   ├── vsl/                 # Domain components (forms, viewers, panels)
│   │   └── ui/                  # Radix UI wrapper components
│   ├── hooks/                   # Custom React hooks
│   └── lib/                     # Query client, theme, utilities
├── server/
│   ├── index.ts                 # Express app setup
│   ├── routes.ts                # API endpoints (~2000 lines)
│   ├── storage.ts               # Database access layer
│   └── replit_integrations/     # Anthropic, storage, batch integrations
├── shared/
│   └── schema.ts                # Zod schemas for all data models
└── script/build.ts              # Production bundler
```

## Commands

```bash
npm run dev      # Development server (port 5000)
npm run build    # Production build
npm run start    # Run production server
npm run check    # TypeScript type checking
npm run db:push  # Sync Drizzle schema to database
```

## Environment Variables

- `DATABASE_URL` - PostgreSQL connection string (required)
- `PORT` - Server port (default: 5000)
- `AI_INTEGRATIONS_ANTHROPIC_API_KEY` - Claude API key
- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` - Claude API endpoint

## API Endpoints

All generation endpoints use Server-Sent Events (SSE) for streaming responses:

| Endpoint | Description |
|----------|-------------|
| `POST /api/vsl/elements` | Extract story elements from business description |
| `POST /api/vsl/script` | Generate VSL or Cinematic script |
| `POST /api/vsl/storyboard` | Generate scene-by-scene storyboards |
| `POST /api/vsl/generate-image` | Create image for specific scene |
| `POST /api/vsl/generate-video` | Create video clip from scene image (SSE streaming) |
| `POST /api/vsl/refine-prompt` | AI prompt refinement with vision |
| `POST /api/vsl/generate-voice` | ElevenLabs voiceover generation |
| `POST /api/vsl/generate-animatic` | FFmpeg video from images & audio |
| `POST /api/vsl/export-ae-bundle` | Export After Effects bundle (SSE streaming) |
| `GET/POST/PUT/DELETE /api/projects` | Project CRUD operations |
| `GET/POST/PUT /api/projects/:id/reference-images` | Reference image management |

## Key Patterns

### Streaming SSE Responses
All AI endpoints stream responses via Server-Sent Events. Client reads chunks for real-time UI updates, final JSON appended with `done: true`.

### Zod Schema Validation
All data shapes defined in `/shared/schema.ts`. TypeScript types inferred via `z.infer<typeof>`.

### React Query for Server State
TanStack Query for caching. Custom functions in `/client/src/lib/queryClient.ts`.

### localStorage for Settings
- `vsl-ui-theme` - Theme preference
- `vsl-settings` - API keys and configuration

### Database Access
Drizzle ORM with storage interface pattern (`IStorage`, `DatabaseStorage`). Tables: `projects`, `reference_images`.

## Data Models

Core schemas in `/shared/schema.ts`:
- `VSLElements` / `CinematicElements` - Extracted story components
- `Script` / `CinematicScript` - Generated script content
- `StoryboardSection` - Groups related scenes
- `Scene` - Individual visual moment with dialog, duration, image prompt, video URL
- `CharacterProfile` - Recurring character definitions
- `Project` - Saved project with all content
- `ReferenceImage` - Uploaded images linked to scenes

### Scene Fields
The Scene model includes:
- `imageUrl` / `imageUrlOverrides` - Generated images per aspect ratio
- `videoUrl` / `videoUrlOverrides` - Generated video clips per aspect ratio
- `voiceUrl` - Generated voiceover audio
- `textOverlays` - Post-production captions

## Cinematic Section Order (Hype Jet 8.2)

The cinematic script follows this specific pacing:
1. Stimulation
2. Captivation
3. Anticipation
4. Validation
5. Affection Revelation

## Naming Conventions

- Component files: kebab-case (`business-info-form.tsx`)
- Component exports: PascalCase (`BusinessInfoForm`)
- Types: PascalCase with `type` or `interface`
- API responses: SSE format `data: JSON\n\n`

## Development Notes

- Node 20 required
- FFmpeg required for animatic generation
- PostgreSQL 16 for database
- Dark theme by default, light mode supported
- Primary color: HSL(262, 83%, 58%) - Purple

## Video Generation Providers

Settings tab in UI allows configuration of video providers:
- **Runway ML** - Gen-3 Alpha Turbo, supports 5-10 second clips
- **Kling AI** - Fast generation, up to 5 second clips
- **Luma Dream Machine** - Uses keyframes approach

Each provider uses async polling for job completion (30-180 second generation times).

## After Effects Export Bundle

The AE Bundle export creates a ZIP containing:
```
/images/{sceneNumber}_{aspectRatio}.{ext}
/videos/{sceneNumber}_{aspectRatio}.mp4
/audio/{sceneNumber}_voice.mp3
manifest.json    # Timeline, scene metadata, asset paths
text-overlays.json  # Text layer data for AE
```

The manifest includes full timeline data with start times, durations, and asset references for each scene.

## StoryFinding Integration (Muse Methodology)

The system now incorporates narrative quality standards from the Muse StoryFinding methodology:

### True Beat Test
Every storyboard scene is validated against:
- **Consequence**: Does this moment close doors? Make something irreversible?
- **Pressure**: Does it force a choice visible on screen?
- **Identity**: Does it put belief or identity under threat?
- **Necessity**: Can it be removed without changing the story?

### Visceral Standards
Image prompts are enforced to include:
- **Physical behavior**: Hands shaking, jaw clenched, shoulders hunched
- **Specific props**: Phone, ring, photo, letter, key
- **Real environment**: Bathroom mirror, kitchen counter, car dashboard

### Abstract-to-Concrete Translations
The system automatically converts abstract emotions to filmable behaviors:
- "feeling nervous" → "hands trembling slightly, fingers fidgeting with object"
- "receives bad news" → "face frozen mid-expression, phone pressed to ear"
- "realizes the truth" → "hand covering mouth, eyes wide, body frozen"

### Related Documentation
- `CINEMATIC_WORKFLOW.md` - Story-first workflow methodology
- `STORYFINDING_INTEGRATION.md` - Full integration plan with Muse framework
- Export Panel "Simple Prompts" - Clean prompts for Midjourney/SDXL
