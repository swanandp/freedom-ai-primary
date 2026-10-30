import {
  AlertDialog,
  AlertDialogFooter,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from "@frontend/components/ui/alert-dialog";
import { Button } from "@frontend/components/ui/button";
import useDeleteConversation from "@frontend/hooks/conversations/useDeleteConversation";
import { useEffect, useMemo } from "react";

interface AssistantDeleteHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: { id: string; title: string } | null;
}

/**
 * Dialog component for confirming assistant conversation deletion
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback when dialog open state changes
 * @param conversation - The conversation to delete
 * @returns JSX element for the assistant delete history dialog
 */
const AssistantDeleteHistoryDialog = ({
  open,
  onOpenChange,
  conversation,
}: AssistantDeleteHistoryDialogProps) => {
  const deleteConversation = useDeleteConversation();

  // Close the dialog when the deletion is successful
  useEffect(() => {
    if (deleteConversation.isSuccess) {
      onOpenChange(false);
    }
  }, [deleteConversation.isSuccess, onOpenChange]);

  // Reset the deletion state when the dialog is closed
  useEffect(() => {
    if (!open) {
      deleteConversation.reset();
    }
  }, [open, deleteConversation]);

  const isPending = deleteConversation.isPending;

  // title of the conversation to delete
  const title = useMemo(() => {
    if (!conversation) {
      return "this conversation";
    }

    return `"${conversation.title}"`;
  }, [conversation]);

  // handle the confirmation of the deletion
  const handleConfirm = () => {
    if (!conversation) {
      return;
    }

    deleteConversation.mutate(conversation.id);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Are you sure you want to delete {title}?
          </AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <Button
            onClick={handleConfirm}
            loading={isPending}
            disabled={isPending}
          >
            Confirm
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export { AssistantDeleteHistoryDialog };
