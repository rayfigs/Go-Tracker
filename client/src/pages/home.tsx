import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { BusinessInfoForm } from "@/components/vsl/business-info-form";
import { ScriptViewer } from "@/components/vsl/script-viewer";
import { StoryboardViewer } from "@/components/vsl/storyboard-viewer";
import { ExportPanel } from "@/components/vsl/export-panel";
import { ReferenceImages } from "@/components/vsl/reference-images";
import { TextLayerEditor } from "@/components/vsl/text-layer-editor";
import { AnimaticPanel } from "@/components/vsl/animatic-panel";
import { PipelineDashboard } from "@/components/vsl/pipeline-dashboard";
import type { TextOverlay, ReferenceImage, ImageFraming } from "@shared/schema";
import { SettingsDialog } from "@/components/vsl/settings-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Settings, Video, FileText, Layout, Download, Sparkles, Clapperboard, Save, FolderOpen, Trash2, Plus, Clock, Type, Workflow, LogOut } from "lucide-react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient, API_BASE, buildHeaders } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { VSLElements, CinematicElements, StoryfindingElements, Script, CinematicScript, StoryboardSection, ScriptLength, VisualStyle, ScriptFormat, AspectRatio, Settings as SettingsType, Project, ImageVersion } from "@shared/schema";

type Elements = VSLElements | CinematicElements | StoryfindingElements;
type AnyScript = Script | CinematicScript;

