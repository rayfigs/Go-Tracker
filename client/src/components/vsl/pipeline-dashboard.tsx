import { useState, useCallback, useRef } from "react";
import { API_BASE, buildHeaders } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Volume2,
  RefreshCw,
  Image,
  Film,
  Mic,
  Type,
  Music,
  Scissors,
  Clock,
  BarChart3,
} from "lucide-react";
import type { StoryboardSection, Scene, Settings, AspectRatio, PipelineState } from "@shared/schema";
import { pipelineSteps } from "@shared/schema";

function getImageApiKey(settings: Settings): string {
  switch (settings.imageProvider) {
    case "fal": return settings.falApiKey || "";
    case "openai": return settings.openaiApiKey || "";
    case "stability": return settings.stabilityApiKey || "";
    case "replicate": return settings.replicateApiKey || "";
    case "ideogram": return settings.ideogramApiKey || "";
    case "gemini": return "";
    default: return "";
  }
}

function getVideoApiKey(settings: Settings): string {
  switch (settings.videoProvider) {
    case "runway": return settings.runwayApiKey || "";
    case "kling": return settings.klingApiKey || "";
    case "luma": return settings.lumaApiKey || "";
    case "veo": return "";
    default: return "";
  }
}

interface PipelineDashboardProps {
  storyboard: StoryboardSection[] | null;
  settings: Settings;
  aspectRatio: AspectRatio;
  visualStyle?: string;
  onStoryboardUpdate?: (storyboard: StoryboardSection[]) => void;
}

interface PipelineEvent {
  type: string;
  step?: string;
  detail?: string;
  current?: number;
  total?: number;
  sceneId?: string;
  field?: string;
  value?: any;
  passed?: boolean;
  wps?: number;
  similarity?: number;
  transcription?: string;
  reason?: string;
  retrying?: boolean;
  attempt?: number;
  message?: string;
  timestamp?: string;
  finalVideoUrl?: string;
  averageWps?: number;
  targetWps?: number;
  scenes?: any[];
  storyboard?: StoryboardSection[];
}

const STEP_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  planning_broll: { label: "Planning B-roll", icon: <Scissors className="h-4 w-4" /> },
  generating_aroll_images: { label: "A-roll Images", icon: <Image className="h-4 w-4" /> },
  generating_broll_images: { label: "B-roll Images", icon: <Image className="h-4 w-4" /> },
  generating_aroll_video: { label: "A-roll Video", icon: <Film className="h-4 w-4" /> },
  generating_broll_video: { label: "B-roll Video", icon: <Film className="h-4 w-4" /> },
  generating_voice: { label: "Voice", icon: <Mic className="h-4 w-4" /> },
  transcribing: { label: "QA", icon: <BarChart3 className="h-4 w-4" /> },
  normalizing_pacing: { label: "Pacing", icon: <Clock className="h-4 w-4" /> },
  generating_captions: { label: "Captions", icon: <Type className="h-4 w-4" /> },
  generating_music: { label: "Music", icon: <Music className="h-4 w-4" /> },
  assembling: { label: "Assembly", icon: <Scissors className="h-4 w-4" /> },
};

