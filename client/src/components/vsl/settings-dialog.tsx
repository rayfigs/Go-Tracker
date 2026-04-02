import { useState } from "react";
import { API_BASE, buildHeaders } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle, CheckCircle2, Key, ExternalLink, Users, Plus, Trash2, Mic, Film, Sparkles, Loader2, UserPlus, Palette, Sun, Camera, Workflow } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Settings, CharacterProfile, VideoProvider, ScriptFormat, VisualStyle, VisualConsistency, LightingPreset, ColorGradePreset } from "@shared/schema";
import { lightingPresets, colorGradePresets, CHARACTER_LIBRARY } from "@shared/schema";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  // Context for AI character generation
  businessDescription?: string;
  productName?: string;
  scriptFormat?: ScriptFormat;
  targetAudience?: string;
  visualStyle?: VisualStyle;
}

const imageProviders = [
  {
    value: "fal",
    label: "fal.ai",
    description: "Fast & affordable (Recommended)",
    docsUrl: "https://fal.ai/dashboard/keys",
    keyPattern: /^.{10,}$/,
    keyHint: "Your fal.ai API key",
  },
  {
    value: "openai",
    label: "OpenAI DALL-E",
    description: "High quality images",
    docsUrl: "https://platform.openai.com",
    keyPattern: /^sk-/,
    keyHint: "sk-...",
  },
  {
    value: "stability",
    label: "Stability AI",
    description: "Stable Diffusion models",
    docsUrl: "https://platform.stability.ai",
    keyPattern: /^sk-/,
    keyHint: "sk-...",
  },
  {
    value: "replicate",
    label: "Replicate",
    description: "Various AI models",
    docsUrl: "https://replicate.com",
    keyPattern: /^r8_/,
    keyHint: "r8_...",
  },
  {
    value: "ideogram",
    label: "Ideogram V3",
    description: "Negative prompts & character refs",
    docsUrl: "https://ideogram.ai/manage-api",
    keyPattern: /^.{10,}$/,
    keyHint: "Your Ideogram API key",
  },
  {
    value: "gemini",
    label: "Google Gemini",
    description: "Server-managed via GOOGLE_API_KEY",
    docsUrl: "https://aistudio.google.com/apikey",
    keyPattern: /^.*$/,
    keyHint: "Configured on the server via GOOGLE_API_KEY",
    serverManaged: true,
  },
];

