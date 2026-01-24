# VSL & Cinematic Script Generator

AI-powered Video Sales Letter and Cinematic Film script generator with storyboards and image generation.

## Overview

This application generates professional video scripts using Claude AI. It supports two formats:

1. **VSL Format (V4 Framework)**: Traditional video sales letter scripts with visceral hooks, nested loops, sticky metaphors, and guided visualization closes
2. **Cinematic Format (Hype Jet 8.2)**: High-retention cinematic films with pattern interrupts, micro-turns every 5-7 seconds, and emotional payoffs

## Features

- **Dual Format Support**: Switch between VSL and Cinematic script formats
- **Script Generation**: Extracts story elements and generates scripts based on chosen format
- **Storyboard Generation**: Creates scene-by-scene storyboards with shot types, camera movements, dialog, and timing
- **Image Generation**: Supports fal.ai, OpenAI DALL-E, Stability AI, and Replicate for generating scene images
- **Multiple Visual Styles**: 35mm film, oil painting, stop motion, comic book, storybook, and more
- **Export Options**: JSON, CSV, image prompts, voice script with timing, and Notch format
- **Location-Grounded Imagery**: Set a real-world address to ground all visuals in authentic architectural and regional details
- **Aspect Ratio Control**: Choose landscape (16:9), portrait (9:16), or square (1:1) framing for storyboard images
- **Aspect Ratio Prompt Overrides**: Create aspect-specific prompt variations (e.g., portrait top/bottom split vs landscape left/right split) without losing base prompts
- **AI Prompt Refinement**: Use natural language feedback to refine scene image prompts with Claude AI (includes image vision for context-aware refinement)
- **Character Profiles**: Define recurring characters with detailed descriptions for visual consistency across scenes
- **Reference Images**: Upload photos of locations or inspiration images to guide visual generation, with support for linking specific references to individual scenes
- **Scene Prompt Editing**: Manually edit or AI-refine image prompts for each scene
- **Text Layer Editor**: Add post-production text overlays separate from AI-generated images
- **Voiceover Generation**: Generate AI voiceovers from scene dialog using ElevenLabs API
- **Animatic Export**: Combine storyboard images with voiceover audio into an MP4 video using FFmpeg

## Script Formats

### VSL Format (V4 Framework)
- Visceral Hook
- Problem Agitation
- Solution Introduction
- Unique Mechanism
- Benefits Stack
- Social Proof
- Offer Stack
- Guarantee
- Guided Visualization Close
- Urgency Close

### Cinematic Format (Hype Jet 8.2)
- Stimulation (0-2s): Pattern interrupt - 1 scene, ~2 seconds
- Captivation (2-6s): Curiosity + stakes - 1 scene, ~4 seconds
- Anticipation (6-70%): Escalation with micro-turns every 5-7 seconds - 4-7 scenes
- Validation (70-83%): Payoff/reveal - 2+ scenes
- Affection + Revelation (83-100%): Emotional imprint - 2+ scenes

## Architecture

### Frontend (React + TypeScript)
- `client/src/pages/home.tsx` - Main application page with tab navigation
- `client/src/components/vsl/` - Script-specific components:
  - `business-info-form.tsx` - Input form with format selector (VSL/Cinematic)
  - `script-viewer.tsx` - Displays extracted elements and generated scripts
  - `storyboard-viewer.tsx` - Visualizes the storyboard sections and scenes
  - `scene-card.tsx` - Individual scene display with image generation
  - `export-panel.tsx` - Export functionality in multiple formats
  - `settings-dialog.tsx` - API key configuration for image and voice providers
  - `animatic-panel.tsx` - Voice generation and video export controls

### Backend (Express + Node.js)
- `server/routes.ts` - API endpoints for script generation with streaming SSE responses
- Uses Claude AI (claude-sonnet-4-5-20250514) via Replit AI Integrations

### Data Models (shared/schema.ts)
- `VSLElements` / `CinematicElements` - Extracted elements from descriptions
- `Script` / `CinematicScript` - Generated script structures
- `StoryboardSection` - Section with scenes
- `Scene` - Individual scene details

## API Endpoints

- `POST /api/vsl/elements` - Generate VSL/Cinematic elements (streaming)
- `POST /api/vsl/script` - Generate script from elements (streaming)
- `POST /api/vsl/storyboard` - Generate storyboard from script (streaming)
- `POST /api/vsl/generate-image` - Generate image for a scene
- `POST /api/vsl/refine-prompt` - Refine image prompt using natural language feedback
- `POST /api/vsl/generate-voice` - Generate voiceover audio using ElevenLabs
- `POST /api/vsl/generate-animatic` - Generate animatic video combining images with audio

## Design System

- Dark theme by default with light mode support
- Purple primary color (262 83% 58%)
- Inter font for UI, JetBrains Mono for code
- Consistent spacing and card-based layouts

## User Preferences

- Theme preference stored in localStorage
- API keys for image providers stored locally
- Settings persist across sessions

## Project Persistence

Projects are saved to a PostgreSQL database. The system stores:
- Project name and metadata
- Product name and business description
- Script format, length, and visual style settings
- Generated elements, script, and storyboard (as JSON)
- Created and updated timestamps

## Recent Changes

- Added global scene numbering - scenes are now numbered sequentially across all sections (Scene 1, 2, 3... instead of resetting per section) (January 2026)
- Fixed cinematic section ordering - sections now display in correct Hype Jet 8.2 sequence: Stimulation → Captivation → Anticipation → Validation → Affection Revelation (January 2026)
- Fixed cinematic storyboard section-specific duration normalization - Anticipation section now correctly generates 4-7 scenes at 5-7s each instead of scaling down to 2s (January 2026)
- Added real-time progress updates for animatic video generation using Server-Sent Events (January 2026)
- Added timeout handling for FFmpeg operations to prevent indefinite hangs (January 2026)
- Fixed animatic timing synchronization - scene durations now scale and reconcile to match target script length exactly (January 2026)
- Added audio padding - voice audio is padded with silence using FFmpeg apad filter to match scene durations (January 2026)
- Added animatic video export with FFmpeg - combines storyboard images and voiceovers into MP4 video (January 2026)
- Added ElevenLabs voiceover generation from scene dialog (January 2026)
- Added aspect ratio-specific prompt overrides - each aspect ratio can have its own prompt without affecting others (January 2026)
- Added scene-linked reference images with drag-and-drop multi-file upload (January 2026)
- Added AI prompt refinement feature for natural language feedback on scene prompts (January 2026)
- Added character profiles system for consistent characters across scenes (January 2026)
- Improved reference images visibility with clear guidance when project not saved (January 2026)
- Added location field for grounding storyboard visuals in real-world addresses (January 2026)
- Added aspect ratio selector (landscape 16:9, portrait 9:16, square 1:1) for storyboard images (January 2026)
- Added project save/load functionality with database persistence (January 2026)
- Added Cinematic format (Hype Jet 8.2) alongside VSL format (January 2026)
- Increased max_tokens to 16384 for longer scripts
- Added 60s and 90s duration options for cinematic format
- Added new visual styles: 35mm film, oil painting, stop motion, comic book, storybook
- Improved streaming response handling and error feedback
