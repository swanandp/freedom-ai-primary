import { useCreateConversations } from "@frontend/hooks/conversations/useCreateConversations";
import { useNavigate } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { useEffect } from "react";
import { Terminal, Loader2Icon } from "lucide-react";
import { useAtomValue } from "jotai";
import { uniqueDocumentIdAtom } from "@frontend/atoms/document";

const New = () => {
  const navigate = useNavigate();
  const { mutateAsync, error } = useCreateConversations();
  const uniqueDocumentId = useAtomValue(uniqueDocumentIdAtom);

  useEffect(() => {
    // Only create conversation when document is initialized
    if (!uniqueDocumentId) {
      return;
    }

    const createAndNavigate = async () => {
      try {
        const response = await mutateAsync();
        navigate(`/home/assistant/conversations/${response.data?.id}`);
      } catch (err) {
        // Error is handled by the error state below
        console.error("Failed to create conversation:", err);
      }
    };

    createAndNavigate();
  }, [mutateAsync, navigate, uniqueDocumentId]);

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4">
        <Alert variant="destructive">
          <Terminal />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>
            {error?.message || "New conversation could not be created"}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader2Icon className="size-8 animate-spin text-primary" />
        <div className="text-center">
          <div className="text-lg font-medium text-primary">
            {uniqueDocumentId
              ? "Creating your conversation..."
              : "Initializing Word document..."}
          </div>
        </div>
      </div>
    </div>
  );
};

export default New;
