import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { Textarea } from "@/frontend/components/ui/textarea";
import { Button } from "@frontend/components/ui/button";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/frontend/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useUpdatePlaybook } from "@frontend/hooks/playbook/useUpdatePlaybook";
import { toast } from "sonner";

interface RenamePlaybookDialogProps {
  playbookId: string;
  currentTitle: string;
  currentDescription: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Dialog component for renaming a playbook
 * @param playbookId - The ID of the playbook to rename
 * @param currentTitle - The current title of the playbook
 * @param currentDescription - The current description of the playbook
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback to change the open state
 * @returns JSX element for the rename playbook dialog
 */
const RenamePlaybookDialog = ({
  playbookId,
  currentTitle,
  currentDescription,
  open,
  onOpenChange,
}: RenamePlaybookDialogProps) => {
  const [title, setTitle] = useState(currentTitle);
  const [description, setDescription] = useState(currentDescription || "");
  const updatePlaybook = useUpdatePlaybook();

  /**
   * Handles the submission of the rename playbook form
   * @param e - The form event
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    updatePlaybook.mutate(
      { playbookId, title, description },
      {
        onSuccess: () => {
          toast.success("Playbook renamed successfully", {
            position: "bottom-center",
          });
          onOpenChange(false);
          reset();
        },
      },
    );
  };

  // Reset the form and error state
  const reset = () => {
    updatePlaybook.reset();
    setTitle(currentTitle);
    setDescription(currentDescription || "");
  };

  /**
   * Handles the opening and closing of the dialog
   * @param newOpen - Whether the dialog is open
   */
  const handleOpenChange = (newOpen: boolean) => {
    onOpenChange(newOpen);
    if (!newOpen) {
      // Reset form and error state when closing
      reset();
    }
  };

  // Check if values have changed from current values
  const hasChanges =
    title !== currentTitle || description !== (currentDescription || "");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onClick={(e) => e.stopPropagation()} // Prevent clicks inside dialog from bubbling to parent PlaybookListItem
      >
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-left text-sm font-medium text-primary">
              Rename Playbook
            </DialogTitle>

            {/* Added a sr-only description for the dialog, to fix a warning */}
            <DialogDescription className="sr-only">
              Update the name and description of your playbook.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 pt-4">
            {updatePlaybook.isError ? (
              <>
                {/* Playbook Rename Failed Alert */}
                <Alert
                  variant="destructive"
                  className="border-red-100 bg-red-50"
                >
                  <AlertCircle className="h-4 w-4 text-red-800" />
                  <AlertTitle className="text-xs font-semibold text-red-800">
                    Playbook rename failed
                  </AlertTitle>
                  <AlertDescription className="text-xs text-red-800">
                    {updatePlaybook.error?.message || "Please try again"}
                  </AlertDescription>
                </Alert>

                {/* Retry Button */}
                <DialogFooter>
                  <Button
                    onClick={() => updatePlaybook.reset()}
                    loading={updatePlaybook.isPending}
                  >
                    Retry
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                {/* Playbook Name */}
                <div className="grid gap-1">
                  <Label
                    htmlFor="playbook_name"
                    className="text-2xs text-primary"
                  >
                    Playbook Name*
                  </Label>
                  <Input
                    required
                    id="playbook_name"
                    name="name"
                    placeholder="Playbook Name"
                    className="tetx-primary text-xs placeholder:text-neutral-mid"
                    autoComplete="off"
                    type="text"
                    disabled={updatePlaybook.isPending}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                {/* Playbook Description */}
                <div className="grid gap-1">
                  <Label
                    htmlFor="playbook_description"
                    className="text-2xs text-primary"
                  >
                    Description*
                  </Label>
                  <Textarea
                    id="playbook_description"
                    name="description"
                    placeholder="Explain what this playbook will be used for"
                    required
                    className="tetx-primary text-xs placeholder:text-neutral-mid"
                    autoComplete="off"
                    disabled={updatePlaybook.isPending}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Dialog Footer */}
                <DialogFooter>
                  <DialogClose asChild>
                    <Button
                      variant="outline"
                      disabled={updatePlaybook.isPending}
                    >
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button
                    type="submit"
                    disabled={
                      updatePlaybook.isPending ||
                      !title.trim() ||
                      !description.trim() ||
                      !hasChanges
                    }
                    loading={updatePlaybook.isPending}
                  >
                    Rename Playbook
                  </Button>
                </DialogFooter>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export { RenamePlaybookDialog };
