import {
  AlertDialog,
  AlertDialogFooter,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
  AlertDialogAction,
} from "@frontend/components/ui/alert-dialog";
import { useParams, useNavigate } from "react-router";
import useDeleteConversation from "@frontend/hooks/conversations/useDeleteConversation";
import { toast } from "sonner";

interface ClearChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Dialog component for confirming chat clearing action
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback when dialog open state changes
 * @returns JSX element for the clear chat dialog
 */
function ClearChatDialog({ open, onOpenChange }: ClearChatDialogProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const deleteConversation = useDeleteConversation();

  const handleConfirm = () => {
    // id will be optimistically always present as we're creating it for every new conversation
    if (id) {
      deleteConversation.mutate(id, {
        onSuccess: () => {
          onOpenChange(false);

          // create a new one conversation once deleted
          navigate("/home/assistant/conversations/new");
        },
      });
    } else {
      toast.error("Conversation not found");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-normal">
            Are you sure you want to Clear Chat?
          </AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Ignore</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm}>Allow</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { ClearChatDialog };