export default function Home() {
  const { toast } = useToast();
  const { signOut, isAuthenticated, authEnabled, user } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  
  const [settings, setSettings] = useLocalStorage<SettingsType>("vsl-settings", {
    imageProvider: "fal",
    videoProvider: "runway",
  });
  
  const [productName, setProductName] = useState("");
  const [clientId, setClientId] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [location, setLocation] = useState("");
  const [scriptLength, setScriptLength] = useState<ScriptLength>("10");
  const [visualStyle, setVisualStyle] = useState<VisualStyle>("cinematic");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("landscape");
  const [scriptFormat, setScriptFormat] = useState<ScriptFormat>("vsl");
  
  const [elements, setElements] = useState<Elements | null>(null);
  const [script, setScript] = useState<AnyScript | null>(null);
  const [storyboard, setStoryboard] = useState<StoryboardSection[] | null>(null);
  
  const [isGeneratingElements, setIsGeneratingElements] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  
  const [activeTab, setActiveTab] = useState("input");
  const [streamingText, setStreamingText] = useState("");

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch reference images for current project
  const { data: referenceImages = [] } = useQuery<ReferenceImage[]>({
    queryKey: ["/api/projects", currentProjectId, "reference-images"],
    queryFn: async () => {
      if (!currentProjectId) return [];
      const response = await fetch(`/api/projects/${currentProjectId}/reference-images`);
      if (!response.ok) throw new Error("Failed to fetch reference images");
      return response.json();
    },
    enabled: !!currentProjectId,
  });

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (data: { name: string }) => {
      const response = await apiRequest("POST", "/api/projects", {
        name: data.name,
        productName,
        clientId: clientId || null,
        businessDescription,
        location,
        scriptFormat,
        scriptLength,
        visualStyle,
        aspectRatio,
        elements,
        script,
        storyboard,
      });
      return response.json();
    },
    onSuccess: (project: Project) => {
      setCurrentProjectId(project.id);
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setSaveDialogOpen(false);
      setProjectName("");
      toast({
        title: "Project Saved",
        description: `"${project.name}" has been saved successfully.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PATCH", `/api/projects/${id}`, {
        productName,
        clientId: clientId || null,
        businessDescription,
        location,
        scriptFormat,
        scriptLength,
        visualStyle,
        aspectRatio,
        elements,
        script,
        storyboard,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Project Updated",
        description: "Your changes have been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Project Deleted",
        description: "The project has been deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Load project
  const handleLoadProject = (project: Project) => {
    setCurrentProjectId(project.id);
    setProductName(project.productName);
    setClientId(((project as any).clientId as string) || "");
    setBusinessDescription(project.businessDescription);
    setLocation((project as any).location || "");
    setScriptFormat(project.scriptFormat as ScriptFormat);
    setScriptLength(project.scriptLength as ScriptLength);
    setVisualStyle(project.visualStyle as VisualStyle);
    setAspectRatio(((project as any).aspectRatio as AspectRatio) || "landscape");
    setElements(project.elements as Elements | null);
    setScript(project.script as AnyScript | null);
    setStoryboard(project.storyboard as StoryboardSection[] | null);
    setProjectsOpen(false);
    
    // Navigate to appropriate tab based on project state
    if (project.storyboard) {
      setActiveTab("export");
    } else if (project.script) {
      setActiveTab("storyboard");
    } else if (project.elements) {
      setActiveTab("script");
    } else {
      setActiveTab("input");
    }
    
    toast({
      title: "Project Loaded",
      description: `Loaded "${project.name}".`,
    });
  };

  // Save current project
  const handleSaveProject = () => {
    if (currentProjectId) {
      updateProjectMutation.mutate(currentProjectId);
    } else {
      setSaveDialogOpen(true);
    }
  };

  // New project
  const handleNewProject = () => {
    setCurrentProjectId(null);
    setProductName("");
    setClientId("");
    setBusinessDescription("");
    setScriptFormat("vsl");
    setScriptLength("10");
    setVisualStyle("cinematic");
    setElements(null);
    setScript(null);
    setStoryboard(null);
    setActiveTab("input");
    setProjectsOpen(false);
  };

  const handleGenerateElements = async () => {
    if (!businessDescription || !productName) return;
    
    setIsGeneratingElements(true);
    setElements(null);
    setScript(null);
    setStoryboard(null);
    setStreamingText("");
    
    try {
      const response = await fetch(`${API_BASE}/api/vsl/elements`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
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
      const response = await fetch(`${API_BASE}/api/vsl/script`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ elements, scriptLength, productName, scriptFormat, clientId: clientId || undefined }),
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
    setStoryboard([]);
    setStreamingText("Generating storyboard sections in parallel...");
    
    try {
      // Define the correct order for Hype Jet 8.2 cinematic sections
      const cinematicSectionOrder = [
        'stimulation',      // 1. Pattern interrupt (0-2s)
        'captivation',      // 2. Curiosity + stakes (2-6s)
        'anticipation',     // 3. Escalation with micro-turns (6-70%)
        'validation',       // 4. Payoff/reveal (70-83%)
        'affectionRevelation', // 5. Emotional imprint (83-100%)
        'impliedCuriosity', // 6. Optional future hook
      ];
      
      // Get script sections to generate storyboards for
      const scriptEntries = Object.entries(script as Record<string, string>);
      
      // Sort entries by the correct order for cinematic format
      const sortedEntries = scriptFormat === 'cinematic' 
        ? scriptEntries.sort((a, b) => {
            const indexA = cinematicSectionOrder.indexOf(a[0]);
            const indexB = cinematicSectionOrder.indexOf(b[0]);
            // Put unknown sections at the end
            return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
          })
        : scriptEntries;
      
      const sectionData = sortedEntries.map(([key, content], index) => ({
        sectionName: key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()).trim(),
        sectionContent: content,
        sectionIndex: index,
      }));

      // Track which sections are being generated
      const pendingSections = new Set(sectionData.map((_, i) => i));
      const completedSections: (StoryboardSection | null)[] = new Array(sectionData.length).fill(null);

      // Generate all sections in parallel
      const generateSection = async (section: typeof sectionData[0]) => {
        try {
          const response = await fetch(`${API_BASE}/api/vsl/storyboard-section`, {
            method: "POST",
            headers: await buildHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({
              ...section,
              visualStyle,
              productName,
              scriptFormat,
              scriptLength,
              totalSections: sectionData.length,
              location,
              aspectRatio,
              // Pass the full script so each section knows the complete narrative arc
              fullScript: sortedEntries.map(([key, content]) => ({
                sectionName: key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()).trim(),
                content,
              })),
              clientId: clientId || undefined,
            }),
          });

          if (!response.ok) throw new Error("Failed to generate section");
          
          const data = await response.json();
          if (data.section) {
            completedSections[section.sectionIndex] = data.section;
            pendingSections.delete(section.sectionIndex);
            
            // Update storyboard with all completed sections in order
            const orderedSections = completedSections.filter((s): s is StoryboardSection => s !== null);
            setStoryboard([...orderedSections]);
            setStreamingText(`Generated ${orderedSections.length}/${sectionData.length} sections...`);
            
            toast({
              title: `Section Ready`,
              description: `${data.section.name} has been generated.`,
            });
          }
        } catch (error) {
          console.error(`Error generating section ${section.sectionName}:`, error);
          pendingSections.delete(section.sectionIndex);
        }
      };

      // Start all section generations in parallel
      await Promise.all(sectionData.map(generateSection));

      // Final update with all completed sections
      const finalSections = completedSections.filter((s): s is StoryboardSection => s !== null);
      
      // Recalculate global scene numbers across all sections
      let globalSceneNumber = 1;
      const sectionsWithGlobalNumbers = finalSections.map(section => ({
        ...section,
        scenes: section.scenes.map(scene => ({
          ...scene,
          sceneNumber: globalSceneNumber++,
        })),
      }));
      
      setStoryboard(sectionsWithGlobalNumbers);
      
      if (finalSections.length > 0) {
        toast({
          title: "Storyboard Complete",
          description: `Generated ${finalSections.length} sections successfully.`,
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to generate any storyboard sections.",
          variant: "destructive",
        });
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
      setStreamingText("");
    }
  };

  // Unified story generation — single call produces StoryboardSection[] directly
  const handleGenerateStory = async () => {
    if (!elements) return;

    setIsGeneratingStoryboard(true);
    setStoryboard([]);
    const startTime = Date.now();
    let charCount = 0;
    const updateProgress = (chars: number) => {
      charCount = chars;
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setStreamingText(`⏱ ${elapsed}s elapsed · ~${(chars / 1024).toFixed(1)}KB received\n\nClaude is writing your complete storyboard with scenes, shots, dialog, and image prompts.\nThis typically takes 60-90 seconds for a full story.`);
    };
    updateProgress(0);
    const progressInterval = setInterval(() => updateProgress(charCount), 1000);

    try {
      const response = await fetch(`${API_BASE}/api/vsl/story`, {
        method: "POST",
        headers: await buildHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          elements,
          scriptLength,
          productName,
          scriptFormat,
          visualStyle,
          aspectRatio,
          location,
          businessDescription,
          clientId: clientId || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate story");
      }

      // Read SSE stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";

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

                if (data.content) {
                  fullText += data.content;
                  updateProgress(fullText.length);
                } else if (data.storyboard) {
                  setStoryboard(data.storyboard);
                  toast({
                    title: "Story Complete",
                    description: `Generated ${data.storyboard.length} sections with ${data.storyboard.reduce((sum: number, s: any) => sum + s.scenes.length, 0)} scenes.`,
                  });
                } else if (data.error) {
                  toast({
                    title: "Error",
                    description: data.error,
                    variant: "destructive",
                  });
                }
              } catch {}
            }
          }
        }
      }
    } catch (error) {
      console.error("Error generating story:", error);
      toast({
        title: "Error",
        description: "Failed to generate story. Please try again.",
        variant: "destructive",
      });
    } finally {
      clearInterval(progressInterval);
      setIsGeneratingStoryboard(false);
      setStreamingText("");
    }
  };

  const isVSL = scriptFormat === "vsl";
  const hasUnsavedChanges = productName || businessDescription || elements || script || storyboard;

  // Sequential save queue to persist images one at a time without race conditions
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Queue a storyboard save - each save captures the exact storyboard state at call time
  const queueStoryboardSave = useCallback((storyboardToSave: StoryboardSection[], projectId: string) => {
    // Chain the save onto the queue, capturing the specific storyboard state
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        await apiRequest("PATCH", `/api/projects/${projectId}`, {
          storyboard: storyboardToSave,
        });
        // Note: Not invalidating cache here to avoid UI flicker during bulk generation
        // The local storyboard state is authoritative; cache will sync on next manual save
      } catch (error) {
        console.error("Failed to auto-save storyboard:", error);
        // Silent failure is acceptable for auto-save - user can manually save
      }
    });
  }, []);

  // Handler for when an image is generated for a scene
  // Stores images in aspect ratio-specific overrides when not in landscape mode
  // Also persists image version to imageHistory for review/rollback
  // Auto-saves to database sequentially to handle bulk generation
  // Uses functional setState to avoid stale closure issues during bulk generation
  const handleSceneImageGenerated = (sceneId: string, imageUrl: string, imageAspectRatio: AspectRatio, version?: ImageVersion) => {
    // Use functional update to get the latest storyboard state
    setStoryboard((prevStoryboard) => {
      if (!prevStoryboard) return prevStoryboard;

      // Update the storyboard state with the new image URL and version history
      const updatedStoryboard = prevStoryboard.map((section) => ({
        ...section,
        scenes: section.scenes.map((scene) => {
          if (scene.id !== sceneId) return scene;

          // Build updated scene with image URL
          let updatedScene = { ...scene };

          // For landscape (default), update the base imageUrl
          // For portrait/square, update the imageUrlOverrides
          if (imageAspectRatio === "landscape") {
            updatedScene.imageUrl = imageUrl;
          } else {
            const currentOverrides = scene.imageUrlOverrides || {};
            updatedScene.imageUrlOverrides = {
              ...currentOverrides,
              [imageAspectRatio]: imageUrl,
            };
          }

          // Persist version to imageHistory if provided
          if (version) {
            const existingHistory = scene.imageHistory || [];
            // Check if this version already exists (by id)
            const versionExists = existingHistory.some(v => v.id === version.id);

            if (versionExists) {
              // Update existing version's isSelected status
              updatedScene.imageHistory = existingHistory.map(v => ({
                ...v,
                isSelected: v.id === version.id,
              }));
            } else {
              // Add new version and mark others as not selected
              updatedScene.imageHistory = [
                ...existingHistory.map(v => ({ ...v, isSelected: false })),
                { ...version, isSelected: true },
              ];
            }
          }

          return updatedScene;
        }),
      }));

      // Queue auto-save if project exists (sequential to prevent race conditions)
      if (currentProjectId) {
        queueStoryboardSave(updatedStoryboard, currentProjectId);
      }

      return updatedStoryboard;
    });
  };

  // Handler for when a shot-level image is generated
  const handleShotImageGenerated = (sceneId: string, shotId: string, imageUrl: string, imageAspectRatio: AspectRatio, version?: import("@shared/schema").ImageVersion) => {
    setStoryboard((prevStoryboard) => {
      if (!prevStoryboard) return prevStoryboard;

      const updatedStoryboard = prevStoryboard.map((section) => ({
        ...section,
        scenes: section.scenes.map((scene) => {
          if (scene.id !== sceneId || !scene.shots) return scene;

          return {
            ...scene,
            shots: scene.shots.map((shot) => {
              if (shot.id !== shotId) return shot;

              const updatedShot = imageAspectRatio === "landscape"
                ? { ...shot, imageUrl }
                : {
                    ...shot,
                    imageUrlOverrides: {
                      ...shot.imageUrlOverrides,
                      [imageAspectRatio]: imageUrl,
                    },
                  };

              // Append version to shot's imageHistory
              if (version) {
                const existingHistory = (shot.imageHistory || []).map(v => ({ ...v, isSelected: false }));
                updatedShot.imageHistory = [...existingHistory, { ...version, isSelected: true }];
              }

              return updatedShot;
            }),
          };
        }),
      }));

      if (currentProjectId) {
        queueStoryboardSave(updatedStoryboard, currentProjectId);
      }

      return updatedStoryboard;
    });
  };

  // Handler for editing a shot's image prompt
  const handleShotPromptEdit = (sceneId: string, shotId: string, newPrompt: string) => {
    setStoryboard((prevStoryboard) => {
      if (!prevStoryboard) return prevStoryboard;

      const updatedStoryboard = prevStoryboard.map((section) => ({
        ...section,
        scenes: section.scenes.map((scene) => {
          if (scene.id !== sceneId || !scene.shots) return scene;

          return {
            ...scene,
            shots: scene.shots.map((shot) => {
              if (shot.id !== shotId) return shot;
              return { ...shot, imagePrompt: newPrompt };
            }),
          };
        }),
      }));

      if (currentProjectId) {
        queueStoryboardSave(updatedStoryboard, currentProjectId);
      }

      return updatedStoryboard;
    });
  };

  // Handler for when a video is generated for a scene
  // Stores videos in aspect ratio-specific overrides when not in landscape mode
  const handleSceneVideoGenerated = (sceneId: string, videoUrl: string, videoAspectRatio: AspectRatio) => {
    setStoryboard((prevStoryboard) => {
      if (!prevStoryboard) return prevStoryboard;

      const updatedStoryboard = prevStoryboard.map((section) => ({
        ...section,
        scenes: section.scenes.map((scene) => {
          if (scene.id !== sceneId) return scene;

          // For landscape (default), update the base videoUrl
          // For portrait/square, update the videoUrlOverrides
          if (videoAspectRatio === "landscape") {
            return { ...scene, videoUrl };
          } else {
            const currentOverrides = scene.videoUrlOverrides || {};
            return {
              ...scene,
              videoUrlOverrides: {
                ...currentOverrides,
                [videoAspectRatio]: videoUrl,
              },
            };
          }
        }),
      }));

      // Queue auto-save if project exists
      if (currentProjectId) {
        queueStoryboardSave(updatedStoryboard, currentProjectId);
      }

      return updatedStoryboard;
    });
  };

  // Handler for when a scene prompt is edited
  // If isOverride is true and aspectRatio is provided, save as aspect ratio-specific override
  const handleScenePromptEdit = (sceneId: string, newPrompt: string, isOverride?: boolean, overrideAspectRatio?: AspectRatio) => {
    if (!storyboard) return;
    
    const updatedStoryboard = storyboard.map((section) => ({
      ...section,
      scenes: section.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        
        if (isOverride && overrideAspectRatio) {
          // Save as aspect ratio-specific override
          const currentOverrides = scene.imagePromptOverrides || {};
          return {
            ...scene,
            imagePromptOverrides: {
              ...currentOverrides,
              [overrideAspectRatio]: newPrompt,
            },
          };
        } else {
          // Update the base prompt (landscape is the default)
          return { ...scene, imagePrompt: newPrompt };
        }
      }),
    }));
    setStoryboard(updatedStoryboard);
  };

  // Handler for updating text overlays on a scene
  const handleSceneTextOverlaysUpdate = (sceneId: string, textOverlays: TextOverlay[]) => {
    if (!storyboard) return;
    
    const updatedStoryboard = storyboard.map((section) => ({
      ...section,
      scenes: section.scenes.map((scene) =>
        scene.id === sceneId ? { ...scene, textOverlays } : scene
      ),
    }));
    setStoryboard(updatedStoryboard);
  };

  // Handler for when scene framing is changed
  const handleSceneFramingChange = (sceneId: string, framing: ImageFraming) => {
    if (!storyboard) return;
    
    const updatedStoryboard = storyboard.map((section) => ({
      ...section,
      scenes: section.scenes.map((scene) =>
        scene.id === sceneId ? { ...scene, imageFraming: framing } : scene
      ),
    }));
    setStoryboard(updatedStoryboard);
  };

  const handleSceneVoiceGenerated = (sceneId: string, voiceUrl: string) => {
    setStoryboard((prevStoryboard) => {
      if (!prevStoryboard) return prevStoryboard;
      
      const updatedStoryboard = prevStoryboard.map((section) => ({
        ...section,
        scenes: section.scenes.map((scene) =>
          scene.id === sceneId ? { ...scene, voiceUrl } : scene
        ),
      }));
      
      if (currentProjectId) {
        queueStoryboardSave(updatedStoryboard, currentProjectId);
      }
      
      return updatedStoryboard;
    });
  };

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
            {/* Projects Dialog */}
            <Dialog open={projectsOpen} onOpenChange={setProjectsOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-projects">
                  <FolderOpen className="mr-2 h-4 w-4" />
                  Projects
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Your Projects</DialogTitle>
                  <DialogDescription>
                    Load a saved project or start a new one
                  </DialogDescription>
                </DialogHeader>
                <div className="flex justify-end mb-4">
                  <Button onClick={handleNewProject} size="sm" data-testid="button-new-project">
                    <Plus className="mr-2 h-4 w-4" />
                    New Project
                  </Button>
                </div>
                <ScrollArea className="h-[400px]">
                  {projectsLoading ? (
                    <div className="text-center py-8 text-muted-foreground">Loading projects...</div>
                  ) : projects.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No saved projects yet. Create your first script and save it!
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {projects.map((project) => (
                        <Card 
                          key={project.id} 
                          className={`hover-elevate cursor-pointer ${currentProjectId === project.id ? "border-primary" : ""}`}
                          onClick={() => handleLoadProject(project)}
                          data-testid={`card-project-${project.id}`}
                        >
                          <CardHeader className="py-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <CardTitle className="text-base truncate">{project.name}</CardTitle>
                                <CardDescription className="text-xs truncate">
                                  {project.productName} - {project.scriptFormat === "vsl" ? "VSL" : "Cinematic"}
                                </CardDescription>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {new Date(project.updatedAt).toLocaleDateString()}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm("Are you sure you want to delete this project?")) {
                                      deleteProjectMutation.mutate(project.id);
                                    }
                                  }}
                                  data-testid={`button-delete-${project.id}`}
                                >
                                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                                </Button>
                              </div>
                            </div>
                          </CardHeader>
                        </Card>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </DialogContent>
            </Dialog>

            {/* Save Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveProject}
              disabled={!hasUnsavedChanges || createProjectMutation.isPending || updateProjectMutation.isPending}
              data-testid="button-save"
            >
              <Save className="mr-2 h-4 w-4" />
              {currentProjectId ? "Save" : "Save As"}
            </Button>

            {/* Save Dialog for new projects */}
            <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Save Project</DialogTitle>
                  <DialogDescription>
                    Enter a name for your project
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Label htmlFor="project-name">Project Name</Label>
                  <Input
                    id="project-name"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="My VSL Project"
                    data-testid="input-project-name"
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={() => createProjectMutation.mutate({ name: projectName || `${productName} Project` })}
                    disabled={createProjectMutation.isPending}
                    data-testid="button-save-confirm"
                  >
                    Save Project
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
              data-testid="button-settings"
            >
              <Settings className="h-5 w-5" />
            </Button>
            <ThemeToggle />
            {authEnabled && isAuthenticated && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => signOut()}
                title={user?.email ? `Sign out (${user.email})` : "Sign out"}
              >
                <LogOut className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="grid w-full max-w-3xl mx-auto grid-cols-6 h-12">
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
              disabled={!script && !elements}
              data-testid="tab-storyboard"
            >
              <Layout className="h-4 w-4" />
              <span className="hidden sm:inline">Storyboard</span>
            </TabsTrigger>
            <TabsTrigger 
              value="animatic" 
              className="gap-2" 
              disabled={!storyboard}
              data-testid="tab-animatic"
            >
              <Clapperboard className="h-4 w-4" />
              <span className="hidden sm:inline">Animatic</span>
            </TabsTrigger>
            <TabsTrigger
              value="pipeline"
              className="gap-2"
              disabled={!storyboard}
              data-testid="tab-pipeline"
            >
              <Workflow className="h-4 w-4" />
              <span className="hidden sm:inline">Pipeline</span>
            </TabsTrigger>
            <TabsTrigger
              value="text-layer"
              className="gap-2"
              disabled={!storyboard}
              data-testid="tab-text-layer"
            >
              <Type className="h-4 w-4" />
              <span className="hidden sm:inline">Text</span>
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
              clientId={clientId}
              setClientId={setClientId}
              businessDescription={businessDescription}
              setBusinessDescription={setBusinessDescription}
              location={location}
              setLocation={setLocation}
              scriptLength={scriptLength}
              setScriptLength={setScriptLength}
              visualStyle={visualStyle}
              setVisualStyle={setVisualStyle}
              aspectRatio={aspectRatio}
              setAspectRatio={setAspectRatio}
              scriptFormat={scriptFormat}
              setScriptFormat={setScriptFormat}
              onGenerate={handleGenerateElements}
              isGenerating={isGeneratingElements}
              streamingText={streamingText}
            />
            
            {/* Reference Images - show when project is saved */}
            <ReferenceImages projectId={currentProjectId} />
          </TabsContent>

          <TabsContent value="script" className="space-y-6">
            <ScriptViewer
              elements={elements}
              script={script}
              scriptLength={scriptLength}
              scriptFormat={scriptFormat}
              onGenerateScript={handleGenerateScript}
              onElementsUpdate={(updated) => setElements(updated)}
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
              aspectRatio={aspectRatio}
              onAspectRatioChange={setAspectRatio}
              onGenerateStoryboard={handleGenerateStoryboard}
              onGenerateStory={handleGenerateStory}
              hasElements={!!elements}
              elements={elements}
              isGenerating={isGeneratingStoryboard}
              streamingText={streamingText}
              settings={settings}
              onSceneImageGenerated={handleSceneImageGenerated}
              onSceneVideoGenerated={handleSceneVideoGenerated}
              onScenePromptEdit={handleScenePromptEdit}
              onSceneFramingChange={handleSceneFramingChange}
              onShotImageGenerated={handleShotImageGenerated}
              onShotPromptEdit={handleShotPromptEdit}
              referenceImages={referenceImages}
              projectId={currentProjectId || undefined}
              clientId={clientId || undefined}
            />
          </TabsContent>

          <TabsContent value="animatic" className="space-y-6">
            <AnimaticPanel
              storyboard={storyboard}
              settings={settings}
              aspectRatio={aspectRatio}
              onSceneVoiceGenerated={handleSceneVoiceGenerated}
            />
          </TabsContent>

          <TabsContent value="pipeline" className="space-y-6">
            <PipelineDashboard
              storyboard={storyboard}
              settings={settings}
              aspectRatio={aspectRatio}
              visualStyle={visualStyle}
              onStoryboardUpdate={setStoryboard}
            />
          </TabsContent>

          <TabsContent value="text-layer" className="space-y-6">
            <TextLayerEditor
              storyboard={storyboard}
              onUpdateScene={handleSceneTextOverlaysUpdate}
            />
          </TabsContent>

          <TabsContent value="export" className="space-y-6">
            <ExportPanel
              productName={productName}
              elements={elements}
              script={script}
              storyboard={storyboard}
              scriptFormat={scriptFormat}
              aspectRatio={aspectRatio}
              visualStyle={visualStyle}
              location={location}
              settings={settings}
            />
          </TabsContent>
        </Tabs>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSettingsChange={setSettings}
        businessDescription={businessDescription}
        productName={productName}
        scriptFormat={scriptFormat}
        targetAudience={elements ? ('targetAudience' in elements ? elements.targetAudience : undefined) : undefined}
        visualStyle={visualStyle}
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
