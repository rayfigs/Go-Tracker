import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SceneCard } from "./scene-card";
import { Loader2, Layout, Film, RefreshCw, ImageIcon, Pencil, Check, X, Monitor, Smartphone, Square } from "lucide-react";
import type { Script, CinematicScript, StoryboardSection, VisualStyle, Settings, Scene, ScriptFormat, AspectRatio } from "@shared/schema";

type AnyScript = Script | CinematicScript;

interface StoryboardViewerProps {
  script: AnyScript | null;
  storyboard: StoryboardSection[] | null;
  visualStyle: VisualStyle;
  scriptFormat: ScriptFormat;
  aspectRatio: AspectRatio;
  onAspectRatioChange?: (aspectRatio: AspectRatio) => void;
  onGenerateStoryboard: () => void;
  isGenerating: boolean;
  streamingText: string;
  settings: Settings;
  onSceneImageGenerated?: (sceneId: string, imageUrl: string, aspectRatio: AspectRatio) => void;
  onScenePromptEdit?: (sceneId: string, newPrompt: string, isOverride?: boolean, aspectRatio?: AspectRatio) => void;
  onSceneFramingChange?: (sceneId: string, framing: import("@shared/schema").ImageFraming) => void;
  referenceImages?: import("@shared/schema").ReferenceImage[];
  projectId?: string;
}

const visualStyleLabels: Record<string, string> = {
  "talking-head": "Talking Head",
  "cinematic": "Cinematic",
  "motion-graphics": "Motion Graphics",
  "ugc": "UGC Style",
  "realistic-film": "35mm Film",
  "oil-painting": "Oil Painting",
  "stop-motion": "Stop Motion",
  "comic-book": "Comic Book",
  "storybook": "Storybook",
};

