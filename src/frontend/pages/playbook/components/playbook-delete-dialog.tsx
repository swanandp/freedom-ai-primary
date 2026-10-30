import {
  AlertDialog,
  AlertDialogFooter,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from "@frontend/components/ui/alert-dialog";
import { Button } from "@frontend/components/ui/button";
import { useDeletePlaybook } from "@frontend/hooks/playbook";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";

interface PlaybookDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playbook: { id: string; title: string } | null;
}

/**
 * Dialog component for confirming playbook deletion
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback when dialog open state changes
 * @param playbook - The playbook to delete
 * @returns JSX element for the playbook delete dialog
 */
const PlaybookDeleteDialog = ({
  open,
  onOpenChange,
  playbook,
}: PlaybookDeleteDialogProps) => {
  const deletePlaybook = useDeletePlaybook();

  // Close the dialog when the deletion is successful
  useEffect(() => {
    if (deletePlaybook.isSuccess) {
      onOpenChange(false);
    }
  }, [deletePlaybook.isSuccess, onOpenChange]);

  // Reset the deletion state when the dialog is closed
  useEffect(() => {
    if (!open) {
      deletePlaybook.reset();
    }
  }, [open, deletePlaybook]);

  const isPending = deletePlaybook.isPending;

  // title of the playbook to delete
  const title = useMemo(() => {
    if (!playbook) {
      return "this playbook";
    }

    return `"${playbook.title}"`;
  }, [playbook]);

  // handle the confirmation of the deletion
  const handleConfirm = () => {
    if (!playbook) {
      return;
    }

    const deletePromise = new Promise((resolve, reject) => {
      deletePlaybook.mutate(playbook.id, {
        onSuccess: (data) => resolve(data),
        onError: (error) => reject(error),
      });
    });

    toast.promise(deletePromise, {
      loading: "Deleting playbook...",
      success: "Playbook deleted successfully",
      error: "Failed to delete playbook",
      position: "bottom-center",
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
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

export { PlaybookDeleteDialog };
