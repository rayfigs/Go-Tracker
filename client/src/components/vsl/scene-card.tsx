import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, ImageIcon, Camera, Clock, Video, MessageSquare, Pencil, Check, X, Wand2, Sparkles, Link2, Link2Off, Move, ZoomIn, Layers, History, Star, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Scene, Shot, CharacterProfile, AspectRatio, ReferenceImage, ImageFraming, ImagePromptOverrides, ImageVersion } from "@shared/schema";

interface SceneCardProps {
  scene: Scene;
  imageUrl?: string;
  videoUrl?: string;
  isGeneratingImage: boolean;
  isGeneratingVideo?: boolean;
  onGenerateImage: () => void;
  onGenerateVideo?: () => void;
  hasApiKey: boolean;
  hasVideoApiKey?: boolean;
  onPromptEdit?: (newPrompt: string, isOverride?: boolean) => void;
  onFramingChange?: (framing: ImageFraming) => void;
  characterProfiles?: CharacterProfile[];
  aspectRatio?: AspectRatio;
  referenceImages?: ReferenceImage[];
  projectId?: string;
  // Image history for version tracking
  imageHistory?: ImageVersion[];
  onImageHistorySelect?: (version: ImageVersion) => void;
  onImageHistoryAdd?: (version: ImageVersion) => void;
  // Prompt warnings from last generation
  promptWarnings?: string[];
  // Shot-level image generation
  shotImageUrls?: Map<string, string>; // shotId → imageUrl for current aspect ratio
  generatingShotIds?: Set<string>;     // shotIds currently generating
  onGenerateShotImage?: (shot: Shot, promptOverride?: string) => void;
  onShotPromptEdit?: (shotId: string, newPrompt: string) => void;
  shotImageHistory?: Map<string, ImageVersion[]>; // shotId → versions
  onShotImageHistorySelect?: (shotId: string, version: ImageVersion) => void;
  characterPhysicalDescription?: string; // From Storyfinding — injected into refine requests
}

