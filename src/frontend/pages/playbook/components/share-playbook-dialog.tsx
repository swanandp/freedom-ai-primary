import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Button } from "@/frontend/components/ui/button";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/frontend/components/ui/radio-group";
import { Label } from "@/frontend/components/ui/label";
import { useUpdatePlaybook } from "@frontend/hooks/playbook";
import { PlaybookVisibility } from "@shared/types/playbook";
import { toast } from "sonner";

interface SharePlaybookDialogProps {
  playbookId: string;
  title: string;
  currentVisibility: PlaybookVisibility;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface RadioItemProps {
  value: string;
  id: string;
  label: string;
}

/**
 * Shared radio item component with consistent styling
 */
const RadioItem = ({ value, id, label }: RadioItemProps) => {
  return (
    <div className="flex items-center space-x-3">
      <RadioGroupItem
        value={value}
        id={id}
        className="border border-input data-[state=checked]:border-primary-active [&[data-state=checked]_svg]:fill-primary-active"
      />
      <Label
        htmlFor={id}
        className="cursor-pointer text-xs font-normal text-primary"
      >
        {label}
      </Label>
    </div>
  );
};

/**
 * Dialog for sharing a playbook with organization or keeping it private
 * @param playbookId - The ID of the playbook
 * @param title - The title of the playbook
 * @param currentVisibility - The current visibility setting of the playbook
 * @param open - Whether the dialog is open
 * @param onOpenChange - Callback to change the open state
 * @returns JSX element for the share playbook dialog
 */
const SharePlaybookDialog = ({
  playbookId,
  title,
  currentVisibility,
  open,
  onOpenChange,
}: SharePlaybookDialogProps) => {
  const [visibility, setVisibility] =
    useState<PlaybookVisibility>(currentVisibility);
  const updatePlaybookMutation = useUpdatePlaybook();

  const handleShare = () => {
    updatePlaybookMutation.mutate(
      {
        playbookId,
        visibility,
      },
      {
        onSuccess: () => {
          toast.success("Your playbook has been shared succesfully!", {
            position: "bottom-center",
          });
          onOpenChange(false);
        },
        onError: (error: any) => {
          const errorMessage = error?.response?.data?.message;
          toast.error("Playbook sharing unsuccessful, Please try again.", {
            description: errorMessage,
            position: "bottom-center",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        onClick={(e) => e.stopPropagation()} // Prevent clicks inside dialog from bubbling to parent PlaybookListItem
      >
        <DialogHeader>
          <DialogTitle className="text-sm font-medium text-primary">
            Share Playbook
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-2xs text-secondary">{title}</p>

          <RadioGroup
            value={visibility}
            onValueChange={(value) =>
              setVisibility(value as PlaybookVisibility)
            }
          >
            <RadioItem
              value="shared"
              id="shared"
              label="With everybody in the organisation"
            />
            <RadioItem value="private" id="private" label="Private" />
          </RadioGroup>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updatePlaybookMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleShare}
            disabled={updatePlaybookMutation.isPending}
          >
            Share Playbook
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { SharePlaybookDialog };
