import type { StoryKeywords } from "@shared/schema";

const keywordColors: Record<keyof StoryKeywords, string> = {
  inspiration: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  different: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  audience: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  feeling: "bg-rose-500/20 text-rose-300 border-rose-500/30",
  action: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
};

const keywordLabels: Record<keyof StoryKeywords, string> = {
  inspiration: "Inspiration",
  different: "Different",
  audience: "Audience",
  feeling: "Feeling",
  action: "Action",
};

interface StoryKeywordsBarProps {
  keywords: StoryKeywords;
}

export function StoryKeywordsBar({ keywords }: StoryKeywordsBarProps) {
  return (
    <div className="flex items-center gap-2 px-4 py-2 overflow-x-auto">
      <span className="text-xs text-muted-foreground shrink-0">Story Keywords:</span>
      {(Object.keys(keywordColors) as Array<keyof StoryKeywords>).map((key) => (
        <div
          key={key}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium shrink-0 ${keywordColors[key]}`}
          title={`${keywordLabels[key]}: ${keywords[key].definition}`}
        >
          <span className="opacity-60">{keywordLabels[key]}:</span>
          <span className="font-semibold">{keywords[key].word}</span>
        </div>
      ))}
    </div>
  );
}
