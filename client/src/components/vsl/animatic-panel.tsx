import { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Mic, 
  Video, 
  Play, 
  Pause, 
  Download, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  Volume2,
  VolumeX,
  RefreshCw,
} from "lucide-react";
import type { StoryboardSection, Scene, Settings, AspectRatio } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

interface AnimaticPanelProps {
  storyboard: StoryboardSection[] | null;
  settings: Settings;
  aspectRatio: AspectRatio;
  onSceneVoiceGenerated?: (sceneId: string, voiceUrl: string) => void;
}

interface SceneWithVoice extends Scene {
  voiceUrl?: string;
}

export function AnimaticPanel({
  storyboard,
  settings,
  aspectRatio,
  onSceneVoiceGenerated,
}: AnimaticPanelProps) {
  const [generatingVoices, setGeneratingVoices] = useState<Set<string>>(new Set());
  const [isGeneratingAllVoices, setIsGeneratingAllVoices] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState({ current: 0, total: 0 });
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allScenes = storyboard?.flatMap(section => section.scenes) || [];
  const scenesWithVoice = allScenes.filter(scene => scene.voiceUrl);
  const scenesWithImages = allScenes.filter(scene => {
    if (aspectRatio === "landscape") return !!scene.imageUrl;
    return !!scene.imageUrlOverrides?.[aspectRatio];
  });

  const hasElevenLabsKey = !!settings.elevenLabsApiKey && settings.elevenLabsApiKey.length > 10;

  const getEffectiveImageUrl = useCallback((scene: Scene): string | undefined => {
    if (aspectRatio === "landscape") {
      return scene.imageUrl;
    }
    return scene.imageUrlOverrides?.[aspectRatio];
  }, [aspectRatio]);

  const generateVoiceForScene = async (scene: Scene): Promise<string | null> => {
    if (!hasElevenLabsKey || !scene.dialog.trim()) return null;

    setGeneratingVoices(prev => new Set(prev).add(scene.id));
    setError(null);

    try {
      const response = await apiRequest("POST", "/api/vsl/generate-voice", {
        text: scene.dialog,
        apiKey: settings.elevenLabsApiKey,
        voiceId: settings.elevenLabsVoiceId,
        modelId: settings.elevenLabsModelId,
      });

      const data = await response.json();
      
      if (data.audioUrl) {
        onSceneVoiceGenerated?.(scene.id, data.audioUrl);
        return data.audioUrl;
      }
      return null;
    } catch (err) {
      console.error("Voice generation error:", err);
      setError(`Failed to generate voice for scene ${scene.sceneNumber}`);
      return null;
    } finally {
      setGeneratingVoices(prev => {
        const next = new Set(prev);
        next.delete(scene.id);
        return next;
      });
    }
  };

  const generateAllVoices = async () => {
    if (!hasElevenLabsKey) return;

    setIsGeneratingAllVoices(true);
    setError(null);
    
    const scenesNeedingVoice = allScenes.filter(s => !s.voiceUrl && s.dialog.trim());
    setVoiceProgress({ current: 0, total: scenesNeedingVoice.length });

    for (let i = 0; i < scenesNeedingVoice.length; i++) {
      await generateVoiceForScene(scenesNeedingVoice[i]);
      setVoiceProgress({ current: i + 1, total: scenesNeedingVoice.length });
    }

    setIsGeneratingAllVoices(false);
    setVoiceProgress({ current: 0, total: 0 });
  };

  const generateAnimatic = async () => {
    if (scenesWithImages.length === 0) {
      setError("No scenes with images found. Generate images first.");
      return;
    }

    setIsGeneratingVideo(true);
    setError(null);
    setVideoUrl(null);

    try {
      const scenesData = scenesWithImages.map(scene => ({
        imageUrl: getEffectiveImageUrl(scene),
        voiceUrl: scene.voiceUrl,
        duration: scene.duration,
      }));

      const response = await apiRequest("POST", "/api/vsl/generate-animatic", {
        scenes: scenesData,
        aspectRatio,
      });

      const data = await response.json();
      
      if (data.videoUrl) {
        setVideoUrl(data.videoUrl);
      } else if (data.error) {
        setError(data.error);
      }
    } catch (err) {
      console.error("Animatic generation error:", err);
      setError("Failed to generate animatic video");
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const playAudio = (sceneId: string, audioUrl: string) => {
    if (audioElement) {
      audioElement.pause();
    }

    if (playingAudio === sceneId) {
      setPlayingAudio(null);
      setAudioElement(null);
      return;
    }

    const audio = new Audio(audioUrl);
    audio.onended = () => {
      setPlayingAudio(null);
      setAudioElement(null);
    };
    audio.play();
    setAudioElement(audio);
    setPlayingAudio(sceneId);
  };

  const downloadVideo = () => {
    if (!videoUrl) return;
    
    const link = document.createElement("a");
    link.href = videoUrl;
    link.download = `animatic-${Date.now()}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!storyboard || storyboard.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-muted-foreground">
          Generate a storyboard first to create an animatic video.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Card className="border-destructive bg-destructive/10">
          <CardContent className="py-3 flex items-center gap-2 text-destructive">
            <AlertCircle className="h-4 w-4" />
            <span className="text-sm">{error}</span>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Mic className="h-4 w-4" />
              Voice Generation
            </CardTitle>
            <CardDescription>
              Generate AI voiceovers from scene dialog using ElevenLabs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!hasElevenLabsKey ? (
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-yellow-500" />
                Configure ElevenLabs API key in Settings to enable voice generation
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Scenes with voice:</span>
                  <Badge variant="secondary">
                    {scenesWithVoice.length} / {allScenes.length}
                  </Badge>
                </div>

                {isGeneratingAllVoices && voiceProgress.total > 0 && (
                  <div className="space-y-2">
                    <Progress 
                      value={(voiceProgress.current / voiceProgress.total) * 100} 
                    />
                    <p className="text-xs text-muted-foreground text-center">
                      Generating voice {voiceProgress.current} of {voiceProgress.total}
                    </p>
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={generateAllVoices}
                  disabled={isGeneratingAllVoices || allScenes.every(s => s.voiceUrl)}
                  data-testid="button-generate-all-voices"
                >
                  {isGeneratingAllVoices ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Voices...
                    </>
                  ) : (
                    <>
                      <Mic className="mr-2 h-4 w-4" />
                      Generate All Voices
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Video className="h-4 w-4" />
              Video Export
            </CardTitle>
            <CardDescription>
              Combine images and audio into an animatic video
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Scenes with images:</span>
              <Badge variant="secondary">
                {scenesWithImages.length} / {allScenes.length}
              </Badge>
            </div>

            <Button
              className="w-full"
              onClick={generateAnimatic}
              disabled={isGeneratingVideo || scenesWithImages.length === 0}
              data-testid="button-generate-animatic"
            >
              {isGeneratingVideo ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating Video...
                </>
              ) : (
                <>
                  <Video className="mr-2 h-4 w-4" />
                  Generate Animatic
                </>
              )}
            </Button>

            {videoUrl && (
              <Button
                variant="outline"
                className="w-full"
                onClick={downloadVideo}
                data-testid="button-download-animatic"
              >
                <Download className="mr-2 h-4 w-4" />
                Download Video
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {videoUrl && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Animatic Preview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <video
              src={videoUrl}
              controls
              className="w-full rounded-md"
              data-testid="video-animatic-preview"
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Scene Voice Status</CardTitle>
          <CardDescription>
            Preview and manage voiceovers for each scene
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-64">
            <div className="space-y-2">
              {allScenes.map((scene) => (
                <div
                  key={scene.id}
                  className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                  data-testid={`voice-status-${scene.id}`}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">
                      {scene.sceneNumber}
                    </Badge>
                    <span className="text-sm truncate max-w-[200px]">
                      {scene.dialog.slice(0, 50)}
                      {scene.dialog.length > 50 ? "..." : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {scene.voiceUrl ? (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => playAudio(scene.id, scene.voiceUrl!)}
                          data-testid={`button-play-voice-${scene.id}`}
                        >
                          {playingAudio === scene.id ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </Button>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      </>
                    ) : generatingVoices.has(scene.id) ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : scene.dialog.trim() ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => generateVoiceForScene(scene)}
                        disabled={!hasElevenLabsKey}
                        data-testid={`button-generate-voice-${scene.id}`}
                      >
                        <Mic className="h-4 w-4" />
                      </Button>
                    ) : (
                      <VolumeX className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
