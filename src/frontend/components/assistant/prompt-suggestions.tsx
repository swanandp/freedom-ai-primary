import { usePromptSuggestions } from "@frontend/hooks/chat/usePromptSuggestions";
import { useSetAtom } from "jotai";
import { selectedPromptAtom } from "@frontend/atoms/conversations";

/**
 * Component that displays dynamic prompt suggestions as interactive rows
 * @returns JSX element containing the prompt suggestions
 */
const PromptSuggestions = () => {
  const { suggestions, isLoading, error } = usePromptSuggestions();
  const setSelectedPrompt = useSetAtom(selectedPromptAtom);

  const handlePromptClick = (prompt: string) => {
    setSelectedPrompt(prompt);
  };

  if (isLoading) {
    return (
      <div className="flex w-full items-center justify-center gap-4 px-4">
        <div className="text-sm text-muted-foreground">
          Loading suggestions...
        </div>
      </div>
    );
  }

  if (error) {
    console.warn("Failed to load dynamic suggestions, using fallback:", error);
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <p className="mb-0.5 text-xs font-medium text-muted-foreground">
        Suggested prompts
      </p>
      {suggestions.map((suggestion) => (
        <button
          key={suggestion.id}
          type="button"
          className="group flex h-auto min-h-10 w-full items-center rounded-xl border border-transparent bg-muted/50 px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-border-subtle hover:bg-muted hover:text-foreground [&>*]:whitespace-normal"
          onClick={() => handlePromptClick(suggestion.prompt)}
        >
          <span className="block w-full break-words whitespace-normal text-left leading-snug">
            {suggestion.title}
          </span>
        </button>
      ))}
    </div>
  );
};

export default PromptSuggestions;
