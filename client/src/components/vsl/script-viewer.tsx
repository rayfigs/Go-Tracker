import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Loader2, Sparkles, Target, AlertTriangle, Lightbulb, Gift, Trophy, Shield, Clock } from "lucide-react";
import type { VSLElements, Script, ScriptLength } from "@shared/schema";

interface ScriptViewerProps {
  elements: VSLElements | null;
  script: Script | null;
  scriptLength: ScriptLength;
  onGenerateScript: () => void;
  isGenerating: boolean;
  streamingText: string;
}

const elementIcons: Record<string, React.ElementType> = {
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

const elementLabels: Record<string, string> = {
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

const scriptSectionLabels: Record<string, { label: string; description: string }> = {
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

export function ScriptViewer({
  elements,
  script,
  scriptLength,
  onGenerateScript,
  isGenerating,
  streamingText,
}: ScriptViewerProps) {
  if (!elements) {
    return (
      <div className="max-w-4xl mx-auto">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Elements Yet</h3>
            <p className="text-muted-foreground">
              Go back to the Input tab and generate VSL elements first.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Elements Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Extracted VSL Elements
              </CardTitle>
              <CardDescription>
                Key elements extracted from your business description
              </CardDescription>
            </div>
            <Badge variant="secondary">{scriptLength} Minute Script</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Accordion type="multiple" className="w-full" defaultValue={["targetAudience", "problem", "solution"]}>
            {Object.entries(elements).map(([key, value]) => {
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

      {/* Generate Script Button */}
      {!script && (
        <Card className="animated-border">
          <CardContent className="py-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <h3 className="text-lg font-semibold">Ready to Generate Your Script</h3>
              <p className="text-muted-foreground max-w-md">
                Based on the extracted elements, we'll create a {scriptLength}-minute V4-caliber 
                VSL script with all the proven persuasion elements.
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
                    Generate {scriptLength}-Minute Script
                  </>
                )}
              </Button>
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
              <Sparkles className="h-5 w-5 text-primary" />
              Your VSL Script
            </CardTitle>
            <CardDescription>
              {scriptLength}-minute V4-caliber video sales letter script
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="w-full" defaultValue={Object.keys(script)}>
              {Object.entries(script).map(([key, value]) => {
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
              })}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
