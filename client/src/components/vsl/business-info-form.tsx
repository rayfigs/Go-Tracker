import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Clock, Film, Video, Camera, Users } from "lucide-react";
import type { ScriptLength, VisualStyle } from "@shared/schema";

interface BusinessInfoFormProps {
  productName: string;
  setProductName: (value: string) => void;
  businessDescription: string;
  setBusinessDescription: (value: string) => void;
  scriptLength: ScriptLength;
  setScriptLength: (value: ScriptLength) => void;
  visualStyle: VisualStyle;
  setVisualStyle: (value: VisualStyle) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  streamingText: string;
}

const scriptLengthOptions = [
  { value: "5", label: "5 Minutes", description: "Quick pitch", icon: Clock },
  { value: "10", label: "10 Minutes", description: "Standard VSL", icon: Clock },
  { value: "30", label: "30 Minutes", description: "Long-form", icon: Clock },
];

const visualStyleOptions = [
  { value: "talking-head", label: "Talking Head", description: "Direct to camera", icon: Video },
  { value: "cinematic", label: "Cinematic", description: "Film-style shots", icon: Film },
  { value: "motion-graphics", label: "Motion Graphics", description: "Animated visuals", icon: Camera },
  { value: "ugc", label: "UGC Style", description: "User-generated", icon: Users },
];

export function BusinessInfoForm({
  productName,
  setProductName,
  businessDescription,
  setBusinessDescription,
  scriptLength,
  setScriptLength,
  visualStyle,
  setVisualStyle,
  onGenerate,
  isGenerating,
  streamingText,
}: BusinessInfoFormProps) {
  const canGenerate = productName.trim().length > 0 && businessDescription.trim().length >= 50;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Section */}
      <div className="text-center space-y-4 py-8">
        <Badge variant="secondary" className="px-4 py-1">
          AI-Powered Script Generation
        </Badge>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Create V4-Caliber <span className="gradient-text">Video Sales Letters</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Generate professional VSL scripts with visceral hooks, nested loops, sticky metaphors, 
          and guided visualization closes. All powered by Claude AI.
        </p>
      </div>

      {/* Main Form Card */}
      <Card className="animated-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Business Information
          </CardTitle>
          <CardDescription>
            Tell us about your product or service. The more details you provide, the better your script will be.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Product Name */}
          <div className="space-y-2">
            <Label htmlFor="productName">Product Name</Label>
            <Input
              id="productName"
              placeholder="e.g., Wealth Builder Pro, FitLife Academy"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              data-testid="input-product-name"
            />
          </div>

          {/* Business Description */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="businessDescription">Business Description</Label>
              <span className="text-xs text-muted-foreground">
                {businessDescription.length} / 50+ characters
              </span>
            </div>
            <Textarea
              id="businessDescription"
              placeholder="Describe your product/service, target audience, main problem you solve, unique mechanism, key benefits, pricing, and any guarantees. Be as detailed as possible..."
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
              className="min-h-[200px] resize-none"
              data-testid="input-business-description"
            />
            <p className="text-xs text-muted-foreground">
              Include: target audience, problem, solution, unique mechanism, benefits, pricing, guarantee
            </p>
          </div>

          {/* Script Options */}
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Script Length */}
            <div className="space-y-3">
              <Label>Script Length</Label>
              <div className="grid grid-cols-3 gap-2">
                {scriptLengthOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setScriptLength(option.value as ScriptLength)}
                    className={`flex flex-col items-center gap-1 p-3 rounded-md border transition-all hover-elevate ${
                      scriptLength === option.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:border-primary/50"
                    }`}
                    data-testid={`button-length-${option.value}`}
                  >
                    <span className="text-lg font-semibold">{option.value}</span>
                    <span className="text-xs text-muted-foreground">min</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Style */}
            <div className="space-y-3">
              <Label>Visual Style</Label>
              <Select value={visualStyle} onValueChange={(v) => setVisualStyle(v as VisualStyle)}>
                <SelectTrigger data-testid="select-visual-style">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {visualStyleOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center gap-2">
                        <option.icon className="h-4 w-4" />
                        <span>{option.label}</span>
                        <span className="text-muted-foreground">- {option.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Generate Button */}
          <Button
            onClick={onGenerate}
            disabled={!canGenerate || isGenerating}
            className="w-full h-12 text-base"
            data-testid="button-generate-elements"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Extracting VSL Elements...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                Extract VSL Elements
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Streaming Output */}
      {isGenerating && streamingText && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing your business...
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted rounded-lg p-4 font-mono text-sm max-h-64 overflow-y-auto whitespace-pre-wrap">
              {streamingText}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Features Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="hover-elevate">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold">V4 Framework</h3>
              <p className="text-sm text-muted-foreground">
                Visceral hooks, nested loops, sticky metaphors
              </p>
            </div>
          </CardContent>
        </Card>
        
        <Card className="hover-elevate">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Film className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold">Visual Storyboards</h3>
              <p className="text-sm text-muted-foreground">
                Scene-by-scene with shot types and timing
              </p>
            </div>
          </CardContent>
        </Card>
        
        <Card className="hover-elevate">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Camera className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold">AI Images</h3>
              <p className="text-sm text-muted-foreground">
                Generate visuals for every scene
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
