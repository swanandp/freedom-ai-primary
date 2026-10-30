import { TextShimmer } from "@frontend/components/ui/text-shimmer";

interface MessageLoaderProps {
  message?: string;
}

const MessageLoader = ({ message = "Thinking..." }: MessageLoaderProps) => {
  return (
    <div className="flex items-center justify-start gap-2">
      <img src="/assets/thinking.png" alt="Thinking" className="h-4 w-auto" />
      <TextShimmer className="text-xs">{message}</TextShimmer>
    </div>
  );
};

export { MessageLoader };
