import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Sparkles, Target, AlertTriangle, Lightbulb, Gift, Trophy, Shield, Clock, Film, Heart, Zap, Eye, Star, MapPin, User, BookOpen, Pencil, Check, X } from "lucide-react";
import type { VSLElements, CinematicElements, StoryfindingElements, Script, CinematicScript, ScriptLength, ScriptFormat } from "@shared/schema";
import { StoryKeywordsBar } from "./story-keywords-bar";

type Elements = VSLElements | CinematicElements | StoryfindingElements;
type AnyScript = Script | CinematicScript;

interface ScriptViewerProps {
  elements: Elements | null;
  script: AnyScript | null;
  scriptLength: ScriptLength;
  scriptFormat: ScriptFormat;
  onGenerateScript: () => void;
  onElementsUpdate?: (elements: Elements) => void;
  isGenerating: boolean;
  streamingText: string;
}

const vslElementIcons: Record<string, React.ElementType> = {
  targetAudience: Target,
  problem: AlertTriangle,
  agitation: AlertTriangle,
  solution: Lightbulb,
  uniqueMechanism: Sparkles,
  benefits: Gift,
  socialProof: Trophy,
  offer: Gift,
  guarantee: Shield,
  callToAction: Sparkles,
  urgency: Clock,
};

const cinematicElementIcons: Record<string, React.ElementType> = {
  genre: Film,
  mainCharacter: Target,
  setting: Eye,
  coreDesire: Heart,
  worstFear: AlertTriangle,
  emotionalCore: Heart,
  visualStyle: Film,
  targetAudience: Target,
  offer: Gift,
  callToAction: Zap,
};

const vslElementLabels: Record<string, string> = {
  targetAudience: "Target Audience",
  problem: "Core Problem",
  agitation: "Pain Agitation",
  solution: "Solution",
  uniqueMechanism: "Unique Mechanism",
  benefits: "Key Benefits",
  socialProof: "Social Proof",
  offer: "The Offer",
  guarantee: "Guarantee",
  callToAction: "Call to Action",
  urgency: "Urgency",
};

const cinematicElementLabels: Record<string, string> = {
  genre: "Genre / Tone",
  mainCharacter: "Main Character",
  setting: "Setting",
  coreDesire: "Core Desire",
  worstFear: "Worst Fear",
  emotionalCore: "Emotional Core",
  visualStyle: "Visual Style",
  targetAudience: "Target Audience",
  offer: "Offer",
  callToAction: "Call to Action",
};

const vslScriptSectionLabels: Record<string, { label: string; description: string }> = {
  hook: { label: "Visceral Hook", description: "Pattern interrupt that grabs attention immediately" },
  problemAgitation: { label: "Problem Agitation", description: "Amplify the pain and frustration" },
  solutionIntro: { label: "Solution Introduction", description: "Introduce the solution with hope" },
  mechanismExplanation: { label: "Unique Mechanism", description: "Explain why this works differently" },
  benefitsStack: { label: "Benefits Stack", description: "Stack benefits with proof and examples" },
  socialProof: { label: "Social Proof", description: "Testimonials and credibility" },
  offerStack: { label: "Offer Stack", description: "Present the irresistible offer" },
  guarantee: { label: "Risk Reversal", description: "Remove all risk from the prospect" },
  closeWithVisualization: { label: "Guided Visualization Close", description: "Paint the future picture" },
  urgencyClose: { label: "Urgency Close", description: "Create reason to act now" },
};

const cinematicScriptSectionLabels: Record<string, { label: string; description: string }> = {
  stimulation: { label: "Stimulation (0-2s)", description: "Pattern interrupt - immediate visual shock or event" },
  captivation: { label: "Captivation (2-6s)", description: "Curiosity + stakes established" },
  anticipation: { label: "Anticipation (6-40s)", description: "Escalation with micro-turns every 5-7 seconds" },
  validation: { label: "Validation (40-50s)", description: "Payoff/reveal - foreshadowed elements pay off" },
  affectionRevelation: { label: "Affection + Revelation (50-60s)", description: "Emotional imprint + future value" },
  impliedCuriosity: { label: "Implied Curiosity", description: "Optional hook for what comes next" },
};

// Correct order for Hype Jet 8.2 cinematic sections
const cinematicSectionOrder = [
  'stimulation',
  'captivation', 
  'anticipation',
  'validation',
  'affectionRevelation',
  'impliedCuriosity',
];

