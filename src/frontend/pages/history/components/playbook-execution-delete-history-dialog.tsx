import {
  AlertDialog,
  AlertDialogFooter,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from "@frontend/components/ui/alert-dialog";
import { Button } from "@frontend/components/ui/button";
import { useDeletePlaybookExecution } from "@/frontend/hooks/playbook/useDeletePlaybookExecution";
import { useEffect, useMemo } from "react";

interface PlaybookExecutionDeleteHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  execution: { id: string; title: string } | null;
}

/**
 * Component displayed when the user wants to delete a playbook execution
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback to handle open state changes
 * @param execution - The execution to delete
 * @returns JSX element for the delete dialog
 */
const PlaybookExecutionDeleteHistoryDialog = ({
  open,
  onOpenChange,
  execution,
}: PlaybookExecutionDeleteHistoryDialogProps) => {
  const deleteExecution = useDeletePlaybookExecution();

  // Close the dialog when the deletion is successful
  useEffect(() => {
    if (deleteExecution.isSuccess) {
      onOpenChange(false);
    }
  }, [deleteExecution.isSuccess, onOpenChange]);

  // Reset the deletion state when the dialog is closed
  useEffect(() => {
    if (!open) {
      deleteExecution.reset();
    }
  }, [open, deleteExecution]);

  const isPending = deleteExecution.isPending;

  // title of the execution to delete
  const title = useMemo(() => {
    if (!execution) {
      return "this playbook run";
    }

    return `"${execution.title}"`;
  }, [execution]);

  // handle the confirmation of the deletion
  const handleConfirm = () => {
    if (!execution) {
      return;
    }

    deleteExecution.mutate(execution.id);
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

export { PlaybookExecutionDeleteHistoryDialog };
