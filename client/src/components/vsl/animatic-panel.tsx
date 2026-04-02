import { useState, useCallback, useMemo } from "react";
import { API_BASE, buildHeaders } from "@/lib/queryClient";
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
import type { StoryboardSection, Scene, Shot, Settings, AspectRatio } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

// Helper function to preview cleaned dialog text (mirrors backend logic)
function cleanDialogPreview(text: string): string {
  let cleaned = text;
  // Remove content in square brackets [Text overlay appears: ...]
  cleaned = cleaned.replace(/\[[^\]]*\]/g, '');
  // Remove content in parentheses (whispered, desperate)
  cleaned = cleaned.replace(/\([^)]*\)/g, '');
  // Remove VOICEOVER: or VO: prefixes
  cleaned = cleaned.replace(/^(VOICEOVER|VO)\s*:\s*/gi, '');
  cleaned = cleaned.replace(/\b(VOICEOVER|VO)\s*:\s*/gi, '');
  // Remove AUDIO: descriptions
  cleaned = cleaned.replace(/AUDIO\s*:\s*[^.]*\.?/gi, '');
  // Remove SFX: or SOUND: descriptions
  cleaned = cleaned.replace(/(SFX|SOUND)\s*:\s*[^.]*\.?/gi, '');
  // Remove MUSIC: descriptions
  cleaned = cleaned.replace(/MUSIC\s*:\s*[^.]*\.?/gi, '');
  // Clean up extra whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return cleaned;
}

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
  const [videoProgress, setVideoProgress] = useState({ step: "", current: 0, total: 0, detail: "" });
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allScenes = storyboard?.flatMap(section => section.scenes) || [];
  const scenesWithVoice = allScenes.filter(scene => scene.voiceUrl);
  const scenesWithSpeakableText = allScenes.filter(scene => cleanDialogPreview(scene.dialog).length > 0);

  const hasElevenLabsKey = !!settings.elevenLabsApiKey && settings.elevenLabsApiKey.length > 10;

  const getEffectiveImageUrl = useCallback((scene: Scene): string | undefined => {
    if (aspectRatio === "landscape") {
      return scene.imageUrl;
    }
    return scene.imageUrlOverrides?.[aspectRatio];
  }, [aspectRatio]);

  const getEffectiveShotImageUrl = useCallback((shot: Shot): string | undefined => {
    if (aspectRatio === "landscape") {
      return shot.imageUrl;
    }
    return shot.imageUrlOverrides?.[aspectRatio];
  }, [aspectRatio]);

  // Build the full list of animatic frames: if a scene has shots with images, use those;
  // otherwise fall back to the scene's hero image. This ensures shots are included
  // as individual frames with their own durations in the animatic.
  interface AnimaticFrame {
    imageUrl: string;
    voiceUrl?: string;
    duration: number;
    label: string; // for display (e.g. "Scene 1" or "Scene 1 - Shot 2")
  }

  const animaticFrames: AnimaticFrame[] = useMemo(() => {
    const frames: AnimaticFrame[] = [];
    for (const scene of allScenes) {
      if (scene.shots && scene.shots.length > 0) {
        // Check if any shots have images
        const shotsWithImages = scene.shots.filter(shot => getEffectiveShotImageUrl(shot));
        if (shotsWithImages.length > 0) {
          // Use individual shots as frames
          let voiceAssigned = false;
          for (const shot of scene.shots) {
            const shotImageUrl = getEffectiveShotImageUrl(shot);
            if (shotImageUrl) {
              frames.push({
                imageUrl: shotImageUrl,
                // Voice goes on the first shot that has an image
                voiceUrl: !voiceAssigned ? scene.voiceUrl : undefined,
                duration: shot.duration || scene.duration / scene.shots.length,
                label: `Scene ${scene.sceneNumber} - Shot ${shot.shotNumber}`,
              });
              if (scene.voiceUrl) voiceAssigned = true;
            }
          }
        } else {
          // Shots exist but none have images — fall back to scene hero
          const heroUrl = getEffectiveImageUrl(scene);
          if (heroUrl) {
            frames.push({
              imageUrl: heroUrl,
              voiceUrl: scene.voiceUrl,
              duration: scene.duration,
              label: `Scene ${scene.sceneNumber}`,
            });
          }
        }
      } else {
        // No shots — use scene hero image
        const heroUrl = getEffectiveImageUrl(scene);
        if (heroUrl) {
          frames.push({
            imageUrl: heroUrl,
            voiceUrl: scene.voiceUrl,
            duration: scene.duration,
            label: `Scene ${scene.sceneNumber}`,
          });
        }
      }
    }
    return frames;
  }, [allScenes, getEffectiveImageUrl, getEffectiveShotImageUrl]);

  const scenesWithImages = allScenes.filter(scene => {
    // A scene "has images" if it has a hero image OR any shots with images
    if (scene.shots && scene.shots.length > 0) {
      if (scene.shots.some(shot => getEffectiveShotImageUrl(shot))) return true;
    }
    return !!getEffectiveImageUrl(scene);
  });

  const generateVoiceForScene = async (scene: Scene): Promise<string | null> => {
    const cleanedDialog = cleanDialogPreview(scene.dialog);
    if (!hasElevenLabsKey || !cleanedDialog) return null;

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
      
      if (data.skipped) {
        // No speakable text after cleaning - not an error
        return null;
      }
      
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
    
    // Only try to generate for scenes with speakable text after cleaning
    const scenesNeedingVoice = allScenes.filter(s => !s.voiceUrl && cleanDialogPreview(s.dialog).length > 0);
    setVoiceProgress({ current: 0, total: scenesNeedingVoice.length });

    for (let i = 0; i < scenesNeedingVoice.length; i++) {
      await generateVoiceForScene(scenesNeedingVoice[i]);
      setVoiceProgress({ current: i + 1, total: scenesNeedingVoice.length });
    }

    setIsGeneratingAllVoices(false);
    setVoiceProgress({ current: 0, total: 0 });
  };

  const generateAnimatic = async () => {
    if (animaticFrames.length === 0) {
      setError("No scenes or shots with images found. Generate images first.");
      return;
    }

    setIsGeneratingVideo(true);
    setError(null);
    setVideoUrl(null);
    setVideoProgress({ step: "Starting...", current: 0, total: 0, detail: "Initializing video generation" });

    try {
      // Use animaticFrames which includes both scene hero images and individual shots
      const scenesData = animaticFrames.map(frame => ({
        imageUrl: frame.imageUrl,
        voiceUrl: frame.voiceUrl,
        duration: frame.duration,
      }));

      // Use fetch with streaming for SSE
      const response = await fetch(`${API_BASE}/api/vsl/generate-animatic`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          scenes: scenesData,
          aspectRatio,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.error || "Failed to generate animatic video");
        setIsGeneratingVideo(false);
        return;
      }

      // Read SSE stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      if (reader) {
        let receivedComplete = false;
        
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
                  setVideoProgress({
                    step: data.step,
                    current: data.current,
                    total: data.total,
                    detail: data.detail || "",
                  });
                } else if (data.type === "complete") {
                  receivedComplete = true;
                  setVideoUrl(data.videoUrl);
                  setIsGeneratingVideo(false);
                  setVideoProgress({ step: "", current: 0, total: 0, detail: "" });
                } else if (data.type === "error") {
                  receivedComplete = true;
                  setError(data.error);
                  setIsGeneratingVideo(false);
                  setVideoProgress({ step: "", current: 0, total: 0, detail: "" });
                }
              } catch (parseError) {
                console.error("Failed to parse SSE data:", parseError);
              }
            }
          }
        }
        
        // Handle case where stream ended without complete/error event
        if (!receivedComplete) {
          setError("Video generation connection was interrupted. Please try again.");
          setIsGeneratingVideo(false);
          setVideoProgress({ step: "", current: 0, total: 0, detail: "" });
        }
      }
    } catch (err) {
      console.error("Animatic generation error:", err);
      setError("Failed to generate animatic video");
      setIsGeneratingVideo(false);
      setVideoProgress({ step: "", current: 0, total: 0, detail: "" });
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
                  disabled={isGeneratingAllVoices || scenesWithSpeakableText.length === 0 || scenesWithSpeakableText.every(s => s.voiceUrl)}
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
              <span className="text-muted-foreground">Frames with images:</span>
              <Badge variant="secondary">
                {animaticFrames.length} frames ({scenesWithImages.length} scenes)
              </Badge>
            </div>

            <Button
              className="w-full"
              onClick={generateAnimatic}
              disabled={isGeneratingVideo || animaticFrames.length === 0}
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

            {isGeneratingVideo && videoProgress.step && (
              <div 
                className="space-y-2 p-3 rounded-md bg-muted/50"
                data-testid="video-progress-container"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium" data-testid="video-progress-step">{videoProgress.step}</span>
                  {videoProgress.total > 0 && (
                    <span className="text-muted-foreground" data-testid="video-progress-count">
                      {videoProgress.current} / {videoProgress.total}
                    </span>
                  )}
                </div>
                {videoProgress.detail && (
                  <p className="text-xs text-muted-foreground" data-testid="video-progress-detail">{videoProgress.detail}</p>
                )}
                {videoProgress.total > 0 && (
                  <Progress 
                    value={(videoProgress.current / videoProgress.total) * 100} 
                    className="h-2"
                    data-testid="video-progress-bar"
                  />
                )}
              </div>
            )}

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
              {allScenes.map((scene) => {
                const cleanedText = cleanDialogPreview(scene.dialog);
                const hasSpeakableText = cleanedText.length > 0;
                
                return (
                <div
                  key={scene.id}
                  className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                  data-testid={`voice-status-${scene.id}`}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Badge variant="outline" className="font-mono text-xs shrink-0">
                      {scene.sceneNumber}
                    </Badge>
                    <span className={`text-sm truncate ${!hasSpeakableText ? 'text-muted-foreground italic' : ''}`}>
                      {hasSpeakableText 
                        ? (cleanedText.slice(0, 50) + (cleanedText.length > 50 ? "..." : ""))
                        : "(No speakable text)"
                      }
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
                    ) : hasSpeakableText ? (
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
              );
              })}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
