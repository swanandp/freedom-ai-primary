import PromptSuggestions from "./prompt-suggestions";

function MessagesEmptyState() {
  return (
    <div className="flex size-full w-full flex-col justify-center gap-6 px-4">
      <div className="text-center font-medium">
        <div className="text-lg text-primary">
          Hi there, I am <span className="text-primary">Freedom AI</span>.
        </div>
        <div className="mt-1 text-lg text-primary">
          Excited to help you today.
        </div>
      </div>
      <div className="w-full">
        <PromptSuggestions />
      </div>
    </div>
  );
}

export { MessagesEmptyState };
