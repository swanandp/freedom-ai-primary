import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@frontend/components/ui/alert-dialog";
import { Textarea } from "@frontend/components/ui/textarea";
import { Button } from "@frontend/components/ui/button";
import { useSystemInstructions } from "@frontend/hooks/system-instructions/useSystemInstructions";

interface SystemInstructionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SystemInstructionsDialog = ({
  open,
  onOpenChange,
}: SystemInstructionsDialogProps) => {
  const [instructions, setInstructions] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const {
    data,
    saveInstructions,
    isLoading: isDataLoading,
  } = useSystemInstructions();

  // Load existing instructions when dialog opens
  useEffect(() => {
    if (open && data) {
      setInstructions(data.instructions || "");
    }
  }, [open, data]);

  const handleSave = async () => {
    try {
      setIsLoading(true);
      await saveInstructions(instructions.trim());
      onOpenChange(false);
    } catch (error) {
      console.error("Failed to save system instructions:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setInstructions((data?.instructions || "").trim());
    onOpenChange(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>System Instructions</AlertDialogTitle>
        </AlertDialogHeader>

        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Customize how the AI assistant behaves by providing specific
            instructions. These instructions will be included in every
            conversation to guide the AI's responses.
          </div>

          <Textarea
            placeholder="Enter your custom system instructions here..."
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="min-h-32"
            disabled={isDataLoading}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={handleCancel} disabled={isLoading}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button onClick={handleSave} loading={isLoading}>
              Save Instructions
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
