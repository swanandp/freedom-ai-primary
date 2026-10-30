import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@frontend/components/ui/alert-dialog";

interface RedirectConfirmationDialogProps {
  /** Whether the dialog is open */
  open: boolean;
  /** Callback when dialog open state changes */
  onOpenChange: (open: boolean) => void;
  /** URL to redirect to when user clicks Allow */
  redirectUrl: string;
  /** Optional custom title for the dialog */
  title?: string;
  /** Optional custom description for the dialog */
  description?: string;
  /** Optional custom handler for Allow action (overrides default redirect) */
  onAllow?: () => void;
}

/**
 * A confirmation dialog that asks user permission before redirecting to an external URL
 *
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback when dialog open state changes
 * @param redirectUrl - URL to redirect to when user clicks Allow
 * @param title - Optional custom title for the dialog
 * @param description - Optional custom description for the dialog
 * @returns The redirect confirmation dialog component
 */
const RedirectConfirmationDialog = ({
  open,
  onOpenChange,
  redirectUrl,
  title = "FreedomAI wants to open a new window.",
  description = "",
  onAllow,
}: RedirectConfirmationDialogProps) => {
  const handleAllow = () => {
    if (onAllow) {
      onAllow();
    } else {
      window.location.href = redirectUrl;
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>Ignore</AlertDialogCancel>
          <AlertDialogAction onClick={handleAllow}>Allow</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default RedirectConfirmationDialog;