export function StoryboardViewer({
  script,
  storyboard,
  visualStyle,
  scriptFormat,
  aspectRatio,
  onAspectRatioChange,
  onGenerateStoryboard,
  isGenerating,
  streamingText,
  settings,
  onSceneImageGenerated,
  onScenePromptEdit,
  onSceneFramingChange,
  referenceImages,
  projectId,
}: StoryboardViewerProps) {
  const [activeSection, setActiveSection] = useState<string>("");
  const [generatingImages, setGeneratingImages] = useState<Set<string>>(new Set());
  const [sceneImages, setSceneImages] = useState<Map<string, string>>(new Map());
  const [editingPrompt, setEditingPrompt] = useState<string | null>(null);
  const [editedPromptText, setEditedPromptText] = useState<string>("");
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const isVSL = scriptFormat === "vsl";

  // Get the effective image URL for a scene based on current aspect ratio
  // Each aspect ratio is independent - no fallback to other aspect ratios
  const getEffectiveImageUrl = useCallback((scene: Scene): string | undefined => {
    // Landscape uses the base imageUrl
    if (aspectRatio === "landscape") {
      return scene.imageUrl;
    }
    // Portrait and square use their specific overrides only
    const overrides = scene.imageUrlOverrides;
    return overrides?.[aspectRatio];
  }, [aspectRatio]);

  // Load existing images from storyboard when it changes or aspect ratio changes
  useEffect(() => {
    if (storyboard) {
      const existingImages = new Map<string, string>();
      storyboard.forEach((section) => {
        section.scenes.forEach((scene) => {
          const effectiveUrl = getEffectiveImageUrl(scene);
          if (effectiveUrl) {
            existingImages.set(scene.id, effectiveUrl);
          }
        });
      });
      setSceneImages(existingImages);
    }
  }, [storyboard, aspectRatio, getEffectiveImageUrl]);

  if (!script) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Layout className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Script Yet</h3>
            <p className="text-muted-foreground">
              Go to the Script tab and generate a script first.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Get the effective prompt for a scene based on current aspect ratio
  const getEffectivePrompt = useCallback((scene: Scene): string => {
    const overrides = scene.imagePromptOverrides;
    if (overrides && overrides[aspectRatio]) {
      return overrides[aspectRatio]!;
    }
    return scene.imagePrompt;
  }, [aspectRatio]);

  const handleGenerateImage = async (scene: Scene): Promise<string | null> => {
    const apiKey = getApiKeyForProvider(settings);
    if (!apiKey) {
      console.error("No API key configured for image generation");
      return null;
    }

    setGeneratingImages((prev) => new Set(prev).add(scene.id));

    // Get global and scene-linked reference images
    const globalRefs = referenceImages?.filter(
      (ref) => ref.category === "global" || !(ref.linkedSceneIds && ref.linkedSceneIds.length > 0)
    ) || [];
    const linkedRefs = referenceImages?.filter(
      (ref) => ref.linkedSceneIds && ref.linkedSceneIds.includes(scene.id)
    ) || [];
    const referenceImageUrls = [...linkedRefs, ...globalRefs].map((ref) => ref.objectPath);

    // Use the effective prompt for the current aspect ratio
    const effectivePrompt = getEffectivePrompt(scene);

    try {
      const response = await fetch("/api/vsl/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: effectivePrompt,
          provider: settings.imageProvider,
          apiKey,
          aspectRatio,
          referenceImageUrls,
        }),
      });

      if (!response.ok) throw new Error("Failed to generate image");

      const data = await response.json();
      const imageUrl = data.imageUrl;
      
      // Update local state immediately
      setSceneImages((prev) => new Map(prev).set(scene.id, imageUrl));
      
      // Notify parent to persist the image URL in the storyboard for the current aspect ratio
      if (onSceneImageGenerated) {
        onSceneImageGenerated(scene.id, imageUrl, aspectRatio);
      }
      
      return imageUrl;
    } catch (error) {
      console.error("Error generating image:", error);
      return null;
    } finally {
      setGeneratingImages((prev) => {
        const newSet = new Set(prev);
        newSet.delete(scene.id);
        return newSet;
      });
    }
  };

  const handleGenerateAllImages = async (forceRegenerate: boolean = false) => {
    if (!storyboard) return;
    
    setIsGeneratingAll(true);
    
    try {
      // Get all scenes, optionally filtering to only those without images for current aspect ratio
      const allScenes = storyboard.flatMap((section) => section.scenes);
      const scenesToGenerate = forceRegenerate 
        ? allScenes 
        : allScenes.filter((scene) => {
            // Check if scene has an image for the current aspect ratio
            const effectiveUrl = getEffectiveImageUrl(scene);
            return !effectiveUrl && !sceneImages.has(scene.id);
          });
      
      // Generate images sequentially to avoid rate limits
      for (const scene of scenesToGenerate) {
        await handleGenerateImage(scene);
      }
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const getApiKeyForProvider = (settings: Settings): string | undefined => {
    switch (settings.imageProvider) {
      case "fal":
        return settings.falApiKey;
      case "openai":
        return settings.openaiApiKey;
      case "stability":
        return settings.stabilityApiKey;
      case "replicate":
        return settings.replicateApiKey;
      default:
        return undefined;
    }
  };

  const hasApiKey = Boolean(getApiKeyForProvider(settings));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Film className="h-6 w-6 text-primary" />
            {isVSL ? "Visual Storyboard" : "Cinematic Storyboard"}
          </h2>
          <p className="text-muted-foreground">
            {isVSL 
              ? "Scene-by-scene breakdown with shot types and timing"
              : "12-panel cinematic storyboard with visual storytelling"
            }
          </p>
        </div>
        <Badge variant="secondary" className="text-sm">
          {visualStyleLabels[visualStyle] || visualStyle}
        </Badge>
      </div>

      {/* Generate Storyboard Button */}
      {!storyboard && (
        <Card className="animated-border">
          <CardContent className="py-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <h3 className="text-lg font-semibold">Ready to Create Your Storyboard</h3>
              <p className="text-muted-foreground max-w-md">
                {isVSL 
                  ? "We'll break down your script into visual scenes with shot types, camera movements, dialog, and timing for each scene."
                  : "We'll create a 12-panel cinematic storyboard with disruption, escalation, payoff, and emotional resolution."
                }
              </p>
              <Button
                onClick={onGenerateStoryboard}
                disabled={isGenerating}
                size="lg"
                className="mt-2"
                data-testid="button-generate-storyboard"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating Storyboard...
                  </>
                ) : (
                  <>
                    <Layout className="mr-2 h-5 w-5" />
                    Generate {visualStyleLabels[visualStyle] || visualStyle} Storyboard
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Streaming Output */}
      {isGenerating && streamingText && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating your storyboard...
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64">
              <div className="bg-muted rounded-lg p-4 font-mono text-sm whitespace-pre-wrap">
                {streamingText}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Storyboard Display */}
      {storyboard && storyboard.length > 0 && (
        <>
          {/* Action Buttons */}
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">
                {storyboard.reduce((acc, s) => acc + s.scenes.length, 0)} scenes across{" "}
                {storyboard.length} sections
              </span>
              
              {/* Aspect Ratio Selector */}
              {onAspectRatioChange && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Format:</span>
                  <Select value={aspectRatio} onValueChange={(value) => onAspectRatioChange(value as AspectRatio)}>
                    <SelectTrigger className="w-[140px]" data-testid="select-aspect-ratio-storyboard">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="landscape">
                        <div className="flex items-center gap-2">
                          <Monitor className="h-4 w-4" />
                          <span>16:9</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="portrait">
                        <div className="flex items-center gap-2">
                          <Smartphone className="h-4 w-4" />
                          <span>9:16</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="square">
                        <div className="flex items-center gap-2">
                          <Square className="h-4 w-4" />
                          <span>1:1</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={onGenerateStoryboard}
                disabled={isGenerating}
                data-testid="button-regenerate-storyboard"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Regenerate Script
              </Button>
              {hasApiKey && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => handleGenerateAllImages(false)}
                    disabled={generatingImages.size > 0 || isGeneratingAll}
                    data-testid="button-generate-all-images"
                  >
                    {isGeneratingAll ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <ImageIcon className="mr-2 h-4 w-4" />
                        Generate Missing
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={() => handleGenerateAllImages(true)}
                    disabled={generatingImages.size > 0 || isGeneratingAll}
                    data-testid="button-regenerate-all-images"
                  >
                    {isGeneratingAll ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Regenerating...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Regenerate All Images
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Storyboard Tabs */}
          <Tabs
            value={activeSection || storyboard[0]?.name}
            onValueChange={setActiveSection}
          >
            <ScrollArea className="w-full">
              <TabsList className="inline-flex h-12 w-full justify-start">
                {storyboard.map((section) => (
                  <TabsTrigger
                    key={section.name}
                    value={section.name}
                    className="min-w-fit px-4"
                    data-testid={`tab-section-${section.name}`}
                  >
                    <span className="truncate">{section.name}</span>
                    <Badge variant="secondary" className="ml-2">
                      {section.scenes.length}
                    </Badge>
                  </TabsTrigger>
                ))}
              </TabsList>
            </ScrollArea>

            {storyboard.map((section) => (
              <TabsContent key={section.name} value={section.name} className="space-y-4 mt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">{section.name}</h3>
                    <p className="text-sm text-muted-foreground">{section.description}</p>
                  </div>
                </div>

                <div className={`grid gap-4 ${
                  aspectRatio === "portrait" ? "md:grid-cols-3 lg:grid-cols-4" :
                  "md:grid-cols-2 lg:grid-cols-3"
                }`}>
                  {section.scenes.map((scene) => (
                    <SceneCard
                      key={scene.id}
                      scene={scene}
                      imageUrl={sceneImages.get(scene.id)}
                      isGeneratingImage={generatingImages.has(scene.id)}
                      onGenerateImage={() => handleGenerateImage(scene)}
                      hasApiKey={hasApiKey}
                      onPromptEdit={onScenePromptEdit ? (newPrompt, isOverride) => onScenePromptEdit(scene.id, newPrompt, isOverride, aspectRatio) : undefined}
                      onFramingChange={onSceneFramingChange ? (framing) => onSceneFramingChange(scene.id, framing) : undefined}
                      characterProfiles={settings.characterProfiles}
                      aspectRatio={aspectRatio}
                      referenceImages={referenceImages}
                      projectId={projectId}
                    />
                  ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}
    </div>
  );
}
