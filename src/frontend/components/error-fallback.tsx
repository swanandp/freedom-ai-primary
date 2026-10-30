import { Button } from "./ui/button";
import { AlertTriangle } from "lucide-react";

const ErrorFallback = ({
  error,
  resetErrorBoundary,
}: {
  error: unknown;
  resetErrorBoundary: () => void;
}) => {
  const message =
    error instanceof Error ? error.message : String(error ?? "Unknown error");
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div
        role="alert"
        className="mx-auto flex min-h-[400px] max-w-md flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 p-8 shadow-sm"
      >
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
          <AlertTriangle className="h-8 w-8 text-red-600" />
        </div>

        <h2 className="mb-2 text-xl font-semibold text-red-800">
          Something went wrong
        </h2>

        <p className="mb-6 text-center text-sm text-red-600">
          An unexpected error has occurred. Please try again.
        </p>

        <pre className="mb-6 max-w-full overflow-x-auto rounded-md border border-red-200 bg-red-100 p-3 text-xs break-words whitespace-pre-wrap text-red-700">
          {message}
        </pre>

        <Button
          onClick={resetErrorBoundary}
          variant="destructive"
          className="min-w-[120px]"
        >
          Try Again
        </Button>
      </div>
    </div>
  );
};

export { ErrorFallback };
