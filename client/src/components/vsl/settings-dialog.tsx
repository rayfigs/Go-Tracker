import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Key, ExternalLink } from "lucide-react";
import type { Settings } from "@shared/schema";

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
    docsUrl: "https://fal.ai",
    keyPattern: /^[a-f0-9-]{30,}$/i,
    keyHint: "UUID format (e.g., xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)",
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
  const isKeyValid = apiKey && currentProvider?.keyPattern?.test(apiKey);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Settings
          </DialogTitle>
          <DialogDescription>
            Configure your image generation provider and API keys.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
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
              <div className="flex items-center justify-between">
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