export function ScriptViewer({
  elements,
  script,
  scriptLength,
  scriptFormat,
  onGenerateScript,
  onElementsUpdate,
  isGenerating,
  streamingText,
}: ScriptViewerProps) {
  const [editingPhysical, setEditingPhysical] = useState(false);
  const [physicalDraft, setPhysicalDraft] = useState("");
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");

  const isVSL = scriptFormat === "vsl";
  const isStoryfinding = elements && 'keywords' in elements && 'plotPoints' in elements;
  const elementIcons = isVSL ? vslElementIcons : cinematicElementIcons;
  const elementLabels = isVSL ? vslElementLabels : cinematicElementLabels;
  const scriptSectionLabels = isVSL ? vslScriptSectionLabels : cinematicScriptSectionLabels;
  const lengthLabel = isVSL ? `${scriptLength} Minute` : `${scriptLength}s`;

  if (!elements) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Elements Yet</h3>
            <p className="text-muted-foreground">
              Go back to the Input tab and generate {isVSL ? "VSL" : "story"} elements first.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Storyfinding Keywords Bar */}
      {isStoryfinding && (
        <StoryKeywordsBar keywords={(elements as StoryfindingElements).keywords} />
      )}

      {/* Storyfinding Elements Display */}
      {isStoryfinding ? (() => {
        const sf = elements as StoryfindingElements;
        const plotPointLabels: Record<string, { label: string; icon: React.ElementType }> = {
          hook: { label: "Hook", icon: Zap },
          conflict: { label: "Conflict", icon: AlertTriangle },
          initiation: { label: "Initiation", icon: Star },
          journey: { label: "Journey", icon: BookOpen },
          resolution: { label: "Resolution", icon: Heart },
          jab: { label: "Jab", icon: Target },
        };
        return (
          <>
            {/* Character Brief */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5 text-primary" />
                      {sf.character.name} — The Heart
                    </CardTitle>
                    <CardDescription className="flex items-start gap-2">
                      {editingBio ? (
                        <div className="flex-1 space-y-2">
                          <Textarea
                            value={bioDraft}
                            onChange={(e) => setBioDraft(e.target.value)}
                            className="min-h-[60px] text-sm"
                          />
                          <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => {
                              if (onElementsUpdate) {
                                onElementsUpdate({ ...sf, character: { ...sf.character, bio: bioDraft } });
                              }
                              setEditingBio(false);
                            }}>
                              <Check className="h-3 w-3 mr-1" /> Save
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingBio(false)}>
                              <X className="h-3 w-3 mr-1" /> Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="flex-1">{sf.character.bio}</span>
                          <Button size="sm" variant="ghost" className="shrink-0 h-6 w-6 p-0" onClick={() => { setBioDraft(sf.character.bio); setEditingBio(true); }}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                    </CardDescription>
                  </div>
                  <Badge variant="secondary" className="capitalize">{sf.storyType} Story</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Physical Description — editable, globally applied to all image prompts */}
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold flex items-center gap-2">
                      <Eye className="h-4 w-4 text-primary" />
                      Visual Appearance
                      <Badge variant="outline" className="text-[10px] font-normal">Applied to all images</Badge>
                    </span>
                    {!editingPhysical && (
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => {
                        setPhysicalDraft(sf.character.physicalDescription || "");
                        setEditingPhysical(true);
                      }}>
                        <Pencil className="h-3 w-3 mr-1" /> Edit
                      </Button>
                    )}
                  </div>
                  {editingPhysical ? (
                    <div className="space-y-2">
                      <Textarea
                        value={physicalDraft}
                        onChange={(e) => setPhysicalDraft(e.target.value)}
                        placeholder="Describe what this character looks like on camera: body type, skin tone, hair, age appearance, weight, build, distinguishing features..."
                        className="min-h-[80px] text-sm"
                      />
                      <p className="text-xs text-muted-foreground">This description is injected into every image prompt. Be specific about body type, weight, skin tone, and features.</p>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => {
                          if (onElementsUpdate) {
                            onElementsUpdate({ ...sf, character: { ...sf.character, physicalDescription: physicalDraft } });
                          }
                          setEditingPhysical(false);
                        }}>
                          <Check className="h-3 w-3 mr-1" /> Save & Apply Globally
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingPhysical(false)}>
                          <X className="h-3 w-3 mr-1" /> Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {sf.character.physicalDescription || (
                        <span className="italic text-amber-500">No physical description set — click Edit to describe what this character looks like. This will be applied to all generated images.</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(["desire", "motivation", "uniqueness"] as const).map((trait) => (
                    <div key={trait} className="rounded-lg bg-muted/50 p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium capitalize">{trait}</span>
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${i < sf.character[trait].rating ? "text-amber-400 fill-amber-400" : "text-muted-foreground/30"}`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">{sf.character[trait].description}</p>
                    </div>
                  ))}
                </div>
                {sf.character.keywordsRepresented.length > 0 && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Embodies:</span>
                    {sf.character.keywordsRepresented.map((kw) => (
                      <Badge key={kw} variant="outline" className="text-xs">{kw}</Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 6 Plot Points Timeline */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Film className="h-5 w-5 text-primary" />
                  6 Essential Plot Points
                </CardTitle>
                <CardDescription>The narrative arc of your story</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {(["hook", "conflict", "initiation", "journey", "resolution", "jab"] as const).map((key, idx) => {
                    const { label, icon: Icon } = plotPointLabels[key];
                    const place = sf.places?.find((p) => p.plotPoint === key);
                    return (
                      <div key={key} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Icon className="h-4 w-4 text-primary" />
                          </div>
                          {idx < 5 && <div className="w-px flex-1 bg-border mt-2" />}
                        </div>
                        <div className="pb-4 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">{label}</span>
                            {place && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {place.location}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{sf.plotPoints[key]}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </>
        );
      })() : (
      /* Standard Elements Overview */
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Extracted {isVSL ? "VSL" : "Story"} Elements
              </CardTitle>
              <CardDescription>
                Key elements extracted from your {isVSL ? "business" : "story"} description
              </CardDescription>
            </div>
            <Badge variant="secondary">{lengthLabel} Script</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Accordion type="multiple" className="w-full" defaultValue={Object.keys(elements).slice(0, 3)}>
            {Object.entries(elements).map(([key, value]) => {
              if (!value) return null;
              const Icon = elementIcons[key] || Sparkles;
              const label = elementLabels[key] || key;

              return (
                <AccordionItem key={key} value={key}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <span className="font-medium">{label}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pl-11 pr-4 pb-2">
                      {Array.isArray(value) ? (
                        <ul className="space-y-1">
                          {value.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-primary mt-1">•</span>
                              <span className="text-muted-foreground">{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-muted-foreground">{value}</p>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </CardContent>
      </Card>
      )}

      {/* Next Step */}
      {!script && (
        <Card className={isStoryfinding ? "border-primary/30 bg-primary/5" : "animated-border"}>
          <CardContent className="py-8">
            <div className="flex flex-col items-center gap-4 text-center">
              {isStoryfinding ? (
                <>
                  <h3 className="text-lg font-semibold">Story Discovery Complete</h3>
                  <p className="text-muted-foreground max-w-md">
                    Your 5 keywords, character, and 6 plot points are ready. Head to the <strong>Storyboard</strong> tab and click <strong>"Generate Story"</strong> to create the full visual storyboard.
                  </p>
                  <div className="flex items-center gap-2 mt-2 text-sm text-primary">
                    <Film className="h-4 w-4" />
                    <span>Next step: Storyboard tab → Generate Story</span>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-semibold">Ready to Generate Your Script</h3>
                  <p className="text-muted-foreground max-w-md">
                    {isVSL
                      ? `Based on the extracted elements, we'll create a ${scriptLength}-minute V4-caliber VSL script with all the proven persuasion elements.`
                      : `Based on the story elements, we'll create a ${scriptLength}-second cinematic script with pattern interrupts, micro-turns, and emotional payoffs.`
                    }
                  </p>
                  <Button
                    onClick={onGenerateScript}
                    disabled={isGenerating}
                    size="lg"
                    className="mt-2"
                    data-testid="button-generate-script"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Generating Script...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-5 w-5" />
                        Generate {lengthLabel} Script
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Streaming Output */}
      {isGenerating && streamingText && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Writing your script...
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64">
              <div className="bg-muted rounded-lg p-4 font-mono text-sm whitespace-pre-wrap">
                {streamingText}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Script Display */}
      {script && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isVSL ? (
                <Sparkles className="h-5 w-5 text-primary" />
              ) : (
                <Film className="h-5 w-5 text-primary" />
              )}
              Your {isVSL ? "VSL" : "Cinematic"} Script
            </CardTitle>
            <CardDescription>
              {isVSL 
                ? `${scriptLength}-minute V4-caliber video sales letter script`
                : `${scriptLength}-second high-retention cinematic script`
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="w-full" defaultValue={Object.keys(script)}>
              {(() => {
                const entries = Object.entries(script);
                const sortedEntries = !isVSL 
                  ? entries.sort((a, b) => {
                      const indexA = cinematicSectionOrder.indexOf(a[0]);
                      const indexB = cinematicSectionOrder.indexOf(b[0]);
                      return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
                    })
                  : entries;
                
                return sortedEntries.map(([key, value]) => {
                  const section = scriptSectionLabels[key];
                  if (!section || !value) return null;
                  
                  return (
                    <AccordionItem key={key} value={key}>
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-medium">{section.label}</span>
                          <span className="text-xs text-muted-foreground font-normal">
                            {section.description}
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="bg-muted/50 rounded-lg p-4 whitespace-pre-wrap leading-relaxed">
                          {value}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                });
              })()}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
