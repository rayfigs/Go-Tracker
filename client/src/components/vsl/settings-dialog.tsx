import { useState } from "react";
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
import { AlertCircle, CheckCircle2, Key, ExternalLink, Users, Plus, Trash2, Mic } from "lucide-react";
import type { Settings, CharacterProfile } from "@shared/schema";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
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
];

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  onSettingsChange,
}: SettingsDialogProps) {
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
    }
    onSettingsChange({ ...settings, ...updates });
  };

  const apiKey = getCurrentApiKey();
  const isKeyValid = apiKey && apiKey.length > 0;
  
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
    };
    
    onSettingsChange({
      ...settings,
      characterProfiles: [...characterProfiles, character],
    });
    
    setNewCharacter({ name: "", description: "", age: "", role: "" });
  };

  const handleRemoveCharacter = (id: string) => {
    onSettingsChange({
      ...settings,
      characterProfiles: characterProfiles.filter((c) => c.id !== id),
    });
  };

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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="api" className="gap-2" data-testid="tab-settings-api">
              <Key className="h-4 w-4" />
              Images
            </TabsTrigger>
            <TabsTrigger value="voice" className="gap-2" data-testid="tab-settings-voice">
              <Mic className="h-4 w-4" />
              Voice
            </TabsTrigger>
            <TabsTrigger value="characters" className="gap-2" data-testid="tab-settings-characters">
              <Users className="h-4 w-4" />
              Characters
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
                  Expected format: <code className="text-xs bg-muted px-1 py-0.5 rounded">{currentProvider?.keyHint}</code>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  type="password"
                  placeholder={`Enter your ${currentProvider?.label} API key`}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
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
                API keys are stored locally in your browser and never sent to our servers.
              </p>
              <p>
                Script generation uses Claude AI which is included at no extra cost.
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
                These descriptions will be included when using AI to refine prompts.
              </p>
            </div>

            {/* Add New Character */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Add New Character</CardTitle>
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
                    onChange={(e) => setNewCharacter({ ...newCharacter, description: e.target.value })}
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

            {/* Existing Characters */}
            {characterProfiles.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Saved Characters ({characterProfiles.length})</Label>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2 pr-4">
                    {characterProfiles.map((character) => (
                      <Card key={character.id} className="overflow-hidden">
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-sm">{character.name}</span>
                                {character.role && (
                                  <Badge variant="secondary" className="text-xs">{character.role}</Badge>
                                )}
                                {character.age && (
                                  <Badge variant="outline" className="text-xs">{character.age}</Badge>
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

            {characterProfiles.length === 0 && (
              <div className="text-center py-6 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No characters defined yet</p>
                <p className="text-xs">Add characters above to maintain visual consistency</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
