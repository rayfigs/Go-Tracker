import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Clock, Film, Video, Camera, Users, Clapperboard, Megaphone, Palette, BookOpen, MapPin, RectangleHorizontal, RectangleVertical, Square } from "lucide-react";
import type { ScriptLength, VisualStyle, ScriptFormat, AspectRatio } from "@shared/schema";

interface BusinessInfoFormProps {
  productName: string;
  setProductName: (value: string) => void;
  clientId: string;
  setClientId: (value: string) => void;
  businessDescription: string;
  setBusinessDescription: (value: string) => void;
  location: string;
  setLocation: (value: string) => void;
  scriptLength: ScriptLength;
  setScriptLength: (value: ScriptLength) => void;
  visualStyle: VisualStyle;
  setVisualStyle: (value: VisualStyle) => void;
  aspectRatio: AspectRatio;
  setAspectRatio: (value: AspectRatio) => void;
  scriptFormat: ScriptFormat;
  setScriptFormat: (value: ScriptFormat) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  streamingText: string;
}

const vslLengthOptions = [
  { value: "5", label: "5 Min", description: "Quick pitch" },
  { value: "10", label: "10 Min", description: "Standard VSL" },
  { value: "30", label: "30 Min", description: "Long-form" },
];

const cinematicLengthOptions = [
  { value: "60", label: "60s", description: "Short film" },
  { value: "90", label: "90s", description: "Extended" },
];

const visualStyleOptions = [
  { value: "talking-head", label: "Talking Head", description: "Direct to camera", icon: Video },
  { value: "cinematic", label: "Cinematic", description: "Film-style shots", icon: Film },
  { value: "motion-graphics", label: "Motion Graphics", description: "Animated visuals", icon: Camera },
  { value: "ugc", label: "UGC Style", description: "User-generated", icon: Users },
  { value: "realistic-film", label: "35mm Film", description: "Realistic photography", icon: Film },
  { value: "oil-painting", label: "Oil Painting", description: "Artistic brushstrokes", icon: Palette },
  { value: "stop-motion", label: "Stop Motion", description: "Handcrafted animation", icon: Clapperboard },
  { value: "comic-book", label: "Comic Book", description: "90s comic art", icon: BookOpen },
  { value: "storybook", label: "Storybook", description: "Illustrated narrative", icon: BookOpen },
];

const aspectRatioOptions = [
  { value: "landscape", label: "Landscape", description: "16:9", icon: RectangleHorizontal },
  { value: "portrait", label: "Portrait", description: "9:16", icon: RectangleVertical },
  { value: "square", label: "Square", description: "1:1", icon: Square },
];

