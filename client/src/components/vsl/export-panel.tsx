import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, FileJson, FileSpreadsheet, Image, Mic, Film, CheckCircle2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { VSLElements, CinematicElements, Script, CinematicScript, StoryboardSection, ExportFormat, ScriptFormat } from "@shared/schema";

type Elements = VSLElements | CinematicElements;
type AnyScript = Script | CinematicScript;

interface ExportPanelProps {
  productName: string;
  elements: Elements | null;
  script: AnyScript | null;
  storyboard: StoryboardSection[] | null;
  scriptFormat: ScriptFormat;
}

const exportOptions: { format: ExportFormat; label: string; description: string; icon: React.ElementType }[] = [
  { format: "json", label: "JSON", description: "Full project data", icon: FileJson },
  { format: "csv", label: "CSV", description: "Production spreadsheet", icon: FileSpreadsheet },
  { format: "image-prompts", label: "Image Prompts", description: "For manual generation", icon: Image },
  { format: "voice-script", label: "Voice Script", description: "With timing markers", icon: Mic },
  { format: "notch", label: "Notch Format", description: "Video tool export", icon: Film },
];

export function ExportPanel({
  productName,
  elements,
  script,
  storyboard,
  scriptFormat,
}: ExportPanelProps) {
  const { toast } = useToast();
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);
  const isVSL = scriptFormat === "vsl";

  if (!storyboard) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Download className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Storyboard Yet</h3>
            <p className="text-muted-foreground">
              Complete all previous steps to export your {isVSL ? "VSL" : "cinematic"} project.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const generateExport = (format: ExportFormat): string => {
    const project = {
      productName,
      scriptFormat,
      elements,
      script,
      storyboard,
      exportedAt: new Date().toISOString(),
    };

    switch (format) {
      case "json":
        return JSON.stringify(project, null, 2);
      
      case "csv":
        return generateCSV(storyboard);
      
      case "image-prompts":
        return generateImagePrompts(storyboard);
      
      case "voice-script":
        return generateVoiceScript(script, storyboard, scriptFormat);
      
      case "notch":
        return generateNotchFormat(storyboard);
      
      default:
        return "";
    }
  };

  const generateCSV = (storyboard: StoryboardSection[]): string => {
    const headers = ["Section", "Scene #", "Shot Type", "Camera", "Duration", "Dialog", "Visual Description", "Image Prompt"];
    const rows = storyboard.flatMap((section) =>
      section.scenes.map((scene) => [
        section.name,
        scene.sceneNumber.toString(),
        scene.shotType,
        scene.cameraMovement,
        scene.duration.toString(),
        `"${scene.dialog.replace(/"/g, '""')}"`,
        `"${scene.visualDescription.replace(/"/g, '""')}"`,
        `"${scene.imagePrompt.replace(/"/g, '""')}"`,
      ])
    );
    return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
  };

  const generateImagePrompts = (storyboard: StoryboardSection[]): string => {
    return storyboard
      .flatMap((section) =>
        section.scenes.map(
          (scene) =>
            `# ${section.name} - Scene ${scene.sceneNumber}\n${scene.imagePrompt}\n`
        )
      )
      .join("\n---\n\n");
  };

  const generateVoiceScript = (script: AnyScript | null, storyboard: StoryboardSection[], format: ScriptFormat): string => {
    if (!script) return "";
    
    const sections = format === "vsl" 
      ? [
          { key: "hook", label: "HOOK" },
          { key: "problemAgitation", label: "PROBLEM AGITATION" },
          { key: "solutionIntro", label: "SOLUTION INTRODUCTION" },
          { key: "mechanismExplanation", label: "MECHANISM" },
          { key: "benefitsStack", label: "BENEFITS" },
          { key: "socialProof", label: "SOCIAL PROOF" },
          { key: "offerStack", label: "OFFER" },
          { key: "guarantee", label: "GUARANTEE" },
          { key: "closeWithVisualization", label: "VISUALIZATION CLOSE" },
          { key: "urgencyClose", label: "URGENCY CLOSE" },
        ]
      : [
          { key: "stimulation", label: "STIMULATION (0-2s)" },
          { key: "captivation", label: "CAPTIVATION (2-6s)" },
          { key: "anticipation", label: "ANTICIPATION (6-40s)" },
          { key: "validation", label: "VALIDATION (40-50s)" },
          { key: "affectionRevelation", label: "AFFECTION + REVELATION (50-60s)" },
          { key: "impliedCuriosity", label: "IMPLIED CURIOSITY" },
        ];

    return sections
      .filter((s) => (script as any)[s.key])
      .map((s) => {
        const content = (script as any)[s.key];
        const sectionScenes = storyboard.find((st) => 
          st.name.toLowerCase().includes(s.key.toLowerCase()) ||
          s.label.toLowerCase().includes(st.name.toLowerCase())
        );
        const totalDuration = sectionScenes?.scenes.reduce((acc, scene) => acc + scene.duration, 0) || 0;
        
        return `=== ${s.label} [${totalDuration}s] ===\n\n${content}`;
      })
      .join("\n\n---\n\n");
  };

  const generateNotchFormat = (storyboard: StoryboardSection[]): string => {
    const notchData = {
      version: "1.0",
      scriptFormat,
      timeline: storyboard.flatMap((section, sectionIndex) => {
        let startTime = 0;
        return section.scenes.map((scene, sceneIndex) => {
          const entry = {
            id: scene.id,
            section: section.name,
            sceneIndex: sceneIndex + 1,
            startTime,
            duration: scene.duration,
            endTime: startTime + scene.duration,
            shotType: scene.shotType,
            camera: scene.cameraMovement,
            visual: scene.visualDescription,
            dialog: scene.dialog,
            imagePrompt: scene.imagePrompt,
          };
          startTime += scene.duration;
          return entry;
        });
      }),
    };
    return JSON.stringify(notchData, null, 2);
  };

  const handleExport = (format: ExportFormat) => {
    const content = generateExport(format);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const prefix = isVSL ? "vsl" : "cinematic";
    link.download = `${productName.replace(/\s+/g, "-").toLowerCase()}-${prefix}.${format === "json" || format === "notch" ? "json" : format === "csv" ? "csv" : "txt"}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    setExportedFormat(format);
    toast({
      title: "Export Complete",
      description: `Your ${format.toUpperCase()} file has been downloaded.`,
    });
  };

  const handleCopyToClipboard = async (format: ExportFormat) => {
    const content = generateExport(format);
    await navigator.clipboard.writeText(content);
    toast({
      title: "Copied to Clipboard",
      description: `${format.toUpperCase()} content has been copied.`,
    });
  };

  // Calculate benefits count safely
  const getBenefitsCount = (): number => {
    if (!elements) return 0;
    if ('benefits' in elements && Array.isArray(elements.benefits)) {
      return elements.benefits.length;
    }
    return 0;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <Badge variant="default" className="px-4 py-1">
          <CheckCircle2 className="mr-1 h-3 w-3" />
          {isVSL ? "VSL" : "Cinematic Film"} Complete
        </Badge>
        <h2 className="text-3xl font-bold tracking-tight">
          Export Your <span className="gradient-text">{isVSL ? "VSL" : "Cinematic"} Project</span>
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Download your complete {isVSL ? "VSL" : "cinematic"} package in various formats for production, 
          voiceover recording, or video editing software.
        </p>
      </div>

      {/* Project Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Project Summary</CardTitle>
          <CardDescription>Overview of your generated content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {storyboard.length}
              </div>
              <div className="text-sm text-muted-foreground">Sections</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {storyboard.reduce((acc, s) => acc + s.scenes.length, 0)}
              </div>
              <div className="text-sm text-muted-foreground">Scenes</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {isVSL 
                  ? Math.round(storyboard.reduce((acc, s) => acc + s.scenes.reduce((a, sc) => a + sc.duration, 0), 0) / 60)
                  : storyboard.reduce((acc, s) => acc + s.scenes.reduce((a, sc) => a + sc.duration, 0), 0)
                }
              </div>
              <div className="text-sm text-muted-foreground">{isVSL ? "Minutes" : "Seconds"}</div>
            </div>
            <div className="bg-muted rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {getBenefitsCount() || storyboard.length}
              </div>
              <div className="text-sm text-muted-foreground">{isVSL ? "Key Benefits" : "Story Beats"}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            Export Formats
          </CardTitle>
          <CardDescription>
            Choose a format based on your production needs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="json">
            <TabsList className="grid w-full grid-cols-5">
              {exportOptions.map((option) => (
                <TabsTrigger
                  key={option.format}
                  value={option.format}
                  className="flex-col gap-1 h-auto py-2"
                  data-testid={`tab-export-${option.format}`}
                >
                  <option.icon className="h-4 w-4" />
                  <span className="text-xs">{option.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {exportOptions.map((option) => (
              <TabsContent key={option.format} value={option.format} className="mt-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div>
                      <h3 className="font-semibold">{option.label} Export</h3>
                      <p className="text-sm text-muted-foreground">{option.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleCopyToClipboard(option.format)}
                        data-testid={`button-copy-${option.format}`}
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        Copy
                      </Button>
                      <Button
                        onClick={() => handleExport(option.format)}
                        data-testid={`button-download-${option.format}`}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Download
                      </Button>
                    </div>
                  </div>
                  
                  <ScrollArea className="h-64 rounded-lg border">
                    <pre className="p-4 text-sm font-mono">
                      {generateExport(option.format)}
                    </pre>
                  </ScrollArea>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
