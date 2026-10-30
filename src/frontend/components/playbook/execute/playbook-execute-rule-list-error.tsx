import { Button } from "@/frontend/components/ui/button";
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@/frontend/components/ui/alert";
import { AlertTriangle } from "lucide-react";

interface PlaybookExecuteRuleListErrorProps {
  message?: string;
  onRetry: () => void;
  isRetrying: boolean;
}

/**
 * Component displayed when there is an error loading rules in playbook execution
 * @param message - The error message
 * @param onRetry - Callback to retry the request
 * @param isRetrying - Whether the request is currently being retried
 * @returns JSX element for error state
 */
const PlaybookExecuteRuleListError = ({
  message,
  onRetry,
  isRetrying,
}: PlaybookExecuteRuleListErrorProps) => {
  return (
    <div className="flex h-32 items-center justify-center">
      <div className="w-full">
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Failed to load rules</AlertTitle>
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

export { PlaybookExecuteRuleListError };