export function BusinessInfoForm({
  productName,
  setProductName,
  clientId,
  setClientId,
  businessDescription,
  setBusinessDescription,
  location,
  setLocation,
  scriptLength,
  setScriptLength,
  visualStyle,
  setVisualStyle,
  aspectRatio,
  setAspectRatio,
  scriptFormat,
  setScriptFormat,
  onGenerate,
  isGenerating,
  streamingText,
}: BusinessInfoFormProps) {
  const canGenerate = productName.trim().length > 0 && businessDescription.trim().length >= 20;
  const isVSL = scriptFormat === "vsl";
  const lengthOptions = isVSL ? vslLengthOptions : cinematicLengthOptions;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Section */}
      <div className="text-center space-y-4 py-8">
        <Badge variant="secondary" className="px-4 py-1">
          AI-Powered Script Generation
        </Badge>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Create {isVSL ? "V4-Caliber" : "High-Retention"} <span className="gradient-text">{isVSL ? "Video Sales Letters" : "Cinematic Films"}</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          {isVSL 
            ? "Generate professional VSL scripts with visceral hooks, nested loops, sticky metaphors, and guided visualization closes."
            : "Generate cinematic scripts with pattern interrupts, micro-turns every 5-7 seconds, and emotional payoffs that leave viewers changed."
          }
        </p>
      </div>

      {/* Format Selector */}
      <div className="flex justify-center gap-4">
        <Button
          variant={isVSL ? "default" : "outline"}
          size="lg"
          onClick={() => {
            setScriptFormat("vsl");
            setScriptLength("10");
          }}
          className="gap-2"
          data-testid="button-format-vsl"
        >
          <Megaphone className="h-5 w-5" />
          VSL Format
        </Button>
        <Button
          variant={!isVSL ? "default" : "outline"}
          size="lg"
          onClick={() => {
            setScriptFormat("cinematic");
            setScriptLength("60");
          }}
          className="gap-2"
          data-testid="button-format-cinematic"
        >
          <Clapperboard className="h-5 w-5" />
          Cinematic Format
        </Button>
      </div>

      {/* Main Form Card */}
      <Card className="animated-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            {isVSL ? "Business Information" : "Story Concept"}
          </CardTitle>
          <CardDescription>
            {isVSL 
              ? "Tell us about your product or service. The more details you provide, the better your script will be."
              : "Describe your story concept, character, setting, and emotional core. Think cinematically."
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Product/Project Name */}
          <div className="space-y-2">
            <Label htmlFor="productName">{isVSL ? "Product Name" : "Project Title"}</Label>
            <Input
              id="productName"
              placeholder={isVSL 
                ? "e.g., Wealth Builder Pro, FitLife Academy" 
                : "e.g., The Last Algorithm, Midnight Hustle"
              }
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              data-testid="input-product-name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="clientId">Client ID (Optional)</Label>
            <Input
              id="clientId"
              placeholder="Supabase client_id for brand kit lookup"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              data-testid="input-client-id"
            />
            <p className="text-xs text-muted-foreground">
              Link a Supabase client record to pull brand colors, tone, and compliance guidance into scripts and image prompts
            </p>
          </div>

          {/* Location for real-world grounding */}
          <div className="space-y-2">
            <Label htmlFor="location" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Location (Optional)
            </Label>
            <Input
              id="location"
              placeholder="e.g., 343 W 4th St, Williamsport, PA 17701"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              data-testid="input-location"
            />
            <p className="text-xs text-muted-foreground">
              Add a real address to ground your visuals in actual locations and scenery
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="businessDescription">{isVSL ? "Business Description" : "Story Concept"}</Label>
              <span className="text-xs text-muted-foreground">
                {businessDescription.length} / 20+ characters
              </span>
            </div>
            <Textarea
              id="businessDescription"
              placeholder={isVSL 
                ? "Describe your product/service, target audience, main problem you solve, unique mechanism, key benefits, pricing, and any guarantees. Be as detailed as possible..."
                : "Describe your story: Who is the main character? What do they want? What do they fear? What's the setting? What's the emotional core? What transformation happens? Include any brand/offer if this is commercial..."
              }
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
              className="min-h-[200px] resize-none"
              data-testid="input-business-description"
            />
            <p className="text-xs text-muted-foreground">
              {isVSL 
                ? "Include: target audience, problem, solution, unique mechanism, benefits, pricing, guarantee"
                : "Include: character, desire, fear, setting, emotion, transformation. For commercial: add offer & CTA"
              }
            </p>
          </div>

          {/* Script Options */}
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Script Length */}
            <div className="space-y-3">
              <Label>{isVSL ? "Script Length" : "Duration"}</Label>
              <div className={`grid gap-2 ${lengthOptions.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {lengthOptions.map((option) => (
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
                    <span className="text-lg font-semibold">{option.label}</span>
                    <span className="text-xs text-muted-foreground">{option.description}</span>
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

          {/* Aspect Ratio for storyboard images */}
          <div className="space-y-3">
            <Label>Image Aspect Ratio</Label>
            <div className="grid gap-2 grid-cols-3">
              {aspectRatioOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setAspectRatio(option.value as AspectRatio)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-md border transition-all hover-elevate ${
                    aspectRatio === option.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50"
                  }`}
                  data-testid={`button-aspect-${option.value}`}
                >
                  <option.icon className="h-5 w-5" />
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-xs text-muted-foreground">{option.description}</span>
                </button>
              ))}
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
                {isVSL ? "Extracting VSL Elements..." : "Discovering Story..."}
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                {isVSL ? "Extract VSL Elements" : "Discover Story"}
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
              {isVSL ? "Analyzing your business..." : "Extracting story elements..."}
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
              <h3 className="font-semibold">{isVSL ? "V4 Framework" : "Retention Engine"}</h3>
              <p className="text-sm text-muted-foreground">
                {isVSL 
                  ? "Visceral hooks, nested loops, sticky metaphors"
                  : "Pattern interrupts, micro-turns, emotional payoffs"
                }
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
                {isVSL 
                  ? "Scene-by-scene with shot types and timing"
                  : "12-panel cinematic storyboard sheets"
                }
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
