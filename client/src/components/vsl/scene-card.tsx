import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ImageIcon, Camera, Clock, Video, MessageSquare } from "lucide-react";
import type { Scene } from "@shared/schema";

interface SceneCardProps {
  scene: Scene;
  imageUrl?: string;
  isGeneratingImage: boolean;
  onGenerateImage: () => void;
  hasApiKey: boolean;
}

export function SceneCard({
  scene,
  imageUrl,
  isGeneratingImage,
  onGenerateImage,
  hasApiKey,
}: SceneCardProps) {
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
        <div className="aspect-video bg-muted rounded-lg flex items-center justify-center relative overflow-hidden">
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
