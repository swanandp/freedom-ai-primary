import { Button } from "@/frontend/components/ui/button";
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@/frontend/components/ui/alert";
import { AlertTriangle } from "lucide-react";

interface PlaybookListErrorProps {
  message?: string;
  onRetry: () => void;
  isRetrying: boolean;
}

/**
 * Component displayed when there is an error loading playbooks
 * @param message - The error message
 * @param onRetry - Callback to retry the request
 * @param isRetrying - Whether the request is currently being retried
 * @returns JSX element for error state
 */
const PlaybookListError = ({
  message,
  onRetry,
  isRetrying,
}: PlaybookListErrorProps) => {
  return (
    <div className="flex h-32 items-center justify-center">
      <div className="w-full max-w-md">
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Failed to load playbooks</AlertTitle>
          <AlertDescription>
            {message && <div className="mb-3 text-xs">{message}</div>}
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="text-xs text-primary"
              loading={isRetrying}
              disabled={isRetrying}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
};

export { PlaybookListError };
