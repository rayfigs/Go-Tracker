import { useState } from "react";
import { BusinessInfoForm } from "@/components/vsl/business-info-form";
import { ScriptViewer } from "@/components/vsl/script-viewer";
import { StoryboardViewer } from "@/components/vsl/storyboard-viewer";
import { ExportPanel } from "@/components/vsl/export-panel";
import { SettingsDialog } from "@/components/vsl/settings-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, Video, FileText, Layout, Download, Sparkles, Clapperboard } from "lucide-react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useToast } from "@/hooks/use-toast";
import type { VSLElements, CinematicElements, Script, CinematicScript, StoryboardSection, ScriptLength, VisualStyle, ScriptFormat, Settings as SettingsType } from "@shared/schema";

type Elements = VSLElements | CinematicElements;
type AnyScript = Script | CinematicScript;

export default function Home() {
  const { toast } = useToast();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useLocalStorage<SettingsType>("vsl-settings", {
    imageProvider: "fal",
  });
  
  const [productName, setProductName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [scriptLength, setScriptLength] = useState<ScriptLength>("10");
  const [visualStyle, setVisualStyle] = useState<VisualStyle>("cinematic");
  const [scriptFormat, setScriptFormat] = useState<ScriptFormat>("vsl");
  
  const [elements, setElements] = useState<Elements | null>(null);
  const [script, setScript] = useState<AnyScript | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardSection[] | null>(null);
  
  const [isGeneratingElements, setIsGeneratingElements] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  
  const [activeTab, setActiveTab] = useState("input");
  const [streamingText, setStreamingText] = useState("");

  const handleGenerateElements = async () => {
    if (!businessDescription || !productName) return;
    
    setIsGeneratingElements(true);
    setElements(null);
    setScript(null);
    setStoryboard(null);
    setStreamingText("");
    
    try {
      const response = await fetch("/api/vsl/elements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessDescription, productName, scriptFormat }),
      });
      
      if (!response.ok) throw new Error("Failed to generate elements");
      
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = "";
      let hasError = false;
      
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullText += data.content;
                setStreamingText(fullText);
              }
              if (data.elements) {
                setElements(data.elements);
                setActiveTab("script");
              }
              if (data.error) {
                hasError = true;
                toast({
                  title: "Error",
                  description: data.error,
                  variant: "destructive",
                });
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
      
      if (!hasError && !elements) {
        // Elements should have been set by now
      }
    } catch (error) {
      console.error("Error generating elements:", error);
      toast({
        title: "Error",
        description: "Failed to generate elements. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingElements(false);
    }
  };

  const handleGenerateScript = async () => {
    if (!elements) return;
    
    setIsGeneratingScript(true);
    setScript(null);
    setStoryboard(null);
    setStreamingText("");
    
    try {
      const response = await fetch("/api/vsl/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ elements, scriptLength, productName, scriptFormat }),
      });
      
      if (!response.ok) throw new Error("Failed to generate script");
      
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = "";
      
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullText += data.content;
                setStreamingText(fullText);
              }
              if (data.script) {
                setScript(data.script);
                setActiveTab("storyboard");
              }
              if (data.error) {
                toast({
                  title: "Error",
                  description: data.error,
                  variant: "destructive",
                });
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error("Error generating script:", error);
      toast({
        title: "Error",
        description: "Failed to generate script. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!script) return;
    
    setIsGeneratingStoryboard(true);
    setStoryboard(null);
    setStreamingText("");
    
    try {
      const response = await fetch("/api/vsl/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script, visualStyle, productName, scriptFormat }),
      });
      
      if (!response.ok) throw new Error("Failed to generate storyboard");
      
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = "";
      
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                fullText += data.content;
                setStreamingText(fullText);
              }
              if (data.storyboard) {
                setStoryboard(data.storyboard);
                setActiveTab("export");
              }
              if (data.error) {
                toast({
                  title: "Error",
                  description: data.error,
                  variant: "destructive",
                });
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error("Error generating storyboard:", error);
      toast({
        title: "Error",
        description: "Failed to generate storyboard. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const isVSL = scriptFormat === "vsl";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              {isVSL ? (
                <Video className="h-5 w-5 text-primary-foreground" />
              ) : (
                <Clapperboard className="h-5 w-5 text-primary-foreground" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">
                {isVSL ? "VSL Generator" : "Cinematic Script Generator"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {isVSL ? "AI-Powered Video Sales Letters" : "High-Retention Cinematic Films"}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
              data-testid="button-settings"
            >
              <Settings className="h-5 w-5" />
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-4 h-12">
            <TabsTrigger value="input" className="gap-2" data-testid="tab-input">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Input</span>
            </TabsTrigger>
            <TabsTrigger 
              value="script" 
              className="gap-2" 
              disabled={!elements}
              data-testid="tab-script"
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Script</span>
            </TabsTrigger>
            <TabsTrigger 
              value="storyboard" 
              className="gap-2" 
              disabled={!script}
              data-testid="tab-storyboard"
            >
              <Layout className="h-4 w-4" />
              <span className="hidden sm:inline">Storyboard</span>
            </TabsTrigger>
            <TabsTrigger 
              value="export" 
              className="gap-2" 
              disabled={!storyboard}
              data-testid="tab-export"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="input" className="space-y-6">
            <BusinessInfoForm
              productName={productName}
              setProductName={setProductName}
              businessDescription={businessDescription}
              setBusinessDescription={setBusinessDescription}
              scriptLength={scriptLength}
              setScriptLength={setScriptLength}
              visualStyle={visualStyle}
              setVisualStyle={setVisualStyle}
              scriptFormat={scriptFormat}
              setScriptFormat={setScriptFormat}
              onGenerate={handleGenerateElements}
              isGenerating={isGeneratingElements}
              streamingText={streamingText}
            />
          </TabsContent>

          <TabsContent value="script" className="space-y-6">
            <ScriptViewer
              elements={elements}
              script={script}
              scriptLength={scriptLength}
              scriptFormat={scriptFormat}
              onGenerateScript={handleGenerateScript}
              isGenerating={isGeneratingScript}
              streamingText={streamingText}
            />
          </TabsContent>

          <TabsContent value="storyboard" className="space-y-6">
            <StoryboardViewer
              script={script}
              storyboard={storyboard}
              visualStyle={visualStyle}
              scriptFormat={scriptFormat}
              onGenerateStoryboard={handleGenerateStoryboard}
              isGenerating={isGeneratingStoryboard}
              streamingText={streamingText}
              settings={settings}
            />
          </TabsContent>

          <TabsContent value="export" className="space-y-6">
            <ExportPanel
              productName={productName}
              elements={elements}
              script={script}
              storyboard={storyboard}
              scriptFormat={scriptFormat}
            />
          </TabsContent>
        </Tabs>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSettingsChange={setSettings}
      />

      {/* Footer */}
      <footer className="border-t py-6 mt-16">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>
            {isVSL 
              ? "Built with Claude AI for V4-caliber video sales letter scripts"
              : "Built with Claude AI for high-retention cinematic films"
            }
          </p>
        </div>
      </footer>
    </div>
  );
}