export function PipelineDashboard({
  storyboard,
  settings,
  aspectRatio,
  visualStyle = "cinematic",
  onStoryboardUpdate,
}: PipelineDashboardProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<string>("idle");
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [stepProgress, setStepProgress] = useState<{ current: number; total: number } | null>(null);
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [sceneQA, setSceneQA] = useState<Map<string, PipelineEvent>>(new Map());
  const [finalVideoUrl, setFinalVideoUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<PipelineEvent[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const allScenes = storyboard?.flatMap(section => section.scenes) || [];

  // Provider display names
  const IMAGE_PROVIDER_NAMES: Record<string, string> = {
    fal: "fal.ai", openai: "OpenAI DALL-E", stability: "Stability AI",
    replicate: "Replicate", ideogram: "Ideogram V3", gemini: "Google Gemini",
  };
  const VIDEO_PROVIDER_NAMES: Record<string, string> = {
    runway: "Runway ML", kling: "Kling AI", luma: "Luma Dream Machine", veo: "Google Veo",
  };

  // Provider status checks
  const imageKey = getImageApiKey(settings);
  const videoKey = getVideoApiKey(settings);
  const hasServerManagedVideoProvider = (settings.videoProvider || "runway") === "veo";
  const hasElevenLabs = !!settings.elevenLabsApiKey;
  const hasWhisper = !!settings.openaiWhisperApiKey;

  const runPipeline = useCallback(async () => {
    if (!storyboard || isRunning) return;

    // Pre-flight validation
    const preflightErrors: PipelineEvent[] = [];
    const imgKey = getImageApiKey(settings);
    if (!imgKey && settings.imageProvider !== "gemini") {
      preflightErrors.push({
        type: "error", step: "preflight",
        message: `No API key configured for image provider "${IMAGE_PROVIDER_NAMES[settings.imageProvider] || settings.imageProvider}". Go to Settings → Images to add your key.`,
        timestamp: new Date().toISOString(),
      });
    }
    if (!settings.elevenLabsApiKey) {
      preflightErrors.push({
        type: "error", step: "preflight",
        message: `No ElevenLabs API key configured. Go to Settings → Voice to add your key. Voice generation will be skipped.`,
        timestamp: new Date().toISOString(),
      });
    }
    // Block on missing image key (required), but voice/video are optional
    if (!imgKey && settings.imageProvider !== "gemini") {
      setErrors(preflightErrors);
      return;
    }

    setIsRunning(true);
    setCurrentStep("idle");
    setCompletedSteps(new Set());
    setStepProgress(null);
    setEvents([]);
    setSceneQA(new Map());
    setFinalVideoUrl(null);
    setErrors(preflightErrors); // Show warnings but continue

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${API_BASE}/api/vsl/pipeline/run`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          storyboard,
          settings: {
            imageProvider: settings.imageProvider,
            imageApiKey: getImageApiKey(settings),
            videoProvider: settings.videoProvider || "runway",
            videoApiKey: getVideoApiKey(settings),
            elevenLabsApiKey: settings.elevenLabsApiKey,
            elevenLabsVoiceId: settings.elevenLabsVoiceId,
            elevenLabsModelId: settings.elevenLabsModelId,
            openaiWhisperApiKey: settings.openaiWhisperApiKey,
            sunoApiKey: settings.sunoApiKey,
            characterProfiles: settings.characterProfiles,
            visualConsistency: settings.visualConsistency,
            visualStyle,
          },
          aspectRatio,
          targetWps: settings.pipelineTargetWps || 3.15,
          maxRetries: settings.pipelineMaxRetries || 3,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Pipeline request failed" }));
        throw new Error(errorData.error || "Pipeline request failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          try {
            const event: PipelineEvent = JSON.parse(jsonStr);
            setEvents(prev => [...prev, event]);

            switch (event.type) {
              case "step_start":
                setCurrentStep(event.step || "");
                setStepProgress(null);
                break;
              case "step_progress":
                setStepProgress({
                  current: event.current || 0,
                  total: event.total || 0,
                });
                break;
              case "step_complete":
                setCompletedSteps(prev => {
                  const next = new Set(Array.from(prev));
                  next.add(event.step || "");
                  return next;
                });
                setStepProgress(null);
                break;
              case "scene_update":
                // Scene updates are tracked for display but actual data comes from final storyboard
                break;
              case "qa_result":
                setSceneQA(prev => {
                  const next = new Map(prev);
                  next.set(event.sceneId || "", event);
                  return next;
                });
                break;
              case "pacing_report":
                // Displayed in the log
                break;
              case "pipeline_complete":
                setCurrentStep("complete");
                if (event.finalVideoUrl) {
                  setFinalVideoUrl(event.finalVideoUrl);
                }
                if (event.storyboard && onStoryboardUpdate) {
                  onStoryboardUpdate(event.storyboard);
                }
                break;
              case "error":
                setErrors(prev => [...prev, event]);
                break;
            }

            // Auto-scroll log
            if (logRef.current) {
              logRef.current.scrollTop = logRef.current.scrollHeight;
            }
          } catch {
            // Skip malformed JSON
          }
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setErrors(prev => [...prev, {
          type: "error",
          step: "pipeline",
          message: err.message,
          timestamp: new Date().toISOString(),
        }]);
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  }, [storyboard, settings, aspectRatio, isRunning, onStoryboardUpdate]);

  const stopPipeline = useCallback(() => {
    abortRef.current?.abort();
    setIsRunning(false);
  }, []);

  if (!storyboard || allScenes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Film className="h-5 w-5" />
            Video Pipeline
          </CardTitle>
          <CardDescription>Generate a storyboard first to use the automated video pipeline.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const activeStepKeys = Object.keys(STEP_LABELS);
  const overallProgress = activeStepKeys.length > 0
    ? (completedSteps.size / activeStepKeys.length) * 100
    : 0;

  return (
    <div className="space-y-6">
      {/* Pipeline Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Film className="h-5 w-5" />
            Video Creation Pipeline
          </CardTitle>
          <CardDescription>
            Automated pipeline: images → video → voice → QA → captions → assembly
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            {!isRunning ? (
              <Button onClick={runPipeline} className="gap-2">
                <Play className="h-4 w-4" />
                Run Pipeline
              </Button>
            ) : (
              <Button onClick={stopPipeline} variant="destructive" className="gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Stop Pipeline
              </Button>
            )}
            <span className="text-sm text-muted-foreground">
              {allScenes.length} scenes to process
            </span>
            {currentStep === "complete" && (
              <Badge variant="default" className="bg-green-600">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Complete
              </Badge>
            )}
          </div>

          {/* Provider Status */}
          <div className="flex flex-wrap gap-3 text-xs">
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded border ${imageKey ? "border-green-500/50 bg-green-500/10" : "border-red-500/50 bg-red-500/10"}`}>
              {imageKey ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3 text-red-500" />}
              <span>Images: {IMAGE_PROVIDER_NAMES[settings.imageProvider] || settings.imageProvider}</span>
            </div>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded border ${(videoKey || hasServerManagedVideoProvider) ? "border-green-500/50 bg-green-500/10" : "border-muted-foreground/30 bg-muted/50"}`}>
              {(videoKey || hasServerManagedVideoProvider) ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3 text-muted-foreground" />}
              <span>Video: {VIDEO_PROVIDER_NAMES[settings.videoProvider || "runway"] || settings.videoProvider}</span>
            </div>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded border ${hasElevenLabs ? "border-green-500/50 bg-green-500/10" : "border-muted-foreground/30 bg-muted/50"}`}>
              {hasElevenLabs ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3 text-muted-foreground" />}
              <span>Voice: ElevenLabs</span>
            </div>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded border ${hasWhisper ? "border-green-500/50 bg-green-500/10" : "border-muted-foreground/30 bg-muted/50"}`}>
              {hasWhisper ? <CheckCircle2 className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3 text-muted-foreground" />}
              <span>QA: Whisper</span>
            </div>
          </div>

          {/* Overall progress */}
          {(isRunning || currentStep === "complete") && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Overall Progress</span>
                <span>{Math.round(overallProgress)}%</span>
              </div>
              <Progress value={overallProgress} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step Progress */}
      {(isRunning || completedSteps.size > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline Steps</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {activeStepKeys.map(stepKey => {
                const stepInfo = STEP_LABELS[stepKey];
                const isComplete = completedSteps.has(stepKey);
                const isActive = currentStep === stepKey;
                const hasError = errors.some(e => e.step === stepKey);

                return (
                  <div
                    key={stepKey}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-sm ${
                      isActive
                        ? "border-primary bg-primary/10"
                        : isComplete
                        ? "border-green-500/50 bg-green-500/10"
                        : hasError
                        ? "border-red-500/50 bg-red-500/10"
                        : "border-border"
                    }`}
                  >
                    {isActive ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                    ) : isComplete ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    ) : hasError ? (
                      <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                    ) : (
                      <span className="shrink-0">{stepInfo.icon}</span>
                    )}
                    <span className="truncate">{stepInfo.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Current step progress bar */}
            {stepProgress && currentStep !== "complete" && (
              <div className="mt-4 space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{STEP_LABELS[currentStep]?.label || currentStep}</span>
                  <span>{stepProgress.current} / {stepProgress.total}</span>
                </div>
                <Progress value={(stepProgress.current / stepProgress.total) * 100} className="h-2" />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Scene QA Grid */}
      {sceneQA.size > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Voice QA Results</CardTitle>
            <CardDescription>
              Words-per-second and dialog similarity for each scene
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allScenes.map(scene => {
                const qa = sceneQA.get(scene.id);
                if (!qa) return null;

                return (
                  <div
                    key={scene.id}
                    className={`p-3 rounded-lg border ${
                      qa.passed
                        ? "border-green-500/50 bg-green-500/5"
                        : qa.retrying
                        ? "border-yellow-500/50 bg-yellow-500/5"
                        : "border-red-500/50 bg-red-500/5"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm">Scene {scene.sceneNumber}</span>
                      {qa.passed ? (
                        <Badge variant="default" className="bg-green-600 text-xs">Passed</Badge>
                      ) : qa.retrying ? (
                        <Badge variant="outline" className="border-yellow-500 text-yellow-500 text-xs">
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Retry {qa.attempt}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-xs">Failed</Badge>
                      )}
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>WPS: {qa.wps?.toFixed(2)}</span>
                      <span>Match: {qa.similarity ? `${(qa.similarity * 100).toFixed(0)}%` : "—"}</span>
                    </div>
                    {qa.reason && (
                      <p className="text-xs text-muted-foreground mt-1">{qa.reason}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Final Video */}
      {finalVideoUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Final Video
            </CardTitle>
          </CardHeader>
          <CardContent>
            <video
              src={finalVideoUrl}
              controls
              className="w-full max-w-2xl rounded-lg border"
            />
            <div className="mt-3">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = finalVideoUrl;
                  a.download = "pipeline-output.mp4";
                  a.click();
                }}
              >
                <Film className="h-4 w-4" />
                Download Video
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <Card className="border-red-500/50">
          <CardHeader>
            <CardTitle className="text-base text-red-500 flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Errors ({errors.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {errors.map((err, i) => (
                <div key={i} className="text-sm p-2 rounded bg-red-500/10 border border-red-500/20">
                  <span className="font-medium">[{err.step}]</span>{" "}
                  {err.message}
                  {err.sceneId && <span className="text-muted-foreground"> (Scene {allScenes.find(s => s.id === err.sceneId)?.sceneNumber})</span>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Event Log */}
      {events.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pipeline Log</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-48">
              <div ref={logRef} className="space-y-1 font-mono text-xs">
                {events.slice(-100).map((event, i) => (
                  <div key={i} className="text-muted-foreground">
                    {event.type === "step_start" && (
                      <span className="text-primary">▶ {event.detail}</span>
                    )}
                    {event.type === "step_complete" && (
                      <span className="text-green-500">✓ {STEP_LABELS[event.step || ""]?.label || event.step} complete</span>
                    )}
                    {event.type === "step_progress" && (
                      <span>  {event.current}/{event.total} {event.detail || ""}</span>
                    )}
                    {event.type === "qa_result" && (
                      <span className={event.passed ? "text-green-500" : "text-yellow-500"}>
                        QA: Scene {allScenes.find(s => s.id === event.sceneId)?.sceneNumber} — WPS {event.wps?.toFixed(2)} — {event.passed ? "PASS" : event.reason}
                      </span>
                    )}
                    {event.type === "error" && (
                      <span className="text-red-500">✗ [{event.step}] {event.message}</span>
                    )}
                    {event.type === "pipeline_complete" && (
                      <span className="text-green-500 font-bold">Pipeline complete!</span>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
