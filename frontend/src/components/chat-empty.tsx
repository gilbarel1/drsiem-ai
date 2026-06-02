import { Suggestion } from "@/components/ai-elements/suggestion";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Generate a SIGMA detection rule against phishing attacks",
  "Translate the following SIGMA rule into Splunk",
  "Compare the following two rules and identify the differences",
  "Which TTPs are associated with the following SIGMA rule?",
];

type ChatEmptyProps = {
  onSuggestionClick?: (suggestion: string) => void;
};

export default function ChatEmpty({ onSuggestionClick }: ChatEmptyProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full max-w-3xl mx-auto py-16 px-8 gap-6">
      {/* Top Section - Left Aligned content within a centered container */}
      <div className="flex flex-col items-start w-full gap-2 animate-in fade-in slide-in-from-bottom-4 duration-500 ease-in-out">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Hello! I'm Dr. SIEM
        </h1>
        <p className="text-muted-foreground text-lg md:text-2xl font-medium">
          Your AI security information and event management assistant.
        </p>
      </div>

      {/* Bottom Section - 2x2 Grid with entry animation */}
      <div className="w-full animate-in fade-in slide-in-from-bottom-6 duration-500 delay-150 fill-mode-both ease-in-out">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SUGGESTIONS.map((suggestion) => (
            <Suggestion
              key={suggestion}
              suggestion={suggestion}
              onClick={onSuggestionClick}
              className={cn(
                "justify-start h-auto py-3 px-4 text-left whitespace-normal leading-snug rounded-3xl border border-border hover:border-primary/50 hover:bg-muted/50 transition-all duration-200 shadow-none group"
              )}
            >
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium group-hover:text-primary transition-colors">
                  {suggestion}
                </span>
              </div>
            </Suggestion>
          ))}
        </div>
      </div>
    </div>
  );
}
