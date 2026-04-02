import { useState, useEffect, useCallback, useRef } from "react";
import { API_BASE, buildHeaders } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SceneCard } from "./scene-card";
import { Loader2, Layout, Film, RefreshCw, ImageIcon, Pencil, Check, X, Monitor, Smartphone, Square } from "lucide-react";
import type { Script, CinematicScript, StoryboardSection, VisualStyle, Settings, Scene, Shot, ScriptFormat, AspectRatio, ImageVersion } from "@shared/schema";

type AnyScript = Script | CinematicScript;

interface StoryboardViewerProps {
  script: AnyScript | null;
  storyboard: StoryboardSection[] | null;
  visualStyle: VisualStyle;
  scriptFormat: ScriptFormat;
  aspectRatio: AspectRatio;
  onAspectRatioChange?: (aspectRatio: AspectRatio) => void;
  onGenerateStoryboard: () => void;
  onGenerateStory?: () => void;
  hasElements?: boolean;
  elements?: any; // For accessing Storyfinding character physical description
  isGenerating: boolean;
  streamingText: string;
  settings: Settings;
  onSceneImageGenerated?: (sceneId: string, imageUrl: string, aspectRatio: AspectRatio, version?: ImageVersion) => void;
  onSceneVideoGenerated?: (sceneId: string, videoUrl: string, aspectRatio: AspectRatio) => void;
  onScenePromptEdit?: (sceneId: string, newPrompt: string, isOverride?: boolean, aspectRatio?: AspectRatio) => void;
  onSceneFramingChange?: (sceneId: string, framing: import("@shared/schema").ImageFraming) => void;
  onShotImageGenerated?: (sceneId: string, shotId: string, imageUrl: string, aspectRatio: AspectRatio, version?: ImageVersion) => void;
  onShotPromptEdit?: (sceneId: string, shotId: string, newPrompt: string) => void;
  referenceImages?: import("@shared/schema").ReferenceImage[];
  projectId?: string;
  clientId?: string;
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
  onGenerateStory,
  hasElements,
  elements,
  isGenerating,
  streamingText,
  settings,
  onSceneImageGenerated,
  onSceneVideoGenerated,
  onScenePromptEdit,
  onSceneFramingChange,
  onShotImageGenerated,
  onShotPromptEdit,
  referenceImages,
  projectId,
  clientId,
}: StoryboardViewerProps) {
  const { toast } = useToast();
  const isServerManagedImageProvider = settings.imageProvider === "gemini";

  // Extract character physical description from Storyfinding elements
  const characterPhysicalDescription = elements?.character?.physicalDescription || undefined;

  const [activeSection, setActiveSection] = useState<string>("");
  const [generatingImages, setGeneratingImages] = useState<Set<string>>(new Set());
  const [sceneImages, setSceneImages] = useState<Map<string, string>>(new Map());
  const [editingPrompt, setEditingPrompt] = useState<string | null>(null);
  const [editedPromptText, setEditedPromptText] = useState<string>("");
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [generatingVideos, setGeneratingVideos] = useState<Set<string>>(new Set());
  const [sceneVideos, setSceneVideos] = useState<Map<string, string>>(new Map());
  const [isGeneratingAllVideos, setIsGeneratingAllVideos] = useState(false);
  // Image version history per scene (sceneId -> ImageVersion[])
  const [sceneImageHistory, setSceneImageHistory] = useState<Map<string, ImageVersion[]>>(new Map());
  // Prompt warnings from last generation per scene
  const [scenePromptWarnings, setScenePromptWarnings] = useState<Map<string, string[]>>(new Map());
  // Shot-level image state
  const [shotImages, setShotImages] = useState<Map<string, string>>(new Map()); // shotId → imageUrl
  const [generatingShots, setGeneratingShots] = useState<Set<string>>(new Set()); // shotIds generating
  // Shot-level image history (shotId → ImageVersion[])
  const [shotImageHistory, setShotImageHistory] = useState<Map<string, ImageVersion[]>>(new Map());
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

  // Get the effective video URL for a scene based on current aspect ratio
  const getEffectiveVideoUrl = useCallback((scene: Scene): string | undefined => {
    if (aspectRatio === "landscape") {
      return scene.videoUrl;
    }
    const overrides = scene.videoUrlOverrides;
    return overrides?.[aspectRatio];
  }, [aspectRatio]);

  // Load existing images, videos, and image history from storyboard when it changes or aspect ratio changes
  useEffect(() => {
    if (storyboard) {
      const existingImages = new Map<string, string>();
      const existingVideos = new Map<string, string>();
      const existingHistory = new Map<string, ImageVersion[]>();

      const existingShotImages = new Map<string, string>();

      storyboard.forEach((section) => {
        section.scenes.forEach((scene) => {
          const effectiveImageUrl = getEffectiveImageUrl(scene);
          if (effectiveImageUrl) {
            existingImages.set(scene.id, effectiveImageUrl);
          }
          const effectiveVideoUrl = getEffectiveVideoUrl(scene);
          if (effectiveVideoUrl) {
            existingVideos.set(scene.id, effectiveVideoUrl);
          }
          // Load image history from persisted scene data
          if (scene.imageHistory && scene.imageHistory.length > 0) {
            existingHistory.set(scene.id, scene.imageHistory);
          }
          // Load shot-level images and history
          if (scene.shots) {
            scene.shots.forEach((shot) => {
              const shotUrl = aspectRatio === "landscape"
                ? shot.imageUrl
                : shot.imageUrlOverrides?.[aspectRatio];
              if (shotUrl) {
                existingShotImages.set(shot.id, shotUrl);
              }
            });
          }
        });
      });
      // Load shot-level image history
      const existingShotHistory = new Map<string, ImageVersion[]>();
      storyboard.forEach((section) => {
        section.scenes.forEach((scene) => {
          if (scene.shots) {
            scene.shots.forEach((shot) => {
              if (shot.imageHistory && shot.imageHistory.length > 0) {
                existingShotHistory.set(shot.id, shot.imageHistory);
              }
            });
          }
        });
      });

      setSceneImages(existingImages);
      setSceneVideos(existingVideos);
      setSceneImageHistory(existingHistory);
      setShotImages(existingShotImages);
      setShotImageHistory(existingShotHistory);
    }
  }, [storyboard, aspectRatio, getEffectiveImageUrl, getEffectiveVideoUrl]);

  if (!script && !hasElements) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Layout className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Story Elements Yet</h3>
            <p className="text-muted-foreground">
              Go to the Input tab and generate your story elements first.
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
    if (!apiKey && !isServerManagedImageProvider) {
      console.error(`No API key configured for provider: ${settings.imageProvider}. Settings keys:`, Object.keys(settings));
      toast({
        title: "No API Key",
        description: `No API key found for ${settings.imageProvider}. Go to Settings tab and add your ${settings.imageProvider} API key.`,
        variant: "destructive",
      });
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
      // Get active character profiles for consistency
      const activeCharacters = (settings.characterProfiles || []).filter(c => c.isActive !== false);

      const response = await fetch(`${API_BASE}/api/vsl/generate-image`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          prompt: effectivePrompt,
          provider: settings.imageProvider,
          apiKey,
          aspectRatio,
          referenceImageUrls,
          characterProfiles: activeCharacters,
          visualConsistency: settings.visualConsistency || null,
          characterPhysicalDescription,
          visualStyle,
          clientId,
        }),
      });

      if (!response.ok) throw new Error("Failed to generate image");

      const data = await response.json();
      const imageUrl = data.imageUrl;

      // Track version history and create version object
      let newVersion: ImageVersion | undefined;
      if (data.version) {
        newVersion = {
          id: data.version.id,
          imageUrl: data.version.imageUrl,
          prompt: data.version.prompt,
          aspectRatio: data.version.aspectRatio,
          provider: data.version.provider,
          generatedAt: data.version.generatedAt,
          isFavorite: false,
          isSelected: true,
        };

        setSceneImageHistory((prev) => {
          const history = prev.get(scene.id) || [];
          // Mark all other versions as not selected
          const updatedHistory = history.map(v => ({ ...v, isSelected: false }));
          return new Map(prev).set(scene.id, [...updatedHistory, newVersion!]);
        });
      }

      // Track prompt warnings
      if (data.promptWarnings && data.promptWarnings.length > 0) {
        setScenePromptWarnings((prev) => new Map(prev).set(scene.id, data.promptWarnings));
      } else {
        // Clear warnings if none
        setScenePromptWarnings((prev) => {
          const newMap = new Map(prev);
          newMap.delete(scene.id);
          return newMap;
        });
      }

      // Update local state immediately
      setSceneImages((prev) => new Map(prev).set(scene.id, imageUrl));

      // Notify parent to persist the image URL and version in the storyboard
      if (onSceneImageGenerated) {
        onSceneImageGenerated(scene.id, imageUrl, aspectRatio, newVersion);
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

  // Generate image for an individual shot within a scene
  const handleGenerateShotImage = async (sceneId: string, shot: Shot, promptOverride?: string): Promise<string | null> => {
    const apiKey = getApiKeyForProvider(settings);
    if (!apiKey && !isServerManagedImageProvider) return null;

    setGeneratingShots((prev) => new Set(prev).add(shot.id));

    try {
      const promptToUse = promptOverride || shot.imagePrompt;
      const response = await fetch(`${API_BASE}/api/vsl/generate-image`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          prompt: promptToUse,
          provider: settings.imageProvider,
          apiKey,
          aspectRatio,
          characterProfiles: (settings.characterProfiles || []).filter(c => c.isActive !== false),
          visualConsistency: settings.visualConsistency || null,
          characterPhysicalDescription,
          visualStyle,
          clientId,
        }),
      });

      if (!response.ok) throw new Error("Failed to generate shot image");

      const data = await response.json();
      const imageUrl = data.imageUrl;

      // Create version entry for shot history
      let newVersion: ImageVersion | undefined;
      if (data.version) {
        newVersion = {
          id: data.version.id,
          imageUrl: data.version.imageUrl,
          prompt: data.version.prompt,
          aspectRatio: data.version.aspectRatio,
          provider: data.version.provider,
          generatedAt: data.version.generatedAt,
          isFavorite: false,
          isSelected: true,
        };

        setShotImageHistory((prev) => {
          const history = prev.get(shot.id) || [];
          const updatedHistory = history.map(v => ({ ...v, isSelected: false }));
          return new Map(prev).set(shot.id, [...updatedHistory, newVersion!]);
        });
      }

      // Update local shot image state
      setShotImages((prev) => new Map(prev).set(shot.id, imageUrl));

      // Notify parent to persist (pass version for history tracking)
      if (onShotImageGenerated) {
        onShotImageGenerated(sceneId, shot.id, imageUrl, aspectRatio, newVersion);
      }

      return imageUrl;
    } catch (error) {
      console.error("Error generating shot image:", error);
      return null;
    } finally {
      setGeneratingShots((prev) => {
        const newSet = new Set(prev);
        newSet.delete(shot.id);
        return newSet;
      });
    }
  };

  const handleGenerateAllImages = async (forceRegenerate: boolean = false) => {
    if (!storyboard) return;

    setIsGeneratingAll(true);

    try {
      // Build a list of all generation tasks: hero images + individual shots
      type ImageTask = {
        type: "hero";
        scene: Scene;
      } | {
        type: "shot";
        scene: Scene;
        shot: Shot;
      };

      const tasks: ImageTask[] = [];
      const allScenes = storyboard.flatMap((section) => section.scenes);

      for (const scene of allScenes) {
        // Always generate hero image for every scene
        const heroUrl = getEffectiveImageUrl(scene);
        const hasHeroImage = !!heroUrl || sceneImages.has(scene.id);
        if (forceRegenerate || !hasHeroImage) {
          tasks.push({ type: "hero", scene });
        }

        // Also generate shot images if scene has shots
        if (scene.shots && scene.shots.length > 0) {
          for (const shot of scene.shots) {
            const shotUrl = shotImages.get(shot.id) || (aspectRatio === "landscape" ? shot.imageUrl : shot.imageUrlOverrides?.[aspectRatio]);
            const hasShotImage = !!shotUrl;
            if (forceRegenerate || !hasShotImage) {
              tasks.push({ type: "shot", scene, shot });
            }
          }
        }
      }

      // Generate images in parallel batches of 3
      const batchSize = 3;
      for (let i = 0; i < tasks.length; i += batchSize) {
        const batch = tasks.slice(i, i + batchSize);
        await Promise.allSettled(batch.map((task) => {
          if (task.type === "hero") {
            return handleGenerateImage(task.scene);
          } else {
            return handleGenerateShotImage(task.scene.id, task.shot);
          }
        }));
      }
    } finally {
      setIsGeneratingAll(false);
    }
  };

  // Handle selecting a version from image history
  const handleImageHistorySelect = (sceneId: string, version: ImageVersion) => {
    // Update local state with selected version's image
    setSceneImages((prev) => new Map(prev).set(sceneId, version.imageUrl));

    // Update history to mark this version as selected
    setSceneImageHistory((prev) => {
      const history = prev.get(sceneId) || [];
      const updatedHistory = history.map(v => ({
        ...v,
        isSelected: v.id === version.id,
      }));
      return new Map(prev).set(sceneId, updatedHistory);
    });

    // Persist to parent (pass updated version with isSelected: true)
    if (onSceneImageGenerated) {
      const selectedVersion = { ...version, isSelected: true };
      onSceneImageGenerated(sceneId, version.imageUrl, version.aspectRatio as AspectRatio, selectedVersion);
    }
  };

  // Handle selecting a version from shot image history
  const handleShotImageHistorySelect = (sceneId: string, shotId: string, version: ImageVersion) => {
    setShotImages((prev) => new Map(prev).set(shotId, version.imageUrl));

    setShotImageHistory((prev) => {
      const history = prev.get(shotId) || [];
      const updatedHistory = history.map(v => ({ ...v, isSelected: v.id === version.id }));
      return new Map(prev).set(shotId, updatedHistory);
    });

    if (onShotImageGenerated) {
      const selectedVersion = { ...version, isSelected: true };
      onShotImageGenerated(sceneId, shotId, version.imageUrl, version.aspectRatio as AspectRatio, selectedVersion);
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
      case "ideogram":
        return settings.ideogramApiKey;
      case "gemini":
        return undefined;
      default:
        return undefined;
    }
  };

  const getVideoApiKeyForProvider = (settings: Settings): string | undefined => {
    switch (settings.videoProvider || "runway") {
      case "runway":
        return settings.runwayApiKey;
      case "kling":
        return settings.klingApiKey;
      case "luma":
        return settings.lumaApiKey;
      case "veo":
        return "";
      default:
        return undefined;
    }
  };

  const hasApiKey = isServerManagedImageProvider || Boolean(getApiKeyForProvider(settings));
  const isServerManagedVideoProvider = (settings.videoProvider || "runway") === "veo";
  const hasVideoApiKey = isServerManagedVideoProvider || Boolean(getVideoApiKeyForProvider(settings));

  const handleGenerateVideo = async (scene: Scene): Promise<string | null> => {
    const apiKey = getVideoApiKeyForProvider(settings);
    if (!apiKey && !isServerManagedVideoProvider) {
      console.error("No API key configured for video generation");
      return null;
    }

    const imageUrl = sceneImages.get(scene.id) || getEffectiveImageUrl(scene);
    if (!imageUrl) {
      console.error("No image available to generate video from");
      return null;
    }

    setGeneratingVideos((prev) => new Set(prev).add(scene.id));

    try {
      const response = await fetch(`${API_BASE}/api/vsl/generate-video`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          imageUrl,
          prompt: `${scene.cameraMovement}. ${scene.visualDescription.slice(0, 100)}`,
          provider: settings.videoProvider || "runway",
          apiKey,
          aspectRatio,
          duration: scene.duration,
        }),
      });

      // Handle SSE stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let videoUrl: string | null = null;

      if (reader) {
        let buffer = "";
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
                if (data.type === "complete" && data.videoUrl) {
                  videoUrl = data.videoUrl;
                } else if (data.type === "error") {
                  throw new Error(data.error);
                }
              } catch (e) {
                // Ignore parse errors for partial data
              }
            }
          }
        }
      }

      if (videoUrl) {
        // Update local state
        setSceneVideos((prev) => new Map(prev).set(scene.id, videoUrl!));

        // Notify parent to persist
        if (onSceneVideoGenerated) {
          onSceneVideoGenerated(scene.id, videoUrl, aspectRatio);
        }
      }

      return videoUrl;
    } catch (error) {
      console.error("Error generating video:", error);
      return null;
    } finally {
      setGeneratingVideos((prev) => {
        const newSet = new Set(prev);
        newSet.delete(scene.id);
        return newSet;
      });
    }
  };

  const handleGenerateAllVideos = async () => {
    if (!storyboard) return;

    setIsGeneratingAllVideos(true);

    try {
      // Get scenes that have images but no videos
      const allScenes = storyboard.flatMap((section) => section.scenes);
      const scenesToGenerate = allScenes.filter((scene) => {
        const hasImage = sceneImages.has(scene.id) || getEffectiveImageUrl(scene);
        const hasVideo = sceneVideos.has(scene.id) || getEffectiveVideoUrl(scene);
        return hasImage && !hasVideo;
      });

      // Generate videos sequentially to avoid rate limits
      for (const scene of scenesToGenerate) {
        await handleGenerateVideo(scene);
      }
    } finally {
      setIsGeneratingAllVideos(false);
    }
  };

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

      {/* Generate Story / Storyboard Buttons */}
      {!storyboard && (
        <Card className="animated-border">
          <CardContent className="py-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <h3 className="text-lg font-semibold">Ready to Create Your Story</h3>
              <p className="text-muted-foreground max-w-md">
                {onGenerateStory && hasElements
                  ? "Generate a complete character-driven story with scenes, dialog, and visual direction — all created together for a coherent narrative."
                  : isVSL
                  ? "We'll break down your script into visual scenes with shot types, camera movements, dialog, and timing for each scene."
                  : "We'll create a cinematic storyboard with disruption, escalation, payoff, and emotional resolution."
                }
              </p>
              <div className="flex flex-col sm:flex-row gap-3 mt-2">
                {onGenerateStory && hasElements && (
                  <Button
                    onClick={onGenerateStory}
                    disabled={isGenerating}
                    size="lg"
                    data-testid="button-generate-story"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Creating Story...
                      </>
                    ) : (
                      <>
                        <Film className="mr-2 h-5 w-5" />
                        Generate Story (Recommended)
                      </>
                    )}
                  </Button>
                )}
                {script && (
                  <Button
                    onClick={onGenerateStoryboard}
                    disabled={isGenerating}
                    size="lg"
                    variant={onGenerateStory && hasElements ? "outline" : "default"}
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
                        Generate from Script (Legacy)
                      </>
                    )}
                  </Button>
                )}
              </div>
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
              {hasVideoApiKey && (
                <Button
                  variant="outline"
                  onClick={handleGenerateAllVideos}
                  disabled={generatingVideos.size > 0 || isGeneratingAllVideos || isGeneratingAll}
                  data-testid="button-generate-all-videos"
                >
                  {isGeneratingAllVideos ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Videos...
                    </>
                  ) : (
                    <>
                      <Film className="mr-2 h-4 w-4" />
                      Generate Videos
                    </>
                  )}
                </Button>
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
                      videoUrl={sceneVideos.get(scene.id)}
                      isGeneratingImage={generatingImages.has(scene.id)}
                      isGeneratingVideo={generatingVideos.has(scene.id)}
                      onGenerateImage={() => handleGenerateImage(scene)}
                      onGenerateVideo={() => handleGenerateVideo(scene)}
                      hasApiKey={hasApiKey}
                      hasVideoApiKey={hasVideoApiKey}
                      onPromptEdit={onScenePromptEdit ? (newPrompt, isOverride) => onScenePromptEdit(scene.id, newPrompt, isOverride, aspectRatio) : undefined}
                      onFramingChange={onSceneFramingChange ? (framing) => onSceneFramingChange(scene.id, framing) : undefined}
                      characterProfiles={settings.characterProfiles}
                      aspectRatio={aspectRatio}
                      referenceImages={referenceImages}
                      projectId={projectId}
                      imageHistory={sceneImageHistory.get(scene.id) || []}
                      onImageHistorySelect={(version) => handleImageHistorySelect(scene.id, version)}
                      promptWarnings={scenePromptWarnings.get(scene.id) || []}
                      shotImageUrls={shotImages}
                      generatingShotIds={generatingShots}
                      onGenerateShotImage={(shot, promptOverride) => handleGenerateShotImage(scene.id, shot, promptOverride)}
                      onShotPromptEdit={onShotPromptEdit ? (shotId, newPrompt) => onShotPromptEdit(scene.id, shotId, newPrompt) : undefined}
                      shotImageHistory={shotImageHistory}
                      onShotImageHistorySelect={(shotId, version) => handleShotImageHistorySelect(scene.id, shotId, version)}
                      characterPhysicalDescription={characterPhysicalDescription}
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
