import { useState } from "react";
import { Actions, Action } from "@/components/ai-elements/actions";
import { CopyIcon, CheckIcon } from "lucide-react";

interface MessageActionsProps {
  textContent?: string;
}

/**
 * MessageActions component for copying text content from a message
 * @param textContent - The text content to copy
 */
const MessageActions = ({ textContent }: MessageActionsProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (textContent) {
      try {
        await navigator.clipboard.writeText(textContent);
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 2000);
      } catch (error) {
        console.error("Failed to copy text:", error);
      }
    }
  };

  return (
    <Actions className="mt-2">
      <Action
        onClick={handleCopy}
        label={copied ? "Copied" : "Copy"}
        className="size-6 text-secondary"
        disabled={!textContent}
      >
        {copied ? (
          <CheckIcon className="size-3" />
        ) : (
          <CopyIcon className="size-3" />
        )}
      </Action>
    </Actions>
  );
};

export { MessageActions };
