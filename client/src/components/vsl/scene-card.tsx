import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Loader2, ImageIcon, Camera, Clock, Video, MessageSquare, Pencil, Check, X, Wand2, Sparkles } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Scene, CharacterProfile, AspectRatio } from "@shared/schema";

interface SceneCardProps {
  scene: Scene;
  imageUrl?: string;
  isGeneratingImage: boolean;
  onGenerateImage: () => void;
  hasApiKey: boolean;
  onPromptEdit?: (newPrompt: string) => void;
  characterProfiles?: CharacterProfile[];
  aspectRatio?: AspectRatio;
}

export function SceneCard({
  scene,
  imageUrl,
  isGeneratingImage,
  onGenerateImage,
  hasApiKey,
  onPromptEdit,
  characterProfiles,
  aspectRatio = "landscape",
}: SceneCardProps) {
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState(scene.imagePrompt);
  const [aiFeedback, setAiFeedback] = useState("");
  const [isRefiningPrompt, setIsRefiningPrompt] = useState(false);
  const [showAiFeedback, setShowAiFeedback] = useState(false);

  const handleSavePrompt = () => {
    if (onPromptEdit && editedPrompt !== scene.imagePrompt) {
      onPromptEdit(editedPrompt);
    }
    setIsEditingPrompt(false);
  };

  const handleCancelEdit = () => {
    setEditedPrompt(scene.imagePrompt);
    setIsEditingPrompt(false);
  };

  const handleAiRefine = async () => {
    if (!aiFeedback.trim() || !onPromptEdit) return;
    
    setIsRefiningPrompt(true);
    try {
      const response = await apiRequest("POST", "/api/vsl/refine-prompt", {
        currentPrompt: scene.imagePrompt,
        feedback: aiFeedback,
        characterProfiles: characterProfiles || [],
        imageUrl: imageUrl,
      });
      const data = await response.json();
      if (data.refinedPrompt) {
        onPromptEdit(data.refinedPrompt);
        setAiFeedback("");
        setShowAiFeedback(false);
      }
    } catch (error) {
      console.error("Failed to refine prompt:", error);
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
          <Badge variant="secondary" className="text-xs">
            <Clock className="mr-1 h-3 w-3" />
            {scene.duration}s
          </Badge>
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
            <img
              src={imageUrl}
              alt={`Scene ${scene.sceneNumber}`}
              className="w-full h-full object-cover"
            />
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

        {/* Image Prompt Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Wand2 className="h-3 w-3" />
              Image Prompt
            </span>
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
            <p className="text-xs text-muted-foreground line-clamp-2 cursor-pointer hover:text-foreground transition-colors" onClick={() => onPromptEdit && setIsEditingPrompt(true)}>
              {scene.imagePrompt}
            </p>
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
