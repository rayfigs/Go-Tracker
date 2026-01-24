import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Type, Download, FileText, Edit2, Check, X } from "lucide-react";
import type { StoryboardSection, TextOverlay, Scene } from "@shared/schema";

interface TextLayerEditorProps {
  storyboard: StoryboardSection[] | null;
  onUpdateScene: (sceneId: string, textOverlays: TextOverlay[]) => void;
}

const positionOptions = [
  { value: "top", label: "Top" },
  { value: "center", label: "Center" },
  { value: "bottom", label: "Bottom" },
  { value: "lower-third", label: "Lower Third" },
];

const styleOptions = [
  { value: "subtitle", label: "Subtitle" },
  { value: "title", label: "Title" },
  { value: "caption", label: "Caption" },
  { value: "headline", label: "Headline" },
];

export function TextLayerEditor({ storyboard, onUpdateScene }: TextLayerEditorProps) {
  const [selectedScene, setSelectedScene] = useState<Scene | null>(null);
  const [editingOverlay, setEditingOverlay] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");

  if (!storyboard || storyboard.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Type className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Storyboard Yet</h3>
          <p className="text-muted-foreground">
            Generate a storyboard first to manage text overlays.
          </p>
        </CardContent>
      </Card>
    );
  }

  const allScenes = storyboard.flatMap((section) => section.scenes);

  const handleAddOverlay = (scene: Scene) => {
    const newOverlay: TextOverlay = {
      id: `overlay-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      text: "",
      position: "lower-third",
      style: "subtitle",
    };
    const updatedOverlays = [...(scene.textOverlays || []), newOverlay];
    onUpdateScene(scene.id, updatedOverlays);
    setEditingOverlay(newOverlay.id);
    setEditedText("");
  };

  const handleUpdateOverlay = (scene: Scene, overlayId: string, updates: Partial<TextOverlay>) => {
    const overlays = scene.textOverlays || [];
    const updatedOverlays = overlays.map((o) =>
      o.id === overlayId ? { ...o, ...updates } : o
    );
    onUpdateScene(scene.id, updatedOverlays);
  };

  const handleDeleteOverlay = (scene: Scene, overlayId: string) => {
    const overlays = scene.textOverlays || [];
    const updatedOverlays = overlays.filter((o) => o.id !== overlayId);
    onUpdateScene(scene.id, updatedOverlays);
  };

  const handleSaveEdit = (scene: Scene, overlayId: string) => {
    handleUpdateOverlay(scene, overlayId, { text: editedText });
    setEditingOverlay(null);
    setEditedText("");
  };

  const handleCancelEdit = () => {
    setEditingOverlay(null);
    setEditedText("");
  };

  const exportTextLayer = () => {
    const textData = allScenes.map((scene) => ({
      sceneId: scene.id,
      sectionName: scene.sectionName,
      sceneNumber: scene.sceneNumber,
      dialog: scene.dialog,
      duration: scene.duration,
      textOverlays: scene.textOverlays || [],
    }));

    const blob = new Blob([JSON.stringify(textData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "text-layer-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportVoiceScript = () => {
    let script = "";
    let currentTime = 0;

    allScenes.forEach((scene) => {
      const startTime = formatTime(currentTime);
      const endTime = formatTime(currentTime + scene.duration);
      
      script += `[${startTime} - ${endTime}] Scene ${scene.sceneNumber}\n`;
      if (scene.dialog) {
        script += `DIALOG: ${scene.dialog}\n`;
      }
      if (scene.textOverlays && scene.textOverlays.length > 0) {
        scene.textOverlays.forEach((overlay) => {
          script += `TEXT (${overlay.position}, ${overlay.style}): ${overlay.text}\n`;
        });
      }
      script += "\n";
      currentTime += scene.duration;
    });

    const blob = new Blob([script], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "voice-script-with-text.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const totalOverlays = allScenes.reduce(
    (count, scene) => count + (scene.textOverlays?.length || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Type className="h-6 w-6 text-primary" />
            Post-Production Text
          </h2>
          <p className="text-muted-foreground">
            Manage all on-screen text separately from generated imagery
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant="secondary">
            {totalOverlays} text overlays
          </Badge>
          <Button variant="outline" size="sm" onClick={exportTextLayer} data-testid="button-export-text-json">
            <Download className="mr-2 h-4 w-4" />
            Export JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportVoiceScript} data-testid="button-export-voice-script">
            <FileText className="mr-2 h-4 w-4" />
            Export Script
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Scene Text Overlays</CardTitle>
          <CardDescription>
            Add text that will appear on screen. This text is managed separately from AI-generated images to ensure accuracy.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            <div className="space-y-4">
              {allScenes.map((scene) => (
                <Card key={scene.id} className="p-4">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <h4 className="font-medium text-sm">
                        {scene.sectionName} - Scene {scene.sceneNumber}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Duration: {scene.duration}s
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddOverlay(scene)}
                      data-testid={`button-add-text-${scene.id}`}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Add Text
                    </Button>
                  </div>

                  {scene.dialog && (
                    <div className="mb-3 p-2 bg-muted rounded text-xs">
                      <span className="font-medium">Dialog: </span>
                      <span className="italic">{scene.dialog}</span>
                    </div>
                  )}

                  {scene.textOverlays && scene.textOverlays.length > 0 && (
                    <div className="space-y-2">
                      {scene.textOverlays.map((overlay) => (
                        <div
                          key={overlay.id}
                          className="flex items-start gap-2 p-2 border rounded bg-background"
                        >
                          {editingOverlay === overlay.id ? (
                            <div className="flex-1 space-y-2">
                              <Textarea
                                value={editedText}
                                onChange={(e) => setEditedText(e.target.value)}
                                placeholder="Enter text to display on screen..."
                                className="text-sm min-h-[60px]"
                                data-testid={`textarea-overlay-${overlay.id}`}
                              />
                              <div className="flex gap-2">
                                <Select
                                  value={overlay.position}
                                  onValueChange={(value) =>
                                    handleUpdateOverlay(scene, overlay.id, {
                                      position: value as TextOverlay["position"],
                                    })
                                  }
                                >
                                  <SelectTrigger className="w-32 h-8">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {positionOptions.map((opt) => (
                                      <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Select
                                  value={overlay.style}
                                  onValueChange={(value) =>
                                    handleUpdateOverlay(scene, overlay.id, {
                                      style: value as TextOverlay["style"],
                                    })
                                  }
                                >
                                  <SelectTrigger className="w-28 h-8">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {styleOptions.map((opt) => (
                                      <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <div className="flex-1" />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8"
                                  onClick={handleCancelEdit}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-8"
                                  onClick={() => handleSaveEdit(scene, overlay.id)}
                                  data-testid={`button-save-overlay-${overlay.id}`}
                                >
                                  <Check className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex-1">
                                <p className="text-sm">
                                  {overlay.text || (
                                    <span className="text-muted-foreground italic">
                                      (empty - click edit to add text)
                                    </span>
                                  )}
                                </p>
                                <div className="flex gap-1 mt-1">
                                  <Badge variant="outline" className="text-xs">
                                    {overlay.position}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs">
                                    {overlay.style}
                                  </Badge>
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => {
                                  setEditingOverlay(overlay.id);
                                  setEditedText(overlay.text);
                                }}
                                data-testid={`button-edit-overlay-${overlay.id}`}
                              >
                                <Edit2 className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-destructive"
                                onClick={() => handleDeleteOverlay(scene, overlay.id)}
                                data-testid={`button-delete-overlay-${overlay.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