const videoProviders = [
  {
    value: "runway" as VideoProvider,
    label: "Runway ML",
    description: "Gen-3 Alpha Turbo (Recommended)",
    docsUrl: "https://app.runwayml.com/settings/api-keys",
    keyHint: "Your Runway API key",
  },
  {
    value: "kling" as VideoProvider,
    label: "Kling AI",
    description: "Fast & affordable",
    docsUrl: "https://klingai.com",
    keyHint: "Your Kling API key",
  },
  {
    value: "luma" as VideoProvider,
    label: "Luma Dream Machine",
    description: "Dreamlike quality",
    docsUrl: "https://lumalabs.ai/dream-machine/api",
    keyHint: "Your Luma API key",
  },
  {
    value: "veo" as VideoProvider,
    label: "Google Veo",
    description: "Server-managed via Google Cloud / Vertex AI",
    docsUrl: "https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/veo-video-generation",
    keyHint: "Configured on the server via Google Cloud credentials",
    serverManaged: true,
  },
];

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  onSettingsChange,
  businessDescription,
  productName,
  scriptFormat = "vsl",
  targetAudience,
  visualStyle,
}: SettingsDialogProps) {
  const { toast } = useToast();
  const [isGeneratingCharacters, setIsGeneratingCharacters] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);
  const currentProvider = imageProviders.find((p) => p.value === settings.imageProvider);

  const getCurrentApiKey = (): string => {
    switch (settings.imageProvider) {
      case "fal":
        return settings.falApiKey || "";
      case "openai":
        return settings.openaiApiKey || "";
      case "stability":
        return settings.stabilityApiKey || "";
      case "replicate":
        return settings.replicateApiKey || "";
      case "ideogram":
        return settings.ideogramApiKey || "";
      case "gemini":
        return "";
      default:
        return "";
    }
  };

  const setApiKey = (key: string) => {
    const updates: Partial<Settings> = {};
    switch (settings.imageProvider) {
      case "fal":
        updates.falApiKey = key;
        break;
      case "openai":
        updates.openaiApiKey = key;
        break;
      case "stability":
        updates.stabilityApiKey = key;
        break;
      case "replicate":
        updates.replicateApiKey = key;
        break;
      case "ideogram":
        updates.ideogramApiKey = key;
        break;
      case "gemini":
        break;
    }
    onSettingsChange({ ...settings, ...updates });
  };

  const apiKey = getCurrentApiKey();
  const isServerManagedImageProvider = currentProvider?.serverManaged === true;
  const isKeyValid = isServerManagedImageProvider || (apiKey && apiKey.length > 0);

  // Video provider helpers
  const currentVideoProvider = videoProviders.find((p) => p.value === (settings.videoProvider || "runway"));

  const getCurrentVideoApiKey = (): string => {
    switch (settings.videoProvider || "runway") {
      case "runway":
        return settings.runwayApiKey || "";
      case "kling":
        return settings.klingApiKey || "";
      case "luma":
        return settings.lumaApiKey || "";
      case "veo":
        return "";
      default:
        return "";
    }
  };

  const setVideoApiKey = (key: string) => {
    const updates: Partial<Settings> = {};
    switch (settings.videoProvider || "runway") {
      case "runway":
        updates.runwayApiKey = key;
        break;
      case "kling":
        updates.klingApiKey = key;
        break;
      case "luma":
        updates.lumaApiKey = key;
        break;
      case "veo":
        break;
    }
    onSettingsChange({ ...settings, ...updates });
  };

  const videoApiKey = getCurrentVideoApiKey();
  const isServerManagedVideoProvider = currentVideoProvider?.serverManaged === true;
  const isVideoKeyValid = isServerManagedVideoProvider || (videoApiKey && videoApiKey.length > 0);
  
  const [newCharacter, setNewCharacter] = useState<Partial<CharacterProfile>>({
    name: "",
    description: "",
    age: "",
    role: "",
  });

  const characterProfiles = settings.characterProfiles || [];

  const generateId = (): string => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const handleAddCharacter = () => {
    if (!newCharacter.name || !newCharacter.description) return;

    const character: CharacterProfile = {
      id: generateId(),
      name: newCharacter.name,
      description: newCharacter.description,
      age: newCharacter.age || undefined,
      role: newCharacter.role || undefined,
      isActive: true,
    };

    onSettingsChange({
      ...settings,
      characterProfiles: [...characterProfiles, character],
    });

    setNewCharacter({ name: "", description: "", age: "", role: "" });
    setShowManualAdd(false);
  };

  const handleRemoveCharacter = (id: string) => {
    onSettingsChange({
      ...settings,
      characterProfiles: characterProfiles.filter((c) => c.id !== id),
    });
  };

  const handleToggleCharacter = (id: string) => {
    onSettingsChange({
      ...settings,
      characterProfiles: characterProfiles.map((c) =>
        c.id === id ? { ...c, isActive: !c.isActive } : c
      ),
    });
  };

  const handleGenerateCharacters = async () => {
    if (!businessDescription || !productName) {
      toast({
        title: "Missing Information",
        description: "Please fill in your business description first to generate characters.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingCharacters(true);

    try {
      const response = await fetch(`${API_BASE}/api/vsl/generate-characters`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          businessDescription,
          productName,
          scriptFormat,
          targetAudience,
          visualStyle,
        }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      if (reader) {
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
                if (data.characters) {
                  // Add generated characters to existing ones
                  onSettingsChange({
                    ...settings,
                    characterProfiles: [...characterProfiles, ...data.characters],
                  });
                  toast({
                    title: "Characters Generated",
                    description: `${data.characters.length} characters have been created based on your project.`,
                  });
                } else if (data.error) {
                  toast({
                    title: "Generation Failed",
                    description: data.error,
                    variant: "destructive",
                  });
                }
              } catch (e) {
                // Ignore parse errors for partial streaming data
              }
            }
          }
        }
      }
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate characters. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingCharacters(false);
    }
  };

  const activeCharacterCount = characterProfiles.filter((c) => c.isActive !== false).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Settings
          </DialogTitle>
          <DialogDescription>
            Configure image generation and character profiles for consistency.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="api" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="api" className="gap-1 text-xs" data-testid="tab-settings-api">
              <Key className="h-3 w-3" />
              Images
            </TabsTrigger>
            <TabsTrigger value="video" className="gap-1 text-xs" data-testid="tab-settings-video">
              <Film className="h-3 w-3" />
              Video
            </TabsTrigger>
            <TabsTrigger value="voice" className="gap-1 text-xs" data-testid="tab-settings-voice">
              <Mic className="h-3 w-3" />
              Voice
            </TabsTrigger>
            <TabsTrigger value="characters" className="gap-1 text-xs" data-testid="tab-settings-characters">
              <Users className="h-3 w-3" />
              Cast
            </TabsTrigger>
            <TabsTrigger value="visual" className="gap-1 text-xs" data-testid="tab-settings-visual">
              <Palette className="h-3 w-3" />
              Visual
            </TabsTrigger>
            <TabsTrigger value="pipeline" className="gap-1 text-xs" data-testid="tab-settings-pipeline">
              <Workflow className="h-3 w-3" />
              Pipeline
            </TabsTrigger>
          </TabsList>

          <TabsContent value="api" className="space-y-4 mt-4">
            {/* Image Provider Selection */}
            <div className="space-y-3">
              <Label>Image Generation Provider</Label>
              <Select
                value={settings.imageProvider}
                onValueChange={(value) =>
                  onSettingsChange({
                    ...settings,
                    imageProvider: value as Settings["imageProvider"],
                  })
                }
              >
                <SelectTrigger data-testid="select-image-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {imageProviders.map((provider) => (
                    <SelectItem key={provider.value} value={provider.value}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{provider.label}</span>
                        <span className="text-muted-foreground text-sm">
                          - {provider.description}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* API Key Input */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-sm font-medium">
                    {currentProvider?.label} API Key
                  </CardTitle>
                  {apiKey && (
                    <Badge
                      variant={isKeyValid ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {isKeyValid ? (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Valid format
                        </>
                      ) : (
                        <>
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Invalid format
                        </>
                      )}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  {isServerManagedImageProvider ? (
                    <>Configured via <code className="text-xs bg-muted px-1 py-0.5 rounded">GOOGLE_API_KEY</code> in the server environment.</>
                  ) : (
                    <>Expected format: <code className="text-xs bg-muted px-1 py-0.5 rounded">{currentProvider?.keyHint}</code></>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  type="password"
                  placeholder={isServerManagedImageProvider ? "Managed by the server environment" : `Enter your ${currentProvider?.label} API key`}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  disabled={isServerManagedImageProvider}
                  data-testid="input-api-key"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  asChild
                >
                  <a
                    href={currentProvider?.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-get-api-key"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Get API Key from {currentProvider?.label}
                  </a>
                </Button>
              </CardContent>
            </Card>

            {/* Info Note */}
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                {isServerManagedImageProvider
                  ? "Gemini uses GOOGLE_API_KEY on the server. Other provider keys are stored locally in your browser."
                  : "API keys are stored locally in your browser and never sent to our servers."}
              </p>
              <p>
                Script generation uses Claude AI which is included at no extra cost.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="video" className="space-y-4 mt-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Configure AI video generation to transform your scene images into video clips.
              </p>
            </div>

            {/* Video Provider Selection */}
            <div className="space-y-3">
              <Label>Video Generation Provider</Label>
              <Select
                value={settings.videoProvider || "runway"}
                onValueChange={(value) =>
                  onSettingsChange({
                    ...settings,
                    videoProvider: value as VideoProvider,
                  })
                }
              >
                <SelectTrigger data-testid="select-video-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {videoProviders.map((provider) => (
                    <SelectItem key={provider.value} value={provider.value}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{provider.label}</span>
                        <span className="text-muted-foreground text-sm">
                          - {provider.description}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Video API Key Input */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-sm font-medium">
                    {currentVideoProvider?.label} API Key
                  </CardTitle>
                  {videoApiKey && (
                    <Badge
                      variant={isVideoKeyValid ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {isVideoKeyValid ? (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Configured
                        </>
                      ) : (
                        <>
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Invalid
                        </>
                      )}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  {isServerManagedVideoProvider
                    ? "Configured via Google Cloud / Vertex AI credentials on the server."
                    : "Required for generating video clips from scene images."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  type="password"
                  placeholder={isServerManagedVideoProvider ? "Managed by the server environment" : `Enter your ${currentVideoProvider?.label} API key`}
                  value={videoApiKey}
                  onChange={(e) => setVideoApiKey(e.target.value)}
                  disabled={isServerManagedVideoProvider}
                  data-testid="input-video-api-key"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  asChild
                >
                  <a
                    href={currentVideoProvider?.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-get-video-api-key"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Get API Key from {currentVideoProvider?.label}
                  </a>
                </Button>
              </CardContent>
            </Card>

            {/* Video Generation Info */}
            <Card className="bg-muted/50">
              <CardContent className="py-4">
                <h4 className="font-medium text-sm mb-2">About Video Generation</h4>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• Generate 5-10 second video clips from your scene images</li>
                  <li>• Videos can include subtle motion, camera movements, and animation</li>
                  <li>• Each provider has different pricing and quality characteristics</li>
                  <li>• Generation typically takes 30-120 seconds per clip</li>
                </ul>
              </CardContent>
            </Card>

            <div className="text-xs text-muted-foreground">
              <p>
                {isServerManagedVideoProvider
                  ? "Veo uses the server's Google Cloud / Vertex AI configuration. Other video providers require your own API key."
                  : "Video generation is billed by your selected provider. Costs vary by provider and clip duration."}
              </p>
            </div>
          </TabsContent>

          <TabsContent value="voice" className="space-y-4 mt-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Configure ElevenLabs for AI-powered voiceover generation in your animatics.
              </p>
            </div>

            {/* ElevenLabs API Key */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-sm font-medium">
                    ElevenLabs API Key
                  </CardTitle>
                  {settings.elevenLabsApiKey && (
                    <Badge
                      variant={settings.elevenLabsApiKey.length > 10 ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {settings.elevenLabsApiKey.length > 10 ? (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Configured
                        </>
                      ) : (
                        <>
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Invalid
                        </>
                      )}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Required for generating voiceovers from scene dialog.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  type="password"
                  placeholder="Enter your ElevenLabs API key"
                  value={settings.elevenLabsApiKey || ""}
                  onChange={(e) => onSettingsChange({ ...settings, elevenLabsApiKey: e.target.value })}
                  data-testid="input-elevenlabs-api-key"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  asChild
                >
                  <a
                    href="https://elevenlabs.io/app/settings/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-elevenlabs-api-key"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Get API Key from ElevenLabs
                  </a>
                </Button>
              </CardContent>
            </Card>

            {/* Voice Settings */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Voice Settings</CardTitle>
                <CardDescription>
                  Configure the voice used for narration.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs">Voice ID (optional)</Label>
                  <Input
                    placeholder="e.g., 21m00Tcm4TlvDq8ikWAM"
                    value={settings.elevenLabsVoiceId || ""}
                    onChange={(e) => onSettingsChange({ ...settings, elevenLabsVoiceId: e.target.value })}
                    data-testid="input-elevenlabs-voice-id"
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave empty to use the default voice. Find voice IDs in your ElevenLabs library.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Model ID (optional)</Label>
                  <Select
                    value={settings.elevenLabsModelId || "eleven_multilingual_v2"}
                    onValueChange={(value) => onSettingsChange({ ...settings, elevenLabsModelId: value })}
                  >
                    <SelectTrigger data-testid="select-elevenlabs-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="eleven_multilingual_v2">Multilingual v2 (Recommended)</SelectItem>
                      <SelectItem value="eleven_turbo_v2_5">Turbo v2.5 (Faster)</SelectItem>
                      <SelectItem value="eleven_turbo_v2">Turbo v2</SelectItem>
                      <SelectItem value="eleven_monolingual_v1">English v1</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <div className="text-xs text-muted-foreground">
              <p>
                ElevenLabs provides high-quality AI voice generation. Usage is billed by your ElevenLabs plan.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="characters" className="space-y-4 mt-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Define recurring characters to maintain visual consistency across all scenes.
                Toggle characters on/off to control which ones are used in your image prompts.
              </p>
            </div>

            {/* AI Character Generation */}
            <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
              <CardContent className="py-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      AI Character Generation
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      {businessDescription
                        ? "Generate character profiles based on your project description"
                        : "Fill in your business description first to use AI generation"}
                    </p>
                  </div>
                  <Button
                    onClick={handleGenerateCharacters}
                    disabled={isGeneratingCharacters || !businessDescription}
                    data-testid="button-generate-characters"
                  >
                    {isGeneratingCharacters ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate Characters
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Character Library */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Character Library
                </CardTitle>
                <CardDescription className="text-xs">
                  Pre-built diverse characters with detailed descriptions for visual consistency.
                  Click to add to your project cast.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[200px]">
                  <div className="grid grid-cols-2 gap-2 pr-4">
                    {CHARACTER_LIBRARY.map((character) => {
                      const isAdded = characterProfiles.some((c) => c.id === character.id);
                      return (
                        <Button
                          key={character.id}
                          variant={isAdded ? "secondary" : "outline"}
                          size="sm"
                          className="justify-start h-auto py-2 px-3"
                          disabled={isAdded}
                          onClick={() => {
                            onSettingsChange({
                              ...settings,
                              characterProfiles: [...characterProfiles, { ...character, isActive: true }],
                            });
                            toast({
                              title: "Character Added",
                              description: `${character.name} has been added to your cast.`,
                            });
                          }}
                          data-testid={`button-library-${character.id}`}
                        >
                          <div className="flex flex-col items-start gap-0.5 text-left">
                            <span className="font-medium text-xs flex items-center gap-1">
                              {character.name}
                              {isAdded && <CheckCircle2 className="h-3 w-3 text-primary" />}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {character.role} · {character.age}
                            </span>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Character Cast List */}
            {characterProfiles.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">
                    Your Cast ({activeCharacterCount} active / {characterProfiles.length} total)
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowManualAdd(!showManualAdd)}
                    data-testid="button-toggle-manual-add"
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Add Custom
                  </Button>
                </div>
                <ScrollArea className="h-[240px]">
                  <div className="space-y-2 pr-4">
                    {characterProfiles.map((character) => (
                      <Card
                        key={character.id}
                        className={`overflow-hidden transition-opacity ${
                          character.isActive === false ? "opacity-50" : ""
                        }`}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start gap-3">
                            <Checkbox
                              checked={character.isActive !== false}
                              onCheckedChange={() => handleToggleCharacter(character.id)}
                              className="mt-1"
                              data-testid={`checkbox-character-${character.id}`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-sm">{character.name}</span>
                                {character.role && (
                                  <Badge variant="secondary" className="text-xs">
                                    {character.role}
                                  </Badge>
                                )}
                                {character.age && (
                                  <Badge variant="outline" className="text-xs">
                                    {character.age}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                {character.description}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0"
                              onClick={() => handleRemoveCharacter(character.id)}
                              data-testid={`button-remove-character-${character.id}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {/* Manual Add Form (collapsed by default) */}
            {(showManualAdd || characterProfiles.length === 0) && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">
                    {characterProfiles.length === 0 ? "Add Your First Character" : "Add Custom Character"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Name</Label>
                      <Input
                        placeholder="e.g., Sarah"
                        value={newCharacter.name}
                        onChange={(e) => setNewCharacter({ ...newCharacter, name: e.target.value })}
                        data-testid="input-character-name"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Role (optional)</Label>
                      <Input
                        placeholder="e.g., protagonist"
                        value={newCharacter.role}
                        onChange={(e) => setNewCharacter({ ...newCharacter, role: e.target.value })}
                        data-testid="input-character-role"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Age (optional)</Label>
                    <Input
                      placeholder="e.g., 30s"
                      value={newCharacter.age}
                      onChange={(e) => setNewCharacter({ ...newCharacter, age: e.target.value })}
                      data-testid="input-character-age"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Visual Description</Label>
                    <Textarea
                      placeholder="Detailed physical description: hair color, skin tone, build, distinctive features, typical clothing..."
                      value={newCharacter.description}
                      onChange={(e) =>
                        setNewCharacter({ ...newCharacter, description: e.target.value })
                      }
                      className="min-h-[80px] text-sm"
                      data-testid="input-character-description"
                    />
                  </div>
                  <Button
                    onClick={handleAddCharacter}
                    disabled={!newCharacter.name || !newCharacter.description}
                    className="w-full"
                    data-testid="button-add-character"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Character
                  </Button>
                </CardContent>
              </Card>
            )}

            {characterProfiles.length === 0 && !showManualAdd && (
              <div className="text-center py-6 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No characters defined yet</p>
                <p className="text-xs">Use AI generation, presets, or add manually</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="visual" className="space-y-4 mt-4">
            <ScrollArea className="h-[400px] pr-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Configure visual consistency settings to maintain a coherent look across all generated images.
                    These settings are injected into every image prompt.
                  </p>
                </div>

                {/* Lighting Settings */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Sun className="h-4 w-4" />
                      Lighting
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Lighting Preset</Label>
                      <Select
                        value={settings.visualConsistency?.lightingPreset || "neutral-daylight"}
                        onValueChange={(value) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              lightingPreset: value as LightingPreset,
                            },
                          })
                        }
                      >
                        <SelectTrigger data-testid="select-lighting-preset">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {lightingPresets.map((preset) => (
                            <SelectItem key={preset} value={preset}>
                              {preset.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Custom Lighting Description (optional)</Label>
                      <Input
                        placeholder="e.g., soft window light from the left, warm afternoon glow"
                        value={settings.visualConsistency?.lightingDescription || ""}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              lightingDescription: e.target.value || undefined,
                            },
                          })
                        }
                        data-testid="input-lighting-description"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Color Grading */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Palette className="h-4 w-4" />
                      Color Grading
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Color Grade Preset</Label>
                      <Select
                        value={settings.visualConsistency?.colorGrade || "natural"}
                        onValueChange={(value) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              colorGrade: value as ColorGradePreset,
                            },
                          })
                        }
                      >
                        <SelectTrigger data-testid="select-color-grade">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {colorGradePresets.map((preset) => (
                            <SelectItem key={preset} value={preset}>
                              {preset.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Custom Color Grade (optional)</Label>
                      <Input
                        placeholder="e.g., muted earth tones, teal shadows with warm highlights"
                        value={settings.visualConsistency?.colorGradeDescription || ""}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              colorGradeDescription: e.target.value || undefined,
                            },
                          })
                        }
                        data-testid="input-color-grade-description"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Camera/Lens Settings */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Camera className="h-4 w-4" />
                      Camera & Lens
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Lens Style (optional)</Label>
                      <Input
                        placeholder="e.g., 35mm anamorphic, 85mm portrait lens, vintage Helios"
                        value={settings.visualConsistency?.lensStyle || ""}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              lensStyle: e.target.value || undefined,
                            },
                          })
                        }
                        data-testid="input-lens-style"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Depth of Field</Label>
                      <Select
                        value={settings.visualConsistency?.depthOfField || "medium"}
                        onValueChange={(value) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              depthOfField: value as "shallow" | "medium" | "deep",
                            },
                          })
                        }
                      >
                        <SelectTrigger data-testid="select-depth-of-field">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="shallow">Shallow (blurry background)</SelectItem>
                          <SelectItem value="medium">Medium (balanced)</SelectItem>
                          <SelectItem value="deep">Deep (everything in focus)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>

                {/* Environment Settings */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Environment</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label className="text-xs">Time of Day</Label>
                        <Select
                          value={settings.visualConsistency?.timeOfDay || "varied"}
                          onValueChange={(value) =>
                            onSettingsChange({
                              ...settings,
                              visualConsistency: {
                                ...settings.visualConsistency,
                                timeOfDay: value as any,
                              },
                            })
                          }
                        >
                          <SelectTrigger data-testid="select-time-of-day">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="varied">Varied (per scene)</SelectItem>
                            <SelectItem value="dawn">Dawn</SelectItem>
                            <SelectItem value="morning">Morning</SelectItem>
                            <SelectItem value="midday">Midday</SelectItem>
                            <SelectItem value="afternoon">Afternoon</SelectItem>
                            <SelectItem value="golden-hour">Golden Hour</SelectItem>
                            <SelectItem value="dusk">Dusk</SelectItem>
                            <SelectItem value="night">Night</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Weather</Label>
                        <Select
                          value={settings.visualConsistency?.weatherCondition || "varied"}
                          onValueChange={(value) =>
                            onSettingsChange({
                              ...settings,
                              visualConsistency: {
                                ...settings.visualConsistency,
                                weatherCondition: value as any,
                              },
                            })
                          }
                        >
                          <SelectTrigger data-testid="select-weather">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="varied">Varied (per scene)</SelectItem>
                            <SelectItem value="clear">Clear</SelectItem>
                            <SelectItem value="cloudy">Cloudy</SelectItem>
                            <SelectItem value="rainy">Rainy</SelectItem>
                            <SelectItem value="foggy">Foggy</SelectItem>
                            <SelectItem value="snowy">Snowy</SelectItem>
                            <SelectItem value="stormy">Stormy</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Material Style (for animation) */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Material/Texture Style</CardTitle>
                    <CardDescription className="text-xs">
                      For stop-motion, animation, or stylized visual styles
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <Input
                        placeholder="e.g., clay with visible fingerprints, smooth polymer clay, felt texture"
                        value={settings.visualConsistency?.materialStyle || ""}
                        onChange={(e) =>
                          onSettingsChange({
                            ...settings,
                            visualConsistency: {
                              ...settings.visualConsistency,
                              materialStyle: e.target.value || undefined,
                            },
                          })
                        }
                        data-testid="input-material-style"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Overall Style Reference */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Style Reference</CardTitle>
                    <CardDescription className="text-xs">
                      Describe the overall visual style or reference a specific look
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      placeholder="e.g., Wes Anderson-style symmetrical framing with pastel colors, or Roger Deakins-style naturalistic cinematography"
                      value={settings.visualConsistency?.styleReferenceDescription || ""}
                      onChange={(e) =>
                        onSettingsChange({
                          ...settings,
                          visualConsistency: {
                            ...settings.visualConsistency,
                            styleReferenceDescription: e.target.value || undefined,
                          },
                        })
                      }
                      className="min-h-[60px] text-sm"
                      data-testid="input-style-reference"
                    />
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="pipeline" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pipeline Configuration</CardTitle>
                <CardDescription>
                  Settings for the automated video creation pipeline (transcription, QA, music).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* OpenAI Whisper API Key */}
                <div className="space-y-2">
                  <Label htmlFor="openai-whisper-key">OpenAI API Key (Whisper Transcription)</Label>
                  <p className="text-xs text-muted-foreground">
                    Used for voice QA — transcribes generated voice to verify accuracy and calculate words-per-second.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      id="openai-whisper-key"
                      type="password"
                      placeholder="sk-..."
                      value={settings.openaiWhisperApiKey || ""}
                      onChange={(e) => onSettingsChange({ ...settings, openaiWhisperApiKey: e.target.value })}
                    />
                    <Button variant="outline" size="sm" asChild>
                      <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  </div>
                  {settings.openaiWhisperApiKey && (
                    <Badge variant={settings.openaiWhisperApiKey.startsWith("sk-") ? "default" : "destructive"} className="text-xs">
                      {settings.openaiWhisperApiKey.startsWith("sk-") ? (
                        <><CheckCircle2 className="h-3 w-3 mr-1" /> Key configured</>
                      ) : (
                        <><AlertCircle className="h-3 w-3 mr-1" /> Key should start with sk-</>
                      )}
                    </Badge>
                  )}
                </div>

                {/* Suno API Key */}
                <div className="space-y-2">
                  <Label htmlFor="suno-key">Suno API Key (AI Music Generation)</Label>
                  <p className="text-xs text-muted-foreground">
                    Generates custom background music for your video. Optional — pipeline works without it.
                  </p>
                  <Input
                    id="suno-key"
                    type="password"
                    placeholder="Your Suno API key"
                    value={settings.sunoApiKey || ""}
                    onChange={(e) => onSettingsChange({ ...settings, sunoApiKey: e.target.value })}
                  />
                </div>

                {/* Target WPS */}
                <div className="space-y-2">
                  <Label htmlFor="target-wps">Target Words Per Second</Label>
                  <p className="text-xs text-muted-foreground">
                    Voice QA target pacing. Acceptable range: 2.5–3.5 WPS. Default: 3.15
                  </p>
                  <div className="flex items-center gap-3">
                    <Input
                      id="target-wps"
                      type="number"
                      min={2.0}
                      max={4.0}
                      step={0.05}
                      className="w-24"
                      value={settings.pipelineTargetWps || 3.15}
                      onChange={(e) => onSettingsChange({ ...settings, pipelineTargetWps: parseFloat(e.target.value) || 3.15 })}
                    />
                    <span className="text-sm text-muted-foreground">WPS</span>
                  </div>
                </div>

                {/* Max Retries */}
                <div className="space-y-2">
                  <Label htmlFor="max-retries">Max Voice QA Retries</Label>
                  <p className="text-xs text-muted-foreground">
                    How many times to retry voice generation if QA fails (WPS out of range or dialog mismatch).
                  </p>
                  <Select
                    value={String(settings.pipelineMaxRetries || 3)}
                    onValueChange={(value) => onSettingsChange({ ...settings, pipelineMaxRetries: parseInt(value) })}
                  >
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1</SelectItem>
                      <SelectItem value="2">2</SelectItem>
                      <SelectItem value="3">3</SelectItem>
                      <SelectItem value="5">5</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
