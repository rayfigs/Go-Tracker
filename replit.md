# VSL Generator

AI-powered Video Sales Letter script generator with storyboards and image generation.

## Overview

This application generates V4-caliber video sales letter scripts using Claude AI. It extracts VSL elements from business descriptions, generates professional scripts with the V4 framework, creates visual storyboards with scene-by-scene breakdowns, and supports multiple image generation providers.

## Features

- **Script Generation**: Extracts VSL elements and generates scripts with visceral hooks, nested loops, sticky metaphors, and guided visualization closes
- **Storyboard Generation**: Creates scene-by-scene storyboards with shot types, camera movements, dialog, and timing
- **Image Generation**: Supports fal.ai, OpenAI DALL-E, Stability AI, and Replicate for generating scene images
- **Export Options**: JSON, CSV, image prompts, voice script with timing, and Notch format

## Architecture

### Frontend (React + TypeScript)
- `client/src/pages/home.tsx` - Main application page with tab navigation
- `client/src/components/vsl/` - VSL-specific components:
  - `business-info-form.tsx` - Input form for business details
  - `script-viewer.tsx` - Displays extracted elements and generated scripts
  - `storyboard-viewer.tsx` - Visualizes the storyboard sections and scenes
  - `scene-card.tsx` - Individual scene display with image generation
  - `export-panel.tsx` - Export functionality in multiple formats
  - `settings-dialog.tsx` - API key configuration for image providers

### Backend (Express + Node.js)
- `server/routes.ts` - API endpoints for script generation with streaming SSE responses
- Uses Claude AI (claude-sonnet-4-5) via Replit AI Integrations

### Data Models (shared/schema.ts)
- `VSLElements` - Extracted elements from business description
- `Script` - Generated script sections
- `StoryboardSection` - Section with scenes
- `Scene` - Individual scene details

## API Endpoints

- `POST /api/vsl/elements` - Generate VSL elements (streaming)
- `POST /api/vsl/script` - Generate script from elements (streaming)
- `POST /api/vsl/storyboard` - Generate storyboard from script (streaming)
- `POST /api/vsl/generate-image` - Generate image for a scene

## Design System

- Dark theme by default with light mode support
- Purple primary color (262 83% 58%)
- Inter font for UI, JetBrains Mono for code
- Consistent spacing and card-based layouts

## User Preferences

- Theme preference stored in localStorage
- API keys for image providers stored locally
- Settings persist across sessions

## Recent Changes

- Initial implementation of VSL Generator (January 2026)
- Added streaming responses for real-time feedback during generation
- Implemented error handling with toast notifications
- Added support for multiple image generation providers
