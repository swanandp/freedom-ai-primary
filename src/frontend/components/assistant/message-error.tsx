import { CircleAlert, RotateCcw } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@frontend/components/ui/alert";
import { Button } from "@frontend/components/ui/button";
import { useChat } from "@ai-sdk/react";

const MessageError = ({
  regenerate,
}: {
  regenerate: ReturnType<typeof useChat>["regenerate"];
}) => {
  return (
    <Alert variant="destructive" className="border border-red-100 bg-red-50">
      <CircleAlert color="var(--red-800)" />
      <AlertTitle className="text-red-800">Something went wrong.</AlertTitle>
      <AlertDescription>
        <div className="flex flex-row items-center justify-center gap-2">
          <div className="text-red-800"> Click on regenerate to try again.</div>
          <Button
            variant="outline"
            onClick={() => regenerate()}
            className="text-black"
          >
            <RotateCcw size={12} />
            Regenerate
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
};

export { MessageError };
