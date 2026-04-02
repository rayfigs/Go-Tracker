import { useState } from "react";
import { API_BASE, buildHeaders } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Download, FileJson, FileSpreadsheet, Image, Mic, Film, CheckCircle2, Copy, Package, Loader2, Wand2, Clapperboard } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { VSLElements, CinematicElements, StoryfindingElements, Script, CinematicScript, StoryboardSection, ExportFormat, ScriptFormat, AspectRatio, VisualStyle, Settings } from "@shared/schema";

type Elements = VSLElements | CinematicElements | StoryfindingElements;
type AnyScript = Script | CinematicScript;

interface ExportPanelProps {
  productName: string;
  elements: Elements | null;
  script: AnyScript | null;
  storyboard: StoryboardSection[] | null;
  scriptFormat: ScriptFormat;
  aspectRatio: AspectRatio;
  visualStyle?: VisualStyle;
  location?: string;
  settings?: Settings;
}

const exportOptions: { format: ExportFormat; label: string; description: string; icon: React.ElementType }[] = [
  { format: "higgsfield", label: "Higgsfield", description: "Production pack for Higgsfield", icon: Clapperboard },
  { format: "json", label: "JSON", description: "Full project data", icon: FileJson },
  { format: "csv", label: "CSV", description: "Production spreadsheet", icon: FileSpreadsheet },
  { format: "image-prompts", label: "Full Prompts", description: "Original AI prompts", icon: Image },
  { format: "simple-prompts", label: "Simple", description: "Clean prompts for MJ/SDXL", icon: Wand2 },
  { format: "voice-script", label: "Voice", description: "With timing markers", icon: Mic },
  { format: "ae-bundle", label: "AE Bundle", description: "After Effects / Premiere", icon: Package },
];

