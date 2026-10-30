import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Plus, AlertCircle } from "lucide-react";
import { useCreatePlaybook } from "@frontend/hooks/playbook/useCreatePlaybook";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

interface CreatePlaybookButtonProps {
  /**
   * Custom trigger element. If not provided, defaults to an icon button with a Plus icon.
   */
  trigger?: ReactNode;
}

/**
 * Button component for creating a new playbook
 * @param trigger - Custom trigger element. If not provided, defaults to an icon button with a Plus icon.
 * @returns JSX element for the create playbook button
 */
const CreatePlaybookButton = ({ trigger }: CreatePlaybookButtonProps) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const createPlaybook = useCreatePlaybook();

  /**
   * Handles the submission of the create playbook form
   * @param e - The form event
   */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    createPlaybook.mutate(
      { title: name, description },
      {
        onSuccess: () => {
          toast.success("Playbook created successfully", {
            position: "bottom-center",
          });
          setOpen(false);
          reset();
        },
      },
    );
  };

  // Reset the form and error state
  const reset = () => {
    createPlaybook.reset();
    setName("");
    setDescription("");
  };

  /**
   * Handles the opening and closing of the dialog
   * @param newOpen - Whether the dialog is open
   */
  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      // Reset form and error state when closing
      reset();
    }
  };

  // Default trigger if none provided
  const defaultTrigger = (
    <Button size="icon" className="h-7">
      <Plus size={12} />
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger || defaultTrigger}</DialogTrigger>

      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-left text-sm font-medium text-primary">
              Create Playbook
            </DialogTitle>

            {/* Added a sr-only description for the dialog, to fix a warning */}
            <DialogDescription className="sr-only">
              Enter a name and description to create a new playbook.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 pt-4">
            {createPlaybook.isError ? (
              <>
                {/* Playbook Creation Failed Alert */}
                <Alert
                  variant="destructive"
                  className="border-red-100 bg-red-50"
                >
                  <AlertCircle className="h-4 w-4 text-red-800" />
                  <AlertTitle className="text-xs font-semibold text-red-800">
                    Playbook creation failed
                  </AlertTitle>
                  <AlertDescription className="text-xs text-red-800">
                    {createPlaybook.error?.message || "Please try again"}
                  </AlertDescription>
                </Alert>

                {/* Retry Button */}
                <DialogFooter>
                  <Button
                    onClick={() => createPlaybook.reset()}
                    loading={createPlaybook.isPending}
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
                    disabled={createPlaybook.isPending}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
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
                    disabled={createPlaybook.isPending}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Dialog Footer */}
                <DialogFooter>
                  <DialogClose asChild>
                    <Button
                      variant="outline"
                      disabled={createPlaybook.isPending}
                    >
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button
                    type="submit"
                    disabled={
                      createPlaybook.isPending ||
                      !name.trim() ||
                      !description.trim()
                    }
                    loading={createPlaybook.isPending}
                  >
                    Create Playbook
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

export { CreatePlaybookButton };