export function SceneCard({
  scene,
  imageUrl,
  videoUrl,
  isGeneratingImage,
  isGeneratingVideo = false,
  onGenerateImage,
  onGenerateVideo,
  hasApiKey,
  hasVideoApiKey = false,
  onPromptEdit,
  onFramingChange,
  characterProfiles,
  aspectRatio = "landscape",
  referenceImages = [],
  projectId,
  imageHistory = [],
  onImageHistorySelect,
  onImageHistoryAdd,
  promptWarnings = [],
  shotImageUrls = new Map(),
  generatingShotIds = new Set(),
  onGenerateShotImage,
  onShotPromptEdit,
  shotImageHistory = new Map(),
  onShotImageHistorySelect,
  characterPhysicalDescription,
}: SceneCardProps) {
  const { toast } = useToast();
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const [aiFeedback, setAiFeedback] = useState("");
  const [isRefiningPrompt, setIsRefiningPrompt] = useState(false);
  const [showAiFeedback, setShowAiFeedback] = useState(false);
  const [isLinkingRef, setIsLinkingRef] = useState(false);
  const [showFramingControls, setShowFramingControls] = useState(false);
  const [showImageHistory, setShowImageHistory] = useState(false);
  const [localFraming, setLocalFraming] = useState<ImageFraming>(
    scene.imageFraming || { focalPointX: 50, focalPointY: 50, zoom: 100 }
  );

  // Get the effective prompt for the current aspect ratio
  const effectivePrompt = useMemo(() => {
    const overrides = scene.imagePromptOverrides;
    if (overrides && overrides[aspectRatio]) {
      return overrides[aspectRatio]!;
    }
    return scene.imagePrompt;
  }, [scene.imagePrompt, scene.imagePromptOverrides, aspectRatio]);

  // Check if current aspect ratio has an override
  const hasOverride = useMemo(() => {
    return Boolean(scene.imagePromptOverrides?.[aspectRatio]);
  }, [scene.imagePromptOverrides, aspectRatio]);

  // Shot carousel state: -1 = hero frame (scene-level), 0+ = shot index
  const hasShots = Boolean(scene.shots && scene.shots.length > 1);
  const [currentShotIndex, setCurrentShotIndex] = useState(-1);
  const totalSlides = hasShots ? (scene.shots!.length + 1) : 1;
  const currentShot = hasShots && currentShotIndex >= 0 ? scene.shots![currentShotIndex] : null;

  // Filter history for current aspect ratio — shot-aware
  const historyForAspectRatio = useMemo(() => {
    if (currentShot) {
      const shotHistory = shotImageHistory.get(currentShot.id) || [];
      return shotHistory.filter(v => v.aspectRatio === aspectRatio);
    }
    return imageHistory.filter(v => v.aspectRatio === aspectRatio);
  }, [imageHistory, shotImageHistory, aspectRatio, currentShot]);

  const currentSlideImageUrl = currentShot
    ? (shotImageUrls.get(currentShot.id) || currentShot.imageUrl)
    : imageUrl;

  const currentSlidePrompt = currentShot ? currentShot.imagePrompt : effectivePrompt;

  const isCurrentShotGenerating = currentShot
    ? generatingShotIds.has(currentShot.id)
    : isGeneratingImage;

  const [editedPrompt, setEditedPrompt] = useState(currentSlidePrompt);

  useEffect(() => {
    setEditedPrompt(currentSlidePrompt);
    setIsEditingPrompt(false);
    setShowAiFeedback(false);
  }, [currentSlidePrompt, currentShotIndex]);

  useEffect(() => {
    setLocalFraming(scene.imageFraming || { focalPointX: 50, focalPointY: 50, zoom: 100 });
  }, [scene.imageFraming]);

  const linkedRefs = referenceImages.filter(
    (ref) => ref.linkedSceneIds && ref.linkedSceneIds.includes(scene.id)
  );
  const availableRefs = referenceImages.filter(
    (ref) => !ref.linkedSceneIds || !ref.linkedSceneIds.includes(scene.id)
  );

  const handleLinkReference = async (refId: string) => {
    if (!projectId) return;
    setIsLinkingRef(true);
    try {
      await apiRequest("POST", `/api/projects/${projectId}/reference-images/${refId}/link`, {
        sceneId: scene.id,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reference-images"] });
    } catch (error) {
      console.error("Failed to link reference:", error);
    } finally {
      setIsLinkingRef(false);
    }
  };

  const handleUnlinkReference = async (refId: string) => {
    if (!projectId) return;
    setIsLinkingRef(true);
    try {
      await apiRequest("POST", `/api/projects/${projectId}/reference-images/${refId}/unlink`, {
        sceneId: scene.id,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reference-images"] });
    } catch (error) {
      console.error("Failed to unlink reference:", error);
    } finally {
      setIsLinkingRef(false);
    }
  };

  // Determine if we're editing an override (non-landscape) or the base prompt
  const isEditingOverride = aspectRatio !== "landscape";

  const handleSavePrompt = () => {
    if (currentShot && onShotPromptEdit) {
      if (editedPrompt !== currentShot.imagePrompt) {
        onShotPromptEdit(currentShot.id, editedPrompt);
      }
    } else if (onPromptEdit && editedPrompt !== effectivePrompt) {
      onPromptEdit(editedPrompt, isEditingOverride);
    }
    setIsEditingPrompt(false);
  };

  const handleCancelEdit = () => {
    setEditedPrompt(effectivePrompt);
    setIsEditingPrompt(false);
  };

  const [applyToAllShots, setApplyToAllShots] = useState(false);

  const handleAiRefine = async () => {
    if (!aiFeedback.trim()) return;
    if (!currentShot && !onPromptEdit) return;
    if (currentShot && !onShotPromptEdit) return;

    setIsRefiningPrompt(true);
    try {
      // Build sequence context for multi-shot scenes
      let siblingShots: Array<{ shotNumber: number; prompt: string; imageUrl?: string; isCurrent: boolean }> | undefined;
      let revisionHistory: Array<{ prompt: string; imageUrl?: string }> | undefined;

      if (currentShot && hasShots && scene.shots) {
        siblingShots = scene.shots.map((shot, idx) => ({
          shotNumber: idx + 1,
          prompt: shot.imagePrompt,
          imageUrl: shotImageUrls.get(shot.id) || shot.imageUrl || undefined,
          isCurrent: shot.id === currentShot.id,
        }));

        // Include revision history for this specific shot
        const shotHistory = shotImageHistory.get(currentShot.id) || [];
        if (shotHistory.length > 0) {
          revisionHistory = shotHistory.map(v => ({
            prompt: v.prompt,
            imageUrl: v.imageUrl,
          }));
        }
      }

      const response = await apiRequest("POST", "/api/vsl/refine-prompt", {
        currentPrompt: currentSlidePrompt,
        feedback: aiFeedback,
        characterProfiles: characterProfiles || [],
        imageUrl: currentSlideImageUrl,
        aspectRatio: aspectRatio,
        siblingShots,
        revisionHistory,
        applyToSiblings: applyToAllShots && hasShots,
        originalDescription: currentShot?.visualDescription || scene.visualDescription,
        shotType: currentShot?.shotType || scene.shotType,
        cameraMovement: currentShot?.cameraMovement || scene.cameraMovement,
        characterPhysicalDescription,
      }, 60000);
      const data = await response.json();

      if (applyToAllShots && data.siblingPrompts && scene.shots && onShotPromptEdit) {
        // Apply refined prompts to ALL shots and auto-regenerate each
        for (const sp of data.siblingPrompts) {
          const targetShot = scene.shots[sp.shotNumber - 1];
          if (targetShot) {
            onShotPromptEdit(targetShot.id, sp.refinedPrompt);
            if (onGenerateShotImage) {
              onGenerateShotImage(targetShot, sp.refinedPrompt);
            }
          }
        }
        // Update local display for current shot
        const currentShotData = data.siblingPrompts.find((sp: any) =>
          scene.shots![sp.shotNumber - 1]?.id === currentShot!.id
        );
        if (currentShotData) {
          setEditedPrompt(currentShotData.refinedPrompt);
        }
        toast({
          title: "Regenerating All Shots",
          description: `Applied corrections to ${data.siblingPrompts.length} shots and started generation.`,
        });
      } else if (data.refinedPrompt) {
        if (currentShot && onShotPromptEdit) {
          onShotPromptEdit(currentShot.id, data.refinedPrompt);
          // Auto-regenerate with the refined prompt
          if (onGenerateShotImage) {
            onGenerateShotImage(currentShot, data.refinedPrompt);
          }
        } else if (onPromptEdit) {
          onPromptEdit(data.refinedPrompt, isEditingOverride);
          // Auto-regenerate hero image with refined prompt
          onGenerateImage();
        }
        setEditedPrompt(data.refinedPrompt);
        toast({
          title: "Regenerating with Refined Prompt",
          description: "Prompt updated and new image generation started.",
        });
      }
      setAiFeedback("");
      setShowAiFeedback(false);
    } catch (error) {
      console.error("Failed to refine prompt:", error);
      toast({
        title: "Refinement Failed",
        description: "Could not refine the prompt. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsRefiningPrompt(false);
    }
  };
  return (
    <Card className="overflow-visible hover-elevate">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm font-medium">
            Scene {scene.sceneNumber}
          </CardTitle>
          <div className="flex items-center gap-1">
            {projectId && referenceImages.length > 0 && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isLinkingRef}
                    title="Link reference images"
                    data-testid={`button-link-ref-${scene.id}`}
                  >
                    <Link2 className="h-3 w-3" />
                    {linkedRefs.length > 0 && (
                      <span className="ml-1 text-xs">{linkedRefs.length}</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-2" align="end">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Reference Images</p>
                    
                    {linkedRefs.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Linked to this scene:</p>
                        <div className="flex flex-wrap gap-1">
                          {linkedRefs.map((ref) => (
                            <div
                              key={ref.id}
                              className="relative group w-12 h-12 rounded overflow-hidden"
                            >
                              <img
                                src={ref.objectPath}
                                alt={ref.filename}
                                className="w-full h-full object-cover"
                              />
                              <Button
                                variant="destructive"
                                size="icon"
                                className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-80 transition-opacity flex items-center justify-center rounded-none"
                                onClick={() => handleUnlinkReference(ref.id)}
                                disabled={isLinkingRef}
                                data-testid={`button-unlink-ref-${ref.id}`}
                              >
                                <Link2Off className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {availableRefs.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">
                          {linkedRefs.length > 0 ? "Add more:" : "Available:"}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {availableRefs.map((ref) => (
                            <Button
                              key={ref.id}
                              variant="ghost"
                              className="w-12 h-12 p-0 rounded overflow-hidden hover-elevate"
                              onClick={() => handleLinkReference(ref.id)}
                              disabled={isLinkingRef}
                              data-testid={`button-add-ref-${ref.id}`}
                            >
                              <img
                                src={ref.objectPath}
                                alt={ref.filename}
                                className="w-full h-full object-cover"
                              />
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {referenceImages.length === 0 && (
                      <p className="text-xs text-muted-foreground">No reference images uploaded</p>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            )}
            {/* Image History Button */}
            {historyForAspectRatio.length > 0 && (onImageHistorySelect || (currentShot && onShotImageHistorySelect)) && (
              <Popover open={showImageHistory} onOpenChange={setShowImageHistory}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Image history"
                    data-testid={`button-image-history-${scene.id}`}
                  >
                    <History className="h-3 w-3" />
                    <span className="ml-1 text-xs">{historyForAspectRatio.length}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-3" align="end">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium">Image Versions ({aspectRatio})</p>
                      <Badge variant="secondary" className="text-[10px]">
                        {historyForAspectRatio.length} saved
                      </Badge>
                    </div>
                    <ScrollArea className="h-[200px]">
                      <div className="grid grid-cols-3 gap-2 pr-2">
                        {historyForAspectRatio.map((version, idx) => (
                          <div
                            key={version.id}
                            className={`relative group cursor-pointer rounded overflow-hidden border-2 transition-all ${
                              version.imageUrl === currentSlideImageUrl
                                ? "border-primary"
                                : "border-transparent hover:border-primary/50"
                            }`}
                            onClick={() => {
                              if (currentShot && onShotImageHistorySelect) {
                                onShotImageHistorySelect(currentShot.id, version);
                              } else if (onImageHistorySelect) {
                                onImageHistorySelect(version);
                              }
                              setShowImageHistory(false);
                              toast({
                                title: "Image Restored",
                                description: `Restored version from ${new Date(version.generatedAt).toLocaleTimeString()}`,
                              });
                            }}
                          >
                            <img
                              src={version.imageUrl}
                              alt={`Version ${idx + 1}`}
                              className="w-full aspect-square object-cover"
                            />
                            {version.imageUrl === currentSlideImageUrl && (
                              <Badge
                                variant="default"
                                className="absolute top-1 right-1 text-[8px] px-1 py-0"
                              >
                                Active
                              </Badge>
                            )}
                            {version.isFavorite && (
                              <Star className="absolute top-1 left-1 h-3 w-3 text-yellow-500 fill-yellow-500" />
                            )}
                            <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-[8px] text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {new Date(version.generatedAt).toLocaleTimeString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                    <p className="text-[10px] text-muted-foreground">
                      Click to restore a previous version
                    </p>
                  </div>
                </PopoverContent>
              </Popover>
            )}
            <Badge variant="secondary" className="text-xs">
              <Clock className="mr-1 h-3 w-3" />
              {scene.duration}s
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Image/Video Area with Shot Carousel */}
        <div className={`bg-muted rounded-lg flex items-center justify-center relative overflow-hidden ${
          aspectRatio === "portrait" ? "aspect-[9/16]" :
          aspectRatio === "square" ? "aspect-square" :
          "aspect-video"
        }`}>
          {/* Carousel navigation arrows */}
          {hasShots && (
            <>
              <button
                className="absolute left-1 top-1/2 -translate-y-1/2 z-10 bg-background/80 hover:bg-background rounded-full p-1 transition-opacity"
                onClick={() => setCurrentShotIndex((prev) => prev <= -1 ? totalSlides - 2 : prev - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                className="absolute right-1 top-1/2 -translate-y-1/2 z-10 bg-background/80 hover:bg-background rounded-full p-1 transition-opacity"
                onClick={() => setCurrentShotIndex((prev) => prev >= totalSlides - 2 ? -1 : prev + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {/* Shot indicator */}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1">
                <Badge
                  variant={currentShotIndex === -1 ? "default" : "secondary"}
                  className="text-[9px] px-1.5 py-0 cursor-pointer"
                  onClick={() => setCurrentShotIndex(-1)}
                >
                  Hero
                </Badge>
                {scene.shots!.map((shot, i) => (
                  <Badge
                    key={shot.id}
                    variant={currentShotIndex === i ? "default" : "secondary"}
                    className="text-[9px] px-1.5 py-0 cursor-pointer"
                    onClick={() => setCurrentShotIndex(i)}
                  >
                    {shot.duration}s
                  </Badge>
                ))}
              </div>
            </>
          )}

          {videoUrl && currentShotIndex === -1 ? (
            <>
              <video
                src={videoUrl}
                className="absolute inset-0 w-full h-full object-cover"
                loop
                muted
                autoPlay
                playsInline
              />
              <Badge
                variant="secondary"
                className="absolute top-2 left-2 text-[10px] bg-background/80"
              >
                <Video className="h-3 w-3 mr-1" />
                Video
              </Badge>
              {onFramingChange && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute top-2 right-2 opacity-70 hover:opacity-100"
                  onClick={() => setShowFramingControls(!showFramingControls)}
                  title="Adjust framing"
                  data-testid={`button-framing-${scene.id}`}
                >
                  <Move className="h-3 w-3" />
                </Button>
              )}
            </>
          ) : currentSlideImageUrl ? (
            <>
              <img
                src={currentSlideImageUrl}
                alt={currentShot ? `Shot ${currentShot.shotNumber}` : `Scene ${scene.sceneNumber}`}
                className="absolute inset-0 w-full h-full"
                style={{
                  objectFit: localFraming.zoom < 100 ? 'contain' : 'cover',
                  transform: localFraming.zoom >= 100 ? `scale(${localFraming.zoom / 100})` : 'none',
                  transformOrigin: `${localFraming.focalPointX}% ${localFraming.focalPointY}%`,
                  objectPosition: `${localFraming.focalPointX}% ${localFraming.focalPointY}%`,
                  backgroundColor: 'black',
                }}
              />
              {/* Shot label overlay */}
              {currentShot && (
                <Badge
                  variant="secondary"
                  className="absolute top-2 left-2 text-[10px] bg-background/80"
                >
                  Shot {currentShot.shotNumber} · {currentShot.shotType}
                </Badge>
              )}
              {onFramingChange && currentShotIndex === -1 && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute top-2 right-2 opacity-70 hover:opacity-100"
                  onClick={() => setShowFramingControls(!showFramingControls)}
                  title="Adjust framing"
                  data-testid={`button-framing-${scene.id}`}
                >
                  <Move className="h-3 w-3" />
                </Button>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground p-4">
              <ImageIcon className="h-8 w-8" />
              {currentShot && (
                <span className="text-[10px] font-medium">Shot {currentShot.shotNumber} · {currentShot.shotType}</span>
              )}
              {hasApiKey ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (currentShot && onGenerateShotImage) {
                      onGenerateShotImage(currentShot);
                    } else {
                      onGenerateImage();
                    }
                  }}
                  disabled={isCurrentShotGenerating}
                  data-testid={`button-generate-image-${scene.id}`}
                >
                  {isCurrentShotGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="mr-2 h-3 w-3" />
                      Generate
                    </>
                  )}
                </Button>
              ) : (
                <span className="text-xs text-center">
                  Add API key in Settings to generate images
                </span>
              )}
            </div>
          )}
        </div>

        {/* Video Generation Button - show when image exists but no video */}
        {imageUrl && !videoUrl && hasVideoApiKey && onGenerateVideo && (
          <Button
            variant="outline"
            size="sm"
            onClick={onGenerateVideo}
            disabled={isGeneratingVideo}
            className="w-full"
            data-testid={`button-generate-video-${scene.id}`}
          >
            {isGeneratingVideo ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Generating Video...
              </>
            ) : (
              <>
                <Video className="mr-2 h-3 w-3" />
                Generate Video Clip
              </>
            )}
          </Button>
        )}
        
        {/* Framing Controls */}
        {showFramingControls && imageUrl && onFramingChange && (
          <div className="space-y-3 p-3 bg-muted/50 rounded-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Move className="h-3 w-3" />
                Image Framing
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onFramingChange(localFraming);
                  setShowFramingControls(false);
                  toast({ title: "Framing Saved", description: "Image framing has been updated." });
                }}
                data-testid={`button-save-framing-${scene.id}`}
              >
                <Check className="h-3 w-3 mr-1" />
                Save
              </Button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Horizontal Position</span>
                <span className="text-xs">{localFraming.focalPointX}%</span>
              </div>
              <Slider
                value={[localFraming.focalPointX]}
                onValueChange={(value) => setLocalFraming({ ...localFraming, focalPointX: value[0] })}
                min={0}
                max={100}
                step={1}
                className="w-full"
                data-testid={`slider-focal-x-${scene.id}`}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Vertical Position</span>
                <span className="text-xs">{localFraming.focalPointY}%</span>
              </div>
              <Slider
                value={[localFraming.focalPointY]}
                onValueChange={(value) => setLocalFraming({ ...localFraming, focalPointY: value[0] })}
                min={0}
                max={100}
                step={1}
                className="w-full"
                data-testid={`slider-focal-y-${scene.id}`}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <ZoomIn className="h-3 w-3" />
                  Zoom
                </span>
                <span className="text-xs">{localFraming.zoom}%</span>
              </div>
              <Slider
                value={[localFraming.zoom]}
                onValueChange={(value) => setLocalFraming({ ...localFraming, zoom: value[0] })}
                min={50}
                max={200}
                step={5}
                className="w-full"
                data-testid={`slider-zoom-${scene.id}`}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setLocalFraming({ focalPointX: 50, focalPointY: 50, zoom: 100 });
                }}
                data-testid={`button-reset-framing-${scene.id}`}
              >
                Reset
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={onGenerateImage}
                disabled={isGeneratingImage || !hasApiKey}
                data-testid={`button-regenerate-${scene.id}`}
              >
                {isGeneratingImage ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <>
                    <ImageIcon className="h-3 w-3 mr-1" />
                    Regenerate
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Prompt Warnings */}
        {promptWarnings.length > 0 && (
          <div className="flex items-start gap-2 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
            <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-yellow-600 dark:text-yellow-400">
                Prompt was automatically improved
              </p>
              <ul className="text-[10px] text-muted-foreground space-y-0.5">
                {promptWarnings.map((warning, idx) => (
                  <li key={idx}>• {warning}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Image Prompt Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Wand2 className="h-3 w-3" />
                Image Prompt
              </span>
              {hasOverride && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      <Layers className="h-2.5 w-2.5 mr-0.5" />
                      {aspectRatio}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>This is a {aspectRatio}-specific override prompt</p>
                  </TooltipContent>
                </Tooltip>
              )}
              {isEditingOverride && !hasOverride && (
                <span className="text-[10px] text-muted-foreground italic">
                  (editing will create {aspectRatio} override)
                </span>
              )}
            </div>
            {(onPromptEdit || (currentShot && onShotPromptEdit)) && !isEditingPrompt && (
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowAiFeedback(!showAiFeedback)}
                  title="AI Refine"
                  data-testid={`button-ai-refine-${scene.id}`}
                >
                  <Sparkles className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsEditingPrompt(true)}
                  title="Edit Manually"
                  data-testid={`button-edit-prompt-${scene.id}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
          
          {/* AI Feedback Input */}
          {showAiFeedback && !isEditingPrompt && (
            <div className="space-y-2 p-2 bg-muted/50 rounded-md">
              <p className="text-xs text-muted-foreground">
                Describe what you want to change:
              </p>
              <Input
                value={aiFeedback}
                onChange={(e) => setAiFeedback(e.target.value)}
                placeholder="e.g., Make the lighting warmer, add rain..."
                className="text-xs"
                disabled={isRefiningPrompt}
                onKeyDown={(e) => e.key === 'Enter' && handleAiRefine()}
                data-testid={`input-ai-feedback-${scene.id}`}
              />
              {hasShots && currentShot && (
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyToAllShots}
                    onChange={(e) => setApplyToAllShots(e.target.checked)}
                    className="rounded border-muted-foreground/50"
                    disabled={isRefiningPrompt}
                  />
                  Apply fix to all shots in this scene
                </label>
              )}
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowAiFeedback(false);
                    setAiFeedback("");
                  }}
                  disabled={isRefiningPrompt}
                  data-testid={`button-cancel-ai-${scene.id}`}
                >
                  <X className="h-3 w-3" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAiRefine}
                  disabled={isRefiningPrompt || !aiFeedback.trim()}
                  data-testid={`button-apply-ai-${scene.id}`}
                >
                  {isRefiningPrompt ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 mr-1" />
                      {applyToAllShots && hasShots ? "Apply to All Shots" : "Apply"}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
          
          {isEditingPrompt ? (
            <div className="space-y-2">
              <Textarea
                value={editedPrompt}
                onChange={(e) => setEditedPrompt(e.target.value)}
                className="text-xs min-h-[80px]"
                data-testid={`textarea-prompt-${scene.id}`}
              />
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleCancelEdit}
                  data-testid={`button-cancel-prompt-${scene.id}`}
                >
                  <X className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={handleSavePrompt}
                  data-testid={`button-save-prompt-${scene.id}`}
                >
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground line-clamp-3 cursor-pointer hover:text-foreground transition-colors" onClick={() => (onPromptEdit || (currentShot && onShotPromptEdit)) && setIsEditingPrompt(true)}>
                {currentSlidePrompt}
              </p>
              {hasApiKey && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    if (currentShot && onGenerateShotImage) {
                      onGenerateShotImage(currentShot);
                    } else {
                      onGenerateImage();
                    }
                  }}
                  disabled={isCurrentShotGenerating}
                  data-testid={`button-regenerate-from-prompt-${scene.id}`}
                >
                  {isCurrentShotGenerating ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-3 w-3 mr-2" />
                      {currentShot ? `Generate Shot ${currentShot.shotNumber}` : 'Generate Image from Prompt'}
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Scene / Shot Details */}
        <div className="space-y-3 text-sm">
          {/* Shot Type & Camera */}
          <div className="flex items-start gap-2">
            <Camera className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <span className="font-medium">{currentShot ? currentShot.shotType : scene.shotType}</span>
              <span className="text-muted-foreground"> - {currentShot ? currentShot.cameraMovement : scene.cameraMovement}</span>
            </div>
          </div>

          {/* Visual Description */}
          <div className="flex items-start gap-2">
            <Video className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-muted-foreground leading-relaxed">
              {currentShot ? currentShot.visualDescription : scene.visualDescription}
            </p>
          </div>

          {/* Dialog (only on hero/scene level) */}
          {scene.dialog && currentShotIndex === -1 && (
            <div className="flex items-start gap-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <p className="text-muted-foreground italic leading-relaxed">
                "{scene.dialog}"
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