export function ExportPanel({
  productName,
  elements,
  script,
  storyboard,
  scriptFormat,
  aspectRatio,
  visualStyle,
  location,
  settings,
}: ExportPanelProps) {
  const { toast } = useToast();
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);
  const [isGeneratingBundle, setIsGeneratingBundle] = useState(false);
  const [bundleProgress, setBundleProgress] = useState({ step: "", current: 0, total: 0 });
  const isVSL = scriptFormat === "vsl";

  if (!storyboard) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Download className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Storyboard Yet</h3>
            <p className="text-muted-foreground">
              Complete all previous steps to export your {isVSL ? "VSL" : "cinematic"} project.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const generateExport = (format: ExportFormat): string => {
    const project = {
      productName,
      scriptFormat,
      elements,
      script,
      storyboard,
      exportedAt: new Date().toISOString(),
    };

    switch (format) {
      case "json":
        return JSON.stringify(project, null, 2);
      
      case "csv":
        return generateCSV(storyboard);
      
      case "image-prompts":
        return generateImagePrompts(storyboard);

      case "simple-prompts":
        return generateSimplePrompts(storyboard);

      case "voice-script":
        return generateVoiceScript(script, storyboard, scriptFormat);
      
      case "notch":
        return generateNotchFormat(storyboard);

      case "higgsfield":
        return generateHiggsfield(storyboard);

      case "ae-bundle":
        // AE bundle is handled separately with streaming
        return "After Effects bundle export - click Download to generate";

      default:
        return "";
    }
  };

  const handleAEBundleExport = async () => {
    if (!storyboard) return;

    setIsGeneratingBundle(true);
    setBundleProgress({ step: "Starting...", current: 0, total: 0 });

    try {
      const response = await fetch(`${API_BASE}/api/vsl/export-ae-bundle`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          storyboard,
          productName,
          aspectRatio,
          scriptFormat,
        }),
      });

      // Handle SSE stream for progress
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));

                if (data.type === "progress") {
                  setBundleProgress({
                    step: data.step,
                    current: data.current,
                    total: data.total,
                  });
                } else if (data.type === "complete") {
                  // Download the ZIP
                  const byteCharacters = atob(data.zipData);
                  const byteNumbers = new Array(byteCharacters.length);
                  for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                  }
                  const byteArray = new Uint8Array(byteNumbers);
                  const blob = new Blob([byteArray], { type: "application/zip" });

                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = data.filename;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  URL.revokeObjectURL(url);

                  toast({
                    title: "Export Complete",
                    description: "Your After Effects bundle has been downloaded.",
                  });
                } else if (data.type === "error") {
                  toast({
                    title: "Export Failed",
                    description: data.error,
                    variant: "destructive",
                  });
                }
              } catch (e) {
                // Ignore parse errors for partial data
              }
            }
          }
        }
      }
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to generate export bundle.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingBundle(false);
      setBundleProgress({ step: "", current: 0, total: 0 });
    }
  };

  const generateCSV = (storyboard: StoryboardSection[]): string => {
    const headers = ["Section", "Scene #", "Shot Type", "Camera", "Duration", "Dialog", "Visual Description", "Image Prompt"];
    const rows = storyboard.flatMap((section) =>
      section.scenes.map((scene) => [
        section.name,
        scene.sceneNumber.toString(),
        scene.shotType,
        scene.cameraMovement,
        scene.duration.toString(),
        `"${scene.dialog.replace(/"/g, '""')}"`,
        `"${scene.visualDescription.replace(/"/g, '""')}"`,
        `"${scene.imagePrompt.replace(/"/g, '""')}"`,
      ])
    );
    return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
  };

  const generateImagePrompts = (storyboard: StoryboardSection[]): string => {
    return storyboard
      .flatMap((section) =>
        section.scenes.map(
          (scene) =>
            `# ${section.name} - Scene ${scene.sceneNumber}\n${scene.imagePrompt}\n`
        )
      )
      .join("\n---\n\n");
  };

  /**
   * Generates simplified prompts optimized for Midjourney, SDXL, or Flux.
   * Removes technical terms, aspect ratio mentions, and redundant style keywords.
   * Keeps prompts under 50 words and focused on: Style + Subject + Action + Setting + One Detail
   */
  const generateSimplePrompts = (storyboard: StoryboardSection[]): string => {
    const simplifyPrompt = (prompt: string): string => {
      // Remove technical composition terms
      let simplified = prompt
        .replace(/\b\d+:\d+\b/g, '') // Remove aspect ratios like 9:16
        .replace(/\b(vertical|horizontal)\s*(composition|framing|format)\b/gi, '')
        .replace(/\bextreme close-up\b/gi, 'close-up')
        .replace(/\bshallow depth of field\b/gi, '')
        .replace(/\bdepth of field\b/gi, '')
        .replace(/\bframe-by-frame\s*(animation)?\s*(aesthetic)?\b/gi, '')
        .replace(/\bartisanal\s*stop-frame\s*style\b/gi, '')
        .replace(/\btactile materials\b/gi, '')
        .replace(/\brealistic textures\b/gi, '')
        .replace(/\bhandcrafted miniature props\b/gi, 'miniature props')
        .replace(/\bvertical framing emphasizing\s*\w+\s*motion\b/gi, '');

      // Remove redundant style repetitions (keep first mention)
      const styleTerms = ['stop-motion', 'stop motion', 'clay puppet', 'felt puppet', 'cinematic', 'photorealistic'];
      let foundStyle = false;
      for (const term of styleTerms) {
        const regex = new RegExp(`\\b${term}\\b`, 'gi');
        const matches = simplified.match(regex);
        if (matches && matches.length > 1) {
          // Keep only first occurrence
          let count = 0;
          simplified = simplified.replace(regex, (match) => {
            count++;
            return count === 1 ? match : '';
          });
        }
        if (matches && matches.length >= 1) foundStyle = true;
      }

      // Clean up double commas, spaces, and trim
      simplified = simplified
        .replace(/,\s*,/g, ',')
        .replace(/\s+/g, ' ')
        .replace(/,\s*\./g, '.')
        .replace(/^\s*[,.\s]+/, '')
        .replace(/[,.\s]+\s*$/, '')
        .trim();

      // Truncate to ~50 words if too long
      const words = simplified.split(/\s+/);
      if (words.length > 50) {
        simplified = words.slice(0, 50).join(' ') + '...';
      }

      return simplified;
    };

    const header = `# Simple Prompts for Midjourney / SDXL / Flux
# Generated from: ${productName}
# Format: Clean prompts ready to paste into external tools
# Tip: Add --ar 9:16 for portrait or --ar 16:9 for landscape in Midjourney

`;

    const prompts = storyboard
      .flatMap((section, sectionIdx) =>
        section.scenes.map((scene, sceneIdx) => {
          const globalSceneNum = storyboard
            .slice(0, sectionIdx)
            .reduce((acc, s) => acc + s.scenes.length, 0) + sceneIdx + 1;

          const simplified = simplifyPrompt(scene.imagePrompt);

          return `## Scene ${globalSceneNum}: ${section.name}
${simplified}

/imagine prompt: ${simplified} --v 6.1
`;
        })
      )
      .join("\n---\n\n");

    return header + prompts;
  };

  // =========================================================================
  // HIGGSFIELD PRODUCTION PACK EXPORT
  // =========================================================================

  /**
   * Generates a short project prefix from the product name for namespacing
   * Soul ID characters and environment anchors across multiple projects.
   * "Barber School" → "BarberSchool", "Rorick Health Weight Loss" → "RorickHealth"
   * Caps at 2 words / 20 chars to keep Element names manageable.
   */
  const getProjectPrefix = (): string => {
    const words = productName
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 0)
      .slice(0, 2); // Take first 2 significant words
    const prefix = words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
    return prefix.slice(0, 20);
  };

  /**
   * Builds a unique Soul ID Element name scoped to this project.
   * Format: @{ProjectPrefix}_{CharacterName}
   * Example: @BarberSchool_MarcusReid
   */
  const buildSoulIdName = (characterName: string): string => {
    const prefix = getProjectPrefix();
    const cleanName = characterName.replace(/\s+/g, '');
    return `@${prefix}_${cleanName}`;
  };

  /**
   * Builds a unique environment anchor ID scoped to this project.
   * Format: {ProjectPrefix}_ENV_{LocationSlug}
   * Example: BarberSchool_ENV_ApartmentBathroom
   */
  const buildEnvironmentId = (locationName: string): string => {
    const prefix = getProjectPrefix();
    const slug = locationName
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .split(/\s+/)
      .slice(0, 3)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('');
    return `${prefix}_ENV_${slug}`;
  };

  /**
   * Color grades mapped to narrative arc sections.
   * Appended to every Popcorn Prompt for visual consistency across the emotional journey.
   */
  const SECTION_COLOR_GRADES: Record<string, { name: string; grade: string }> = {
    // Cinematic Hype Jet 8.2 sections
    hook: {
      name: "Tension",
      grade: "color grade: Tension – shadows deep and heavy, midtones desaturated and cool, highlights harsh, skin tones muted, saturation pulled back, contrast high and claustrophobic, atmosphere uneasy and confined",
    },
    stimulation: {
      name: "Tension",
      grade: "color grade: Tension – shadows deep and heavy, midtones desaturated and cool, highlights harsh, skin tones muted, saturation pulled back, contrast high and claustrophobic, atmosphere uneasy and confined",
    },
    conflict: {
      name: "Oppressive",
      grade: "color grade: Oppressive – shadows cool and clinical, midtones flat and sterile, highlights fluorescent and harsh, skin tones pale, saturation heavily desaturated, contrast sharp, atmosphere isolating and dismissive",
    },
    captivation: {
      name: "Oppressive",
      grade: "color grade: Oppressive – shadows cool and clinical, midtones flat and sterile, highlights fluorescent and harsh, skin tones pale, saturation heavily desaturated, contrast sharp, atmosphere isolating and dismissive",
    },
    initiation: {
      name: "Discovery",
      grade: "color grade: Discovery – shadows lifting from cool to warm, midtones natural with emerging amber, highlights gentle, skin tones regaining warmth, saturation transitional, contrast softening, atmosphere fragile hope breaking through",
    },
    anticipation: {
      name: "Discovery",
      grade: "color grade: Discovery – shadows lifting from cool to warm, midtones natural with emerging amber, highlights gentle, skin tones regaining warmth, saturation transitional, contrast softening, atmosphere fragile hope breaking through",
    },
    journey: {
      name: "Building",
      grade: "color grade: Building – shadows warm and soft, midtones natural with golden hints, highlights clean, skin tones healthy and warm, saturation balanced, contrast clear and honest, atmosphere determined and forward-moving",
    },
    resolution: {
      name: "Confident",
      grade: "color grade: Confident – shadows rich and earthy, midtones inviting and golden, highlights soft and blooming, skin tones healthy and vibrant, saturation rich and natural, contrast soft and cinematic, atmosphere peaceful and present",
    },
    validation: {
      name: "Confident",
      grade: "color grade: Confident – shadows rich and earthy, midtones inviting and golden, highlights soft and blooming, skin tones healthy and vibrant, saturation rich and natural, contrast soft and cinematic, atmosphere peaceful and present",
    },
    jab: {
      name: "Intimate",
      grade: "color grade: Intimate – shadows deep but warm, midtones rich, highlights minimal and honest, skin tones authentic, saturation restrained, contrast soft, atmosphere raw truth and quiet presence",
    },
    affectionrevelation: {
      name: "Intimate",
      grade: "color grade: Intimate – shadows deep but warm, midtones rich, highlights minimal and honest, skin tones authentic, saturation restrained, contrast soft, atmosphere raw truth and quiet presence",
    },
    // VSL sections
    problemagitation: {
      name: "Oppressive",
      grade: "color grade: Oppressive – shadows cool and clinical, midtones flat and sterile, highlights harsh, skin tones muted, saturation desaturated, contrast sharp, atmosphere heavy",
    },
    solutionintro: {
      name: "Discovery",
      grade: "color grade: Discovery – shadows lifting, midtones warming, highlights gentle, skin tones regaining warmth, saturation transitional, atmosphere hopeful",
    },
    mechanismexplanation: {
      name: "Building",
      grade: "color grade: Building – shadows warm, midtones natural, highlights clean, skin tones healthy, saturation balanced, contrast clear, atmosphere confident",
    },
    benefitsstack: {
      name: "Building",
      grade: "color grade: Building – shadows warm, midtones natural, highlights clean, skin tones healthy, saturation balanced, contrast clear, atmosphere confident",
    },
    socialproof: {
      name: "Confident",
      grade: "color grade: Confident – shadows rich, midtones golden, highlights blooming, skin tones vibrant, saturation rich, contrast soft, atmosphere trustworthy",
    },
    offerstack: {
      name: "Confident",
      grade: "color grade: Confident – shadows rich, midtones golden, highlights blooming, skin tones vibrant, saturation rich, contrast soft, atmosphere trustworthy",
    },
    guarantee: {
      name: "Confident",
      grade: "color grade: Confident – shadows rich, midtones golden, highlights blooming, skin tones vibrant, saturation rich, contrast soft, atmosphere trustworthy",
    },
    closewithvisualization: {
      name: "Intimate",
      grade: "color grade: Intimate – shadows deep but warm, midtones rich, highlights honest, skin tones authentic, saturation restrained, contrast soft, atmosphere raw and present",
    },
    urgencyclose: {
      name: "Intimate",
      grade: "color grade: Intimate – shadows deep but warm, midtones rich, highlights honest, skin tones authentic, saturation restrained, contrast soft, atmosphere raw and present",
    },
  };

  /**
   * Resolves the color grade for a given storyboard section name.
   * Matches against known section names with fuzzy matching.
   */
  const getColorGradeForSection = (sectionName: string): { name: string; grade: string } | null => {
    const normalized = sectionName.toLowerCase().replace(/[\s\-_]+/g, '');

    // Direct match
    if (SECTION_COLOR_GRADES[normalized]) {
      return SECTION_COLOR_GRADES[normalized];
    }

    // Partial match
    for (const [key, value] of Object.entries(SECTION_COLOR_GRADES)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return value;
      }
    }

    // Keyword-based fallback
    if (/hook|open|start|cold/i.test(sectionName)) return SECTION_COLOR_GRADES.hook;
    if (/conflict|problem|pain|struggle/i.test(sectionName)) return SECTION_COLOR_GRADES.conflict;
    if (/init|discover|spark|begin/i.test(sectionName)) return SECTION_COLOR_GRADES.initiation;
    if (/journey|transform|progress|middle/i.test(sectionName)) return SECTION_COLOR_GRADES.journey;
    if (/resol|result|payoff|end|climax/i.test(sectionName)) return SECTION_COLOR_GRADES.resolution;
    if (/jab|close|tag|cta|final/i.test(sectionName)) return SECTION_COLOR_GRADES.jab;

    return null;
  };

  /**
   * Strips character physical descriptions from a prompt.
   * For Higgsfield Soul ID, the trained model handles character appearance —
   * including physical descriptions in the prompt fights against the Soul training.
   *
   * Splits the character profile description into trait phrases, then removes
   * any matching phrases found in the prompt. Returns cleaned prompt and
   * which characters were detected.
   */
  const stripCharacterDescriptions = (
    prompt: string,
    characters: { name: string; description: string }[]
  ): { cleanedPrompt: string; detectedCharacters: string[] } => {
    let cleaned = prompt;
    const detected: string[] = [];

    for (const char of characters) {
      // PASS 1: Try direct substring match (most reliable).
      // The AI often copies the description nearly verbatim into the prompt.
      // Try progressively shorter prefixes of the description to find the longest match.
      const descNorm = char.description.replace(/\s+/g, ' ').trim();
      const cleanedNorm = cleaned.replace(/\s+/g, ' ');
      let directMatched = false;

      // Try matching from the first N words down to 4 words
      const descWords = descNorm.split(' ');
      for (let len = descWords.length; len >= 4; len--) {
        const prefix = descWords.slice(0, len).join(' ');
        const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Allow flexible whitespace/comma between words
        const flexPattern = escapedPrefix.replace(/\s+/g, '[\\s,]+');
        const regex = new RegExp(flexPattern, 'i');
        const match = regex.exec(cleanedNorm);

        if (match) {
          detected.push(char.name);
          // Remove the matched substring and any trailing comma/period/space
          cleaned = cleaned.replace(new RegExp(flexPattern + '[^.]*?(?=[.!]|$)', 'i'), ' ');
          directMatched = true;
          break;
        }
      }

      if (directMatched) continue;

      // PASS 2: Phrase-by-phrase matching (fallback for paraphrased descriptions)
      const phrases = char.description
        .split(/[,.\-—;]/)
        .map(p => p.trim())
        .filter(p => p.length > 10);

      if (phrases.length === 0) continue;

      const promptLower = cleaned.toLowerCase();
      const matchingPhrases: string[] = [];

      for (const phrase of phrases) {
        const normalizedPhrase = phrase.toLowerCase().replace(/\s+/g, ' ');
        const words = normalizedPhrase.split(' ').filter(w => w.length > 2);
        if (words.length < 2) continue;

        const keyWords = words.slice(0, Math.min(5, words.length));
        const pattern = keyWords
          .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('[\\s,]*(?:\\w+[\\s,]+){0,2}');

        if (new RegExp(pattern, 'i').test(promptLower)) {
          matchingPhrases.push(phrase);
        }
      }

      if (matchingPhrases.length >= Math.max(2, phrases.length * 0.25)) {
        detected.push(char.name);

        const sorted = [...matchingPhrases].sort((a, b) => b.length - a.length);
        for (const phrase of sorted) {
          const words = phrase.split(/\s+/).filter(w => w.length > 2);
          if (words.length < 2) continue;

          const keyWords = words.slice(0, Math.min(5, words.length));
          const pattern = keyWords
            .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('[\\s,]*(?:\\w+[\\s,]+){0,3}');

          cleaned = cleaned.replace(new RegExp(pattern + '[^,.\n]*[,.]?\\s*', 'gi'), ' ');
        }
      }
    }

    // Clean up artifacts from removal
    cleaned = cleaned
      .replace(/,\s*,/g, ',')
      .replace(/\s+/g, ' ')
      .replace(/^\s*[,.\s]+/, '')
      .replace(/[,.\s]+\s*$/, '')
      .trim();

    return { cleanedPrompt: cleaned, detectedCharacters: detected };
  };

  /**
   * Reformats a storyboard image prompt for Higgsfield Popcorn best practices:
   * - Lead with style (cinematic, stop-motion, etc.)
   * - Strip lens specs (50mm, 85mm) — Higgsfield handles lensing
   * - Strip character physical descriptions — Soul ID handles identity
   * - Keep shot framing (close-up, medium shot, wide shot)
   * - Keep action + setting + lighting
   * - Append color grade for visual consistency
   * - Cap at 80 words (to accommodate appended color grade)
   */
  const reformatForHiggsfield = (
    prompt: string,
    characters: { name: string; description: string }[],
    colorGrade?: string
  ): { prompt: string; detectedCharacters: string[] } => {
    let reformatted = prompt;

    // Step 1: Strip focal length / lens specs
    reformatted = reformatted
      .replace(/\b\d+mm\s*(?:lens)?\b/gi, '')
      .replace(/\bmacro\s+lens\b/gi, 'macro')
      .replace(/\bwide\s+angle\s+lens\b/gi, 'wide angle')
      .replace(/\bf\/?\d+(?:\.\d+)?\b/gi, '')
      .replace(/\bfocal\s+length\b/gi, '');

    // Strip aspect ratio numbers
    reformatted = reformatted.replace(/\b\d+:\d+\b/g, '');

    // Strip technical composition jargon
    reformatted = reformatted
      .replace(/\b(vertical|horizontal)\s*(composition|framing|format)\b/gi, '')
      .replace(/\bshallow depth of field\b/gi, '')
      .replace(/\bdepth of field\b/gi, '')
      .replace(/\bframe-by-frame\s*(animation)?\s*(aesthetic)?\b/gi, '')
      .replace(/\brack\s+focus\b/gi, '');

    // Step 2: Strip character physical descriptions — Soul ID handles identity
    const { cleanedPrompt, detectedCharacters } = stripCharacterDescriptions(reformatted, characters);
    reformatted = cleanedPrompt;

    // Step 3: Append color grade if provided
    if (colorGrade) {
      reformatted = `${reformatted}. ${colorGrade}`;
    }

    // Clean up double commas, spaces, orphaned punctuation
    reformatted = reformatted
      .replace(/,\s*,/g, ',')
      .replace(/\s+/g, ' ')
      .replace(/,\s*\./g, '.')
      .replace(/^\s*[,.\s]+/, '')
      .replace(/[,.\s]+\s*$/, '')
      .trim();

    // Cap at 80 words (higher than before to accommodate color grade)
    const words = reformatted.split(/\s+/);
    if (words.length > 80) {
      reformatted = words.slice(0, 80).join(' ');
      reformatted = reformatted.replace(/,\s*$/, '').trim();
    }

    return { prompt: reformatted, detectedCharacters };
  };

  /**
   * Extracts character information from available data sources.
   * Priority: StoryfindingElements.character > settings.characterProfiles > elements text fields
   *
   * IMPORTANT: When storyboard is provided, only includes characters that actually
   * appear in at least one scene. This prevents phantom characters (e.g., a character
   * defined in profiles but never written into any scene) from leaking into exports.
   */
  const extractCharacters = (storyboard?: StoryboardSection[]): { name: string; role: string; description: string; age?: string }[] => {
    const allCharacters: { name: string; role: string; description: string; age?: string }[] = [];

    // 1. Check StoryfindingElements for character brief (highest quality)
    if (elements && 'character' in elements && (elements as any).character) {
      const char = (elements as any).character;
      allCharacters.push({
        name: char.name || 'Protagonist',
        role: 'Protagonist',
        description: char.physicalDescription || char.bio || '',
        age: undefined,
      });
    }

    // 2. Check settings for character profiles
    if (settings?.characterProfiles) {
      for (const profile of settings.characterProfiles) {
        if (profile.isActive && !allCharacters.find(c => c.name === profile.name)) {
          allCharacters.push({
            name: profile.name,
            role: profile.role || 'Supporting',
            description: profile.description,
            age: profile.age,
          });
        }
      }
    }

    // 3. Fallback: extract from elements text fields
    if (allCharacters.length === 0 && elements) {
      if ('protagonist' in elements && (elements as any).protagonist) {
        allCharacters.push({
          name: 'Protagonist',
          role: 'Protagonist',
          description: (elements as any).protagonist,
        });
      } else if ('mainCharacter' in elements && (elements as any).mainCharacter) {
        allCharacters.push({
          name: 'Main Character',
          role: 'Protagonist',
          description: (elements as any).mainCharacter,
        });
      }
    }

    // 4. VALIDATION: Filter to only characters that actually appear in scenes
    if (storyboard && storyboard.length > 0) {
      const allSceneText = storyboard
        .flatMap(s => s.scenes)
        .map(scene => `${scene.imagePrompt} ${scene.visualDescription} ${scene.dialog}`.toLowerCase())
        .join(' ');

      return allCharacters.filter(char => {
        // Check by character name
        if (char.name !== 'Protagonist' && char.name !== 'Main Character' &&
            allSceneText.includes(char.name.toLowerCase())) {
          return true;
        }

        // Check by key physical traits (first 3 phrases of description)
        const keyPhrases = char.description
          .split(/[,.]/)
          .slice(0, 3)
          .map(p => p.trim().toLowerCase())
          .filter(p => p.length > 8);

        const matchCount = keyPhrases.filter(phrase => {
          const words = phrase.split(/\s+/).filter(w => w.length > 3).slice(0, 3);
          return words.length >= 2 && words.every(w => allSceneText.includes(w));
        }).length;

        return matchCount >= Math.max(1, keyPhrases.length * 0.3);
      });
    }

    return allCharacters;
  };

  /**
   * Extracts unique environments/locations from storyboard scenes.
   * First strips character descriptions from prompts to avoid extracting body parts
   * as locations. Then groups similar locations by keyword overlap.
   */
  const extractEnvironments = (
    storyboard: StoryboardSection[],
    characters: { name: string; description: string }[]
  ): { id: string; name: string; description: string; scenes: number[] }[] => {
    // Words that indicate body parts / character traits — NOT locations
    const BODY_AND_PERSON_WORDS = /\b(midsection|abdomen|torso|waist|hips|thighs|arms|legs|shoulders|chest|face|jaw|eyes|eyebrow|cheekbone|forehead|chin|neck|hair|beard|skin|tone|complexion|physique|build|posture|muscle|weight|pounds|figure|frame|height|tall|short|lean|athletic|slim|heavy|stout|wrinkle|scar|tattoo|glasses|clothing|shirt|dress|jeans|shoes|sneakers|earring|necklace|ponytail|fade|lineup|brow|lip|gaze|stare|expression|demeanor|intelligence|exhaustion|fatigue|wisdom|confidence)\b/i;

    // Patterns that match real physical locations
    const locationPatterns = [
      // "in/at/inside a kitchen", "in the exam room", "inside his apartment"
      /(?:in|inside|at|within)\s+(?:a|an|the|his|her|their)?\s*((?:kitchen|bathroom|bedroom|office|room|apartment|house|building|car|vehicle|sedan|truck|gym|locker|studio|shop|store|clinic|hospital|school|classroom|hallway|lobby|parking|lot|garage|street|sidewalk|park|yard|garden|porch|balcony|mirror|doorway|window|counter|desk|table|chair|couch|bed|exam|waiting|reception|lobby|driveway|stairwell|corridor|elevator|bar|restaurant|cafe|church|warehouse|factory|basement|attic|closet|pantry|laundry|foyer)[^,.]{0,60})/gi,
      // Broader match but only for clear location descriptors
      /(?:sitting|standing|lying|leaning|walking|kneeling|crouching)\s+(?:in|on|at|inside|behind|beside|near)\s+(?:a|an|the|his|her|their)?\s*([^,.]{10,60})/gi,
    ];

    const sceneLocations: { sceneNum: number; location: string }[] = [];
    let globalScene = 0;

    for (const section of storyboard) {
      for (const scene of section.scenes) {
        globalScene++;

        // Strip character descriptions FIRST so body-part phrases don't pollute location extraction
        const { cleanedPrompt } = stripCharacterDescriptions(scene.imagePrompt, characters);
        const text = `${cleanedPrompt} ${scene.visualDescription || ''}`;

        for (const pattern of locationPatterns) {
          pattern.lastIndex = 0;
          let match;
          while ((match = pattern.exec(text)) !== null) {
            const loc = match[1].trim();
            // Must be a real location — reject if it's mostly body/character words
            const locWords = loc.split(/\s+/);
            const bodyWordCount = locWords.filter(w => BODY_AND_PERSON_WORDS.test(w)).length;
            const bodyRatio = bodyWordCount / locWords.length;

            if (loc.length > 8 && bodyRatio < 0.4) {
              sceneLocations.push({ sceneNum: globalScene, location: loc });
              break;
            }
          }
        }
      }
    }

    // Group similar locations by keyword overlap
    const groups: { id: string; name: string; description: string; scenes: number[] }[] = [];

    for (const sl of sceneLocations) {
      const locWords = sl.location.toLowerCase().split(/\s+/);
      let matched = false;

      for (const group of groups) {
        const groupWords = group.description.toLowerCase().split(/\s+/);
        const overlap = locWords.filter(w => w.length > 3 && groupWords.includes(w)).length;
        if (overlap >= 2) {
          if (!group.scenes.includes(sl.sceneNum)) {
            group.scenes.push(sl.sceneNum);
          }
          if (sl.location.length > group.description.length) {
            group.description = sl.location;
          }
          matched = true;
          break;
        }
      }

      if (!matched) {
        const name = sl.location.split(/\s+/).slice(0, 4).join(' ').replace(/^(a|an|the)\s+/i, '');
        const displayName = name.charAt(0).toUpperCase() + name.slice(1);
        const id = buildEnvironmentId(displayName);
        groups.push({
          id,
          name: displayName,
          description: sl.location,
          scenes: [sl.sceneNum],
        });
      }
    }

    return groups;
  };

  /**
   * Scans scene prompts for character descriptions that don't match any defined
   * character profile. Returns "untracked characters" — people who appear in scenes
   * but have no Soul ID. These WILL look inconsistent across scenes without training.
   *
   * Detects patterns like: "a mid-40s woman", "young Black man", "the instructor",
   * "client in the barber chair", "doctor in a white coat", etc.
   */
  const detectUntrackedCharacters = (
    storyboard: StoryboardSection[],
    trackedCharacters: { name: string; description: string }[]
  ): { role: string; description: string; scenes: number[] }[] => {
    // Patterns that indicate a REAL person in a scene prompt (not metaphors)
    const personPatterns = [
      // Role-based: "the client", "a barber", "the instructor", "a doctor"
      // (most reliable — these are clearly characters, not metaphors)
      /(?:a|an|the)\s+([\w\s]{0,30}?\b(?:client|customer|patient|student|instructor|teacher|professor|doctor|nurse|barber|stylist|receptionist|coach|trainer|boss|manager|colleague|friend|partner|spouse|wife|husband|mother|father|son|daughter|kid|neighbor|officer|guard|waiter|waitress|bartender|cashier))\b/gi,
      // "a/the [descriptors] man/woman" — but require a physical descriptor before the person-word
      /(?:a|an|the)\s+((?:young|old|elderly|middle-aged|tall|short|thin|heavy|muscular)\s[\w\s,-]{3,40}?\b(?:man|woman|boy|girl|teenager))\b/gi,
    ];

    // Words that indicate metaphorical or abstract usage — NOT a real character
    const METAPHOR_WORDS = /\b(gaslit|gaslight|metaphor|symbol|feeling|emotion|irony|theme|narrative|story|tone|mood|atmosphere|expression of|look of|sense of|weight of|burden of|shadow of)\b/i;

    const allSceneTexts: { sceneNum: number; text: string }[] = [];
    let globalScene = 0;
    for (const section of storyboard) {
      for (const scene of section.scenes) {
        globalScene++;
        allSceneTexts.push({
          sceneNum: globalScene,
          text: `${scene.imagePrompt} ${scene.visualDescription || ''}`,
        });
      }
    }

    // Build a set of known character keywords for exclusion
    const trackedKeywords = trackedCharacters.flatMap(c => {
      const words = c.description.toLowerCase().split(/[\s,]+/).filter(w => w.length > 4);
      return [...words, c.name.toLowerCase()];
    });

    const untrackedMap = new Map<string, { role: string; description: string; scenes: number[] }>();

    for (const { sceneNum, text } of allSceneTexts) {
      for (const pattern of personPatterns) {
        pattern.lastIndex = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
          const personDesc = match[1].trim();
          if (personDesc.length < 5) continue;

          // Skip metaphorical/abstract usage
          if (METAPHOR_WORDS.test(personDesc)) continue;

          // Check if this matches a tracked character
          const descLower = personDesc.toLowerCase();
          const isTracked = trackedCharacters.some(c => {
            // Match by name
            if (descLower.includes(c.name.toLowerCase())) return true;
            // Match by key description phrases
            const charPhrases = c.description.split(/[,.]/).map(p => p.trim().toLowerCase()).filter(p => p.length > 8);
            return charPhrases.some(phrase => {
              const phraseWords = phrase.split(/\s+/).filter(w => w.length > 3).slice(0, 3);
              return phraseWords.length >= 2 && phraseWords.every(w => descLower.includes(w));
            });
          });

          if (isTracked) continue;

          // Deduplicate by finding similar existing untracked entries
          const descWords = descLower.split(/\s+/).filter(w => w.length > 3);
          let matchedKey: string | null = null;

          for (const [key, entry] of Array.from(untrackedMap.entries())) {
            const entryWords = entry.description.toLowerCase().split(/\s+/).filter(w => w.length > 3);
            const overlap = descWords.filter(w => entryWords.includes(w)).length;
            if (overlap >= 2 || key === descLower) {
              matchedKey = key;
              break;
            }
          }

          if (matchedKey) {
            const existing = untrackedMap.get(matchedKey)!;
            if (!existing.scenes.includes(sceneNum)) {
              existing.scenes.push(sceneNum);
            }
            // Keep the longer description
            if (personDesc.length > existing.description.length) {
              existing.description = personDesc;
            }
          } else {
            // Extract a role label from the description
            const roleMatch = personDesc.match(/\b(client|customer|patient|student|instructor|teacher|doctor|nurse|barber|stylist|coach|boss|manager|friend|partner|spouse|wife|husband|mother|father|son|daughter|stranger|officer)\b/i);
            const role = roleMatch ? roleMatch[1].charAt(0).toUpperCase() + roleMatch[1].slice(1) : 'Background';

            untrackedMap.set(descLower, {
              role,
              description: personDesc,
              scenes: [sceneNum],
            });
          }
        }
      }
    }

    // Only return characters that appear in 2+ scenes (truly recurring) or have a named role
    return Array.from(untrackedMap.values()).filter(
      c => c.scenes.length >= 2 || c.role !== 'Background'
    );
  };

  /**
   * Generates the complete Higgsfield Production Pack.
   * 7 sections: Character Casting, Environment Anchors, Color Grades,
   * Scene Guide (with Soul ID refs), Voice Script, Production Timeline, Workflow
   */
  const generateHiggsfield = (storyboard: StoryboardSection[]): string => {
    const characters = extractCharacters(storyboard);
    const untrackedChars = detectUntrackedCharacters(storyboard, characters);
    const environments = extractEnvironments(storyboard, characters);
    const totalScenes = storyboard.reduce((acc, s) => acc + s.scenes.length, 0);
    const totalDuration = storyboard.reduce((acc, s) => acc + s.scenes.reduce((a, sc) => a + sc.duration, 0), 0);

    const lines: string[] = [];

    // ── HEADER ──
    lines.push(`# ${productName} — Higgsfield Production Pack`);
    lines.push(`# Generated: ${new Date().toLocaleDateString()}`);
    lines.push(`# Format: ${scriptFormat === "cinematic" ? "Cinematic (Hype Jet 8.2)" : "VSL (V4 Framework)"}`);
    lines.push(`# Scenes: ${totalScenes} | Duration: ${totalDuration}s | Aspect: ${aspectRatio}`);
    lines.push(`# Characters: ${characters.map(c => c.name).join(', ') || 'None defined'}`);
    if (visualStyle) lines.push(`# Visual Style: ${visualStyle}`);
    if (location) lines.push(`# Location: ${location}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    // ── SECTION 1: CHARACTER CASTING ──
    lines.push('## 1. CHARACTER CASTING');
    lines.push('');
    lines.push('> Generate reference images for each character below, then upload');
    lines.push('> the best 10-20 images per character to **Higgsfield Soul** for training.');
    lines.push('> After training, save each as an Element with the **exact name shown**.');
    lines.push('');

    if (characters.length > 0) {
      for (const char of characters) {
        const soulIdName = buildSoulIdName(char.name);
        lines.push(`### ${char.name} (${char.role})`);
        if (char.age) lines.push(`**Age:** ${char.age}`);
        lines.push(`**Soul ID Element Name:** \`${soulIdName}\``);
        lines.push(`**Description:** ${char.description}`);
        lines.push('');
        lines.push('**SoulID Reference Prompts** (generate these for character training):');
        lines.push('');

        const desc = char.description;
        lines.push(`1. FRONT: Professional photo, ${desc}, facing camera directly, neutral gray background, even studio lighting`);
        lines.push('');
        lines.push(`2. 3/4 ANGLE: Professional photo, ${desc}, turned slightly to the right, neutral background, soft natural lighting`);
        lines.push('');
        lines.push(`3. FULL BODY: Full body professional photo, ${desc}, standing naturally, neutral background, even lighting from above`);
        lines.push('');
        lines.push(`4. EMOTIONAL: Professional photo, ${desc}, showing subtle concern in expression, neutral background, warm side lighting`);
        lines.push('');
        lines.push('---');
        lines.push('');
      }
    } else {
      lines.push('*No character profiles found. Go to Settings > Character Profiles to generate*');
      lines.push('*characters, or use the Storyfinding workflow to create a character brief.*');
      lines.push('');
      lines.push('---');
      lines.push('');
    }

    // ── UNTRACKED CHARACTERS WARNING ──
    if (untrackedChars.length > 0) {
      lines.push('### ⚠ ADDITIONAL CHARACTERS DETECTED (No Soul ID)');
      lines.push('');
      lines.push('> The following characters appear in scene prompts but have NO character profile.');
      lines.push('> Without a trained Soul ID, they will look different in every scene.');
      lines.push('> **Create profiles for these characters** in Settings > Character Profiles,');
      lines.push('> then re-export to get complete Soul ID training prompts.');
      lines.push('');

      for (const uc of untrackedChars) {
        const soulIdName = buildSoulIdName(uc.role + (untrackedChars.indexOf(uc) + 1));
        lines.push(`**${uc.role}** — appears in scenes: ${uc.scenes.join(', ')}`);
        lines.push(`> Description found in prompts: "${uc.description}"`);
        lines.push(`> Suggested Soul ID: \`${soulIdName}\``);
        lines.push('');
      }

      lines.push('---');
      lines.push('');
    }

    // ── SECTION 2: ENVIRONMENT ANCHORS ──
    lines.push('## 2. ENVIRONMENT ANCHORS');
    lines.push('');
    lines.push('> These locations recur across scenes. Use each description consistently');
    lines.push('> in Popcorn Prompts to maintain visual continuity between shots.');
    lines.push('');

    if (environments.length > 0) {
      for (const env of environments) {
        lines.push(`### ${env.id}: ${env.name}`);
        lines.push(`**Used in scenes:** ${env.scenes.join(', ')}`);
        lines.push('```');
        lines.push(env.description);
        lines.push('```');
        lines.push('');
      }
    } else {
      lines.push('*No recurring environments detected. Define your key locations here*');
      lines.push('*for consistent use across scene prompts.*');
      lines.push('');
    }

    lines.push('---');
    lines.push('');

    // ── SECTION 3: COLOR GRADES ──
    lines.push('## 3. COLOR GRADES');
    lines.push('');
    lines.push('> Each color grade is already appended to the Popcorn Prompts in Section 4.');
    lines.push('> These are listed here for reference and manual adjustment.');
    lines.push('');

    const usedGrades = new Map<string, { name: string; grade: string; sections: string[] }>();
    for (const section of storyboard) {
      const gradeInfo = getColorGradeForSection(section.name);
      if (gradeInfo) {
        const existing = usedGrades.get(gradeInfo.name);
        if (existing) {
          existing.sections.push(section.name);
        } else {
          usedGrades.set(gradeInfo.name, { ...gradeInfo, sections: [section.name] });
        }
      }
    }

    if (usedGrades.size > 0) {
      Array.from(usedGrades.values()).forEach(info => {
        lines.push(`### Grade: "${info.name}"`);
        lines.push(`**Used in:** ${info.sections.join(', ')}`);
        lines.push('```');
        lines.push(info.grade);
        lines.push('```');
        lines.push('');
      });
    } else {
      lines.push('*Define color grades for each narrative section to maintain visual arc.*');
      lines.push('');
    }

    lines.push('---');
    lines.push('');

    // ── SECTION 4: SCENE-BY-SCENE PRODUCTION GUIDE ──
    lines.push('## 4. SCENE-BY-SCENE PRODUCTION GUIDE');
    lines.push('');
    lines.push('> For each scene: select the **Soul ID** character, then paste the **Popcorn Prompt**.');
    lines.push('> Character appearance is handled by Soul ID — prompts describe ACTION and ENVIRONMENT only.');
    lines.push('');

    let globalSceneNum = 0;
    for (const section of storyboard) {
      lines.push(`### ${section.name}`);
      if (section.description) lines.push(`*${section.description}*`);
      lines.push('');

      const sectionGrade = getColorGradeForSection(section.name);

      for (const scene of section.scenes) {
        globalSceneNum++;
        const { prompt: higgsfieldPrompt, detectedCharacters } = reformatForHiggsfield(
          scene.imagePrompt,
          characters,
          sectionGrade?.grade
        );

        lines.push(`#### Scene ${globalSceneNum} | ${scene.shotType} | ${scene.duration}s`);
        lines.push(`**Camera:** ${scene.cameraMovement}`);

        // Explicit Soul ID reference for this scene
        if (detectedCharacters.length > 0) {
          const soulRefs = detectedCharacters.map(name => `\`${buildSoulIdName(name)}\``).join(', ');
          lines.push(`**Soul ID:** ${soulRefs}`);
        } else if (characters.length === 1) {
          // Single-character project: assume they're in every scene
          lines.push(`**Soul ID:** \`${buildSoulIdName(characters[0].name)}\``);
        }

        // Environment reference
        const sceneEnv = environments.find(env => env.scenes.includes(globalSceneNum));
        if (sceneEnv) {
          lines.push(`**Environment:** ${sceneEnv.id} (${sceneEnv.name})`);
        }

        if (sectionGrade) {
          lines.push(`**Color Grade:** ${sectionGrade.name}`);
        }

        lines.push('');
        lines.push('**Popcorn Prompt:**');
        lines.push(`> ${higgsfieldPrompt}`);
        lines.push('');
        if (scene.dialog) {
          lines.push(`**Dialog/VO:** "${scene.dialog}"`);
          lines.push('');
        }
        if (scene.visualDescription && scene.visualDescription !== scene.imagePrompt) {
          lines.push(`**Director Notes:** ${scene.visualDescription}`);
          lines.push('');
        }
        lines.push('---');
        lines.push('');
      }
    }

    // ── SECTION 5: VOICE SCRIPT ──
    lines.push('## 5. VOICE SCRIPT');
    lines.push('');
    lines.push('> Full dialog with timing. Use for voiceover recording or ElevenLabs.');
    lines.push('');

    let cumulativeTime = 0;
    globalSceneNum = 0;
    for (const section of storyboard) {
      const sectionDuration = section.scenes.reduce((a, s) => a + s.duration, 0);
      lines.push(`### ${section.name} [${cumulativeTime}s – ${cumulativeTime + sectionDuration}s]`);
      lines.push('');

      for (const scene of section.scenes) {
        globalSceneNum++;
        if (scene.dialog) {
          const startTime = formatTimecode(cumulativeTime);
          const endTime = formatTimecode(cumulativeTime + scene.duration);
          lines.push(`[${startTime} → ${endTime}] Scene ${globalSceneNum}:`);
          lines.push(`"${scene.dialog}"`);
          lines.push('');
        }
        cumulativeTime += scene.duration;
      }
    }

    lines.push('---');
    lines.push('');

    // ── SECTION 6: PRODUCTION TIMELINE ──
    lines.push('## 6. PRODUCTION TIMELINE');
    lines.push('');
    lines.push('| Scene | Section | Shot | Soul ID | Color Grade | Start | End | Duration |');
    lines.push('|-------|---------|------|---------|-------------|-------|-----|----------|');

    cumulativeTime = 0;
    globalSceneNum = 0;
    for (const section of storyboard) {
      const sectionGrade = getColorGradeForSection(section.name);
      for (const scene of section.scenes) {
        globalSceneNum++;
        const start = formatTimecode(cumulativeTime);
        const end = formatTimecode(cumulativeTime + scene.duration);

        // Determine Soul ID for this scene
        const { detectedCharacters } = stripCharacterDescriptions(scene.imagePrompt, characters);
        const soulRef = detectedCharacters.length > 0
          ? detectedCharacters.map(n => buildSoulIdName(n)).join(', ')
          : characters.length === 1 ? buildSoulIdName(characters[0].name) : '—';

        lines.push(`| ${globalSceneNum} | ${section.name} | ${scene.shotType} | ${soulRef} | ${sectionGrade?.name || '—'} | ${start} | ${end} | ${scene.duration}s |`);
        cumulativeTime += scene.duration;
      }
    }

    lines.push('');
    lines.push(`**Total Duration: ${formatTimecode(totalDuration)} (${totalDuration}s)**`);
    lines.push('');

    // ── WORKFLOW CHEAT SHEET ──
    lines.push('---');
    lines.push('');
    lines.push('## WORKFLOW CHEAT SHEET');
    lines.push('');
    lines.push('1. **Cast Characters** → Generate reference images from Section 1 prompts');
    lines.push('2. **Train Soul ID** → Upload 10-20 best images per character to Higgsfield Soul');
    lines.push(`3. **Save Elements** → Name each character exactly as shown: ${characters.map(c => `\`${buildSoulIdName(c.name)}\``).join(', ') || '(see Section 1)'}`);
    lines.push('4. **Build Environments** → Reference Section 2 for consistent location descriptions');
    lines.push('5. **Generate Scenes** → For each scene in Section 4:');
    lines.push('   - Select the **Soul ID** character shown in the scene header');
    lines.push('   - Paste the **Popcorn Prompt** (character appearance is NOT in the prompt — Soul ID handles it)');
    lines.push('   - Color grade is already appended to each prompt');
    lines.push('6. **Animate** → Send approved frames to Recast for image-to-video');
    lines.push('7. **Record VO** → Use Section 5 voice script for voiceover or ElevenLabs');
    lines.push('8. **Assemble** → Edit final video with audio in your NLE');
    lines.push('');

    return lines.join('\n');
  };

  /** Converts seconds to MM:SS timecode */
  const formatTimecode = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const generateVoiceScript = (script: AnyScript | null, storyboard: StoryboardSection[], format: ScriptFormat): string => {
    if (!script) return "";
    
    const sections = format === "vsl" 
      ? [
          { key: "hook", label: "HOOK" },
          { key: "problemAgitation", label: "PROBLEM AGITATION" },
          { key: "solutionIntro", label: "SOLUTION INTRODUCTION" },
          { key: "mechanismExplanation", label: "MECHANISM" },
          { key: "benefitsStack", label: "BENEFITS" },
          { key: "socialProof", label: "SOCIAL PROOF" },
          { key: "offerStack", label: "OFFER" },
          { key: "guarantee", label: "GUARANTEE" },
          { key: "closeWithVisualization", label: "VISUALIZATION CLOSE" },
          { key: "urgencyClose", label: "URGENCY CLOSE" },
        ]
      : [
          { key: "stimulation", label: "STIMULATION (0-2s)" },
          { key: "captivation", label: "CAPTIVATION (2-6s)" },
          { key: "anticipation", label: "ANTICIPATION (6-40s)" },
          { key: "validation", label: "VALIDATION (40-50s)" },
          { key: "affectionRevelation", label: "AFFECTION + REVELATION (50-60s)" },
          { key: "impliedCuriosity", label: "IMPLIED CURIOSITY" },
        ];

    return sections
      .filter((s) => (script as any)[s.key])
      .map((s) => {
        const content = (script as any)[s.key];
        const sectionScenes = storyboard.find((st) => 
          st.name.toLowerCase().includes(s.key.toLowerCase()) ||
          s.label.toLowerCase().includes(st.name.toLowerCase())
        );
        const totalDuration = sectionScenes?.scenes.reduce((acc, scene) => acc + scene.duration, 0) || 0;
        
        return `=== ${s.label} [${totalDuration}s] ===\n\n${content}`;
      })
      .join("\n\n---\n\n");
  };

  const generateNotchFormat = (storyboard: StoryboardSection[]): string => {
    const notchData = {
      version: "1.0",
      scriptFormat,
      timeline: storyboard.flatMap((section, sectionIndex) => {
        let startTime = 0;
        return section.scenes.map((scene, sceneIndex) => {
          const entry = {
            id: scene.id,
            section: section.name,
            sceneIndex: sceneIndex + 1,
            startTime,
            duration: scene.duration,
            endTime: startTime + scene.duration,
            shotType: scene.shotType,
            camera: scene.cameraMovement,
            visual: scene.visualDescription,
            dialog: scene.dialog,
            imagePrompt: scene.imagePrompt,
          };
          startTime += scene.duration;
          return entry;
        });
      }),
    };
    return JSON.stringify(notchData, null, 2);
  };

  const handleExport = (format: ExportFormat) => {
    const content = generateExport(format);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const prefix = isVSL ? "vsl" : "cinematic";
    link.download = `${productName.replace(/\s+/g, "-").toLowerCase()}-${prefix}.${format === "json" || format === "notch" ? "json" : format === "csv" ? "csv" : "txt"}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    setExportedFormat(format);
    toast({
      title: "Export Complete",
      description: `Your ${format.toUpperCase()} file has been downloaded.`,
    });
  };

  const handleCopyToClipboard = async (format: ExportFormat) => {
    const content = generateExport(format);
    await navigator.clipboard.writeText(content);
    toast({
      title: "Copied to Clipboard",
      description: `${format.toUpperCase()} content has been copied.`,
    });
  };

  // Calculate benefits count safely
  const getBenefitsCount = (): number => {
    if (!elements) return 0;
    if ('benefits' in elements && Array.isArray(elements.benefits)) {
      return elements.benefits.length;
    }
    return 0;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <Badge variant="default" className="px-4 py-1">
          <CheckCircle2 className="mr-1 h-3 w-3" />
          {isVSL ? "VSL" : "Cinematic Film"} Complete
        </Badge>
        <h2 className="text-3xl font-bold tracking-tight">
          Export Your <span className="gradient-text">{isVSL ? "VSL" : "Cinematic"} Project</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Download your complete {isVSL ? "VSL" : "cinematic"} package in various formats for production, 
          voiceover recording, or video editing software.
        </p>
      </div>

      {/* Project Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Project Summary</CardTitle>
          <CardDescription>Overview of your generated content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {storyboard.length}
              </div>
              <div className="text-sm text-muted-foreground">Sections</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {storyboard.reduce((acc, s) => acc + s.scenes.length, 0)}
              </div>
              <div className="text-sm text-muted-foreground">Scenes</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {isVSL 
                  ? Math.round(storyboard.reduce((acc, s) => acc + s.scenes.reduce((a, sc) => a + sc.duration, 0), 0) / 60)
                  : storyboard.reduce((acc, s) => acc + s.scenes.reduce((a, sc) => a + sc.duration, 0), 0)
                }
              </div>
              <div className="text-sm text-muted-foreground">{isVSL ? "Minutes" : "Seconds"}</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {getBenefitsCount() || storyboard.length}
              </div>
              <div className="text-sm text-muted-foreground">{isVSL ? "Key Benefits" : "Story Beats"}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            Export Formats
          </CardTitle>
          <CardDescription>
            Choose a format based on your production needs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="higgsfield">
            <TabsList className="grid w-full grid-cols-4 sm:grid-cols-7">
              {exportOptions.map((option) => (
                <TabsTrigger
                  key={option.format}
                  value={option.format}
                  className="flex-col gap-1 h-auto py-2"
                  data-testid={`tab-export-${option.format}`}
                >
                  <option.icon className="h-4 w-4" />
                  <span className="text-xs">{option.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {exportOptions.map((option) => (
              <TabsContent key={option.format} value={option.format} className="mt-6">
                {option.format === "ae-bundle" ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <h3 className="font-semibold">After Effects Bundle</h3>
                        <p className="text-sm text-muted-foreground">
                          Download all assets organized for Adobe After Effects / Premiere Pro
                        </p>
                      </div>
                      <Button
                        onClick={handleAEBundleExport}
                        disabled={isGeneratingBundle}
                        data-testid="button-download-ae-bundle"
                      >
                        {isGeneratingBundle ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <Download className="mr-2 h-4 w-4" />
                            Download Bundle
                          </>
                        )}
                      </Button>
                    </div>

                    {isGeneratingBundle && bundleProgress.step && (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>{bundleProgress.step}</span>
                          <span>{bundleProgress.current} / {bundleProgress.total}</span>
                        </div>
                        <Progress value={bundleProgress.total > 0 ? (bundleProgress.current / bundleProgress.total) * 100 : 0} />
                      </div>
                    )}

                    <Card className="bg-muted/50">
                      <CardContent className="py-4">
                        <h4 className="font-medium text-sm mb-3">Bundle Contents:</h4>
                        <div className="grid gap-2 text-sm text-muted-foreground">
                          <div className="flex items-center gap-2">
                            <Image className="h-4 w-4" />
                            <span>/images - Scene images ({aspectRatio} format)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Film className="h-4 w-4" />
                            <span>/videos - Video clips (if generated)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Mic className="h-4 w-4" />
                            <span>/audio - Voice-over audio files</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FileJson className="h-4 w-4" />
                            <span>manifest.json - Timeline and scene metadata</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FileJson className="h-4 w-4" />
                            <span>text-overlays.json - Text layer data</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="text-xs text-muted-foreground">
                      <p>
                        The bundle includes all generated assets for the current aspect ratio ({aspectRatio}).
                        Import the manifest.json into After Effects for timeline information.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <h3 className="font-semibold">{option.label} Export</h3>
                        <p className="text-sm text-muted-foreground">{option.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          onClick={() => handleCopyToClipboard(option.format)}
                          data-testid={`button-copy-${option.format}`}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Copy
                        </Button>
                        <Button
                          onClick={() => handleExport(option.format)}
                          data-testid={`button-download-${option.format}`}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Download
                        </Button>
                      </div>
                    </div>

                    <ScrollArea className="h-64 rounded-lg border">
                      <pre className="p-4 text-sm font-mono">
                        {generateExport(option.format)}
                      </pre>
                    </ScrollArea>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
