import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, ImageIcon, Camera, Clock, Video, MessageSquare, Pencil, Check, X, Wand2, Sparkles, Link2, Link2Off, Move, ZoomIn, Layers } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Scene, CharacterProfile, AspectRatio, ReferenceImage, ImageFraming, ImagePromptOverrides } from "@shared/schema";

interface SceneCardProps {
  scene: Scene;
  imageUrl?: string;
  isGeneratingImage: boolean;
  onGenerateImage: () => void;
  hasApiKey: boolean;
  onPromptEdit?: (newPrompt: string, isOverride?: boolean) => void;
  onFramingChange?: (framing: ImageFraming) => void;
  characterProfiles?: CharacterProfile[];
  aspectRatio?: AspectRatio;
  referenceImages?: ReferenceImage[];
  projectId?: string;
}

export function SceneCard({
  scene,
  imageUrl,
  isGeneratingImage,
  onGenerateImage,
  hasApiKey,
  onPromptEdit,
  onFramingChange,
  characterProfiles,
  aspectRatio = "landscape",
  referenceImages = [],
  projectId,
}: SceneCardProps) {
  const { toast } = useToast();
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const [aiFeedback, setAiFeedback] = useState("");
  const [isRefiningPrompt, setIsRefiningPrompt] = useState(false);
  const [showAiFeedback, setShowAiFeedback] = useState(false);
  const [isLinkingRef, setIsLinkingRef] = useState(false);
  const [showFramingControls, setShowFramingControls] = useState(false);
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

  const [editedPrompt, setEditedPrompt] = useState(effectivePrompt);

  useEffect(() => {
    setEditedPrompt(effectivePrompt);
  }, [effectivePrompt]);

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
    if (onPromptEdit && editedPrompt !== effectivePrompt) {
      onPromptEdit(editedPrompt, isEditingOverride);
    }
    setIsEditingPrompt(false);
  };

  const handleCancelEdit = () => {
    setEditedPrompt(effectivePrompt);
    setIsEditingPrompt(false);
  };

  const handleAiRefine = async () => {
    if (!aiFeedback.trim() || !onPromptEdit) return;
    
    setIsRefiningPrompt(true);
    try {
      const response = await apiRequest("POST", "/api/vsl/refine-prompt", {
        currentPrompt: effectivePrompt,
        feedback: aiFeedback,
        characterProfiles: characterProfiles || [],
        imageUrl: imageUrl,
        aspectRatio: aspectRatio,
      });
      const data = await response.json();
      if (data.refinedPrompt) {
        onPromptEdit(data.refinedPrompt, isEditingOverride);
        setEditedPrompt(data.refinedPrompt);
        setAiFeedback("");
        setShowAiFeedback(false);
        toast({
          title: isEditingOverride ? `${aspectRatio.charAt(0).toUpperCase() + aspectRatio.slice(1)} Override Saved` : "Prompt Updated",
          description: isEditingOverride 
            ? `The ${aspectRatio} prompt has been saved as an override.`
            : "The image prompt has been refined based on your feedback.",
        });
      }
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
            <Badge variant="secondary" className="text-xs">
              <Clock className="mr-1 h-3 w-3" />
              {scene.duration}s
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Image Area */}
        <div className={`bg-muted rounded-lg flex items-center justify-center relative overflow-hidden ${
          aspectRatio === "portrait" ? "aspect-[9/16]" : 
          aspectRatio === "square" ? "aspect-square" : 
          "aspect-video"
        }`}>
          {imageUrl ? (
            <>
              <img
                src={imageUrl}
                alt={`Scene ${scene.sceneNumber}`}
                className="absolute inset-0 w-full h-full"
                style={{
                  objectFit: localFraming.zoom < 100 ? 'contain' : 'cover',
                  transform: localFraming.zoom >= 100 ? `scale(${localFraming.zoom / 100})` : 'none',
                  transformOrigin: `${localFraming.focalPointX}% ${localFraming.focalPointY}%`,
                  objectPosition: `${localFraming.focalPointX}% ${localFraming.focalPointY}%`,
                  backgroundColor: 'black',
                }}
              />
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
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground p-4">
              <ImageIcon className="h-8 w-8" />
              {hasApiKey ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onGenerateImage}
                  disabled={isGeneratingImage}
                  data-testid={`button-generate-image-${scene.id}`}
                >
                  {isGeneratingImage ? (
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
            {onPromptEdit && !isEditingPrompt && (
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
                      Apply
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
              <p className="text-xs text-muted-foreground line-clamp-3 cursor-pointer hover:text-foreground transition-colors" onClick={() => onPromptEdit && setIsEditingPrompt(true)}>
                {effectivePrompt}
              </p>
              {onPromptEdit && hasApiKey && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={onGenerateImage}
                  disabled={isGeneratingImage}
                  data-testid={`button-regenerate-from-prompt-${scene.id}`}
                >
                  {isGeneratingImage ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-3 w-3 mr-2" />
                      Generate Image from Prompt
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Scene Details */}
        <div className="space-y-3 text-sm">
          {/* Shot Type & Camera */}
          <div className="flex items-start gap-2">
            <Camera className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <span className="font-medium">{scene.shotType}</span>
              <span className="text-muted-foreground"> - {scene.cameraMovement}</span>
            </div>
          </div>

          {/* Visual Description */}
          <div className="flex items-start gap-2">
            <Video className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-muted-foreground leading-relaxed">
              {scene.visualDescription}
            </p>
          </div>

          {/* Dialog */}
          {scene.dialog && (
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
