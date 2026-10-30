import { ComponentProps, useState, memo } from "react";
import { cn } from "@frontend/lib/utils";
import { useNavigate } from "react-router";
import { useSetAtom } from "jotai";
import { DynamicIcon } from "lucide-react/dynamic";
import { Button } from "@frontend/components/ui/button";
import { ClearChatDialog } from "@frontend/components/assistant/clear-chat-dialog";
import { historyTabAtom, HistoryTab } from "@/frontend/atoms/history";

interface OptionProps {
  icon: ComponentProps<typeof DynamicIcon>["name"];
  label: string;
  onClick?: () => void;
}

const Option = ({ icon, label, onClick }: OptionProps) => {
  return (
    <Button
      variant="secondary"
      onClick={onClick}
      size="sm"
      className={cn(
        "group flex h-6 items-center justify-start gap-1 overflow-hidden rounded-r-none bg-elevated-subtle !pr-2 !pl-2 transition-all duration-200 ease-out hover:bg-elevated-hover focus-visible:bg-elevated-hover",
        "w-7 hover:w-auto hover:!pr-3 focus-visible:w-auto focus-visible:!pr-3",
      )}
    >
      <DynamicIcon name={icon} className="!h-3 !w-3" />
      <div
        className={cn(
          "text-2xs font-medium whitespace-nowrap ease-out",
          "-translate-x-1.5 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100",
        )}
      >
        {label}
      </div>
    </Button>
  );
};

interface AssistantOptionsProps {
  hasMessages: boolean;
}

const AssistantOptions = memo(({ hasMessages }: AssistantOptionsProps) => {
  const navigate = useNavigate();
  const setHistoryTab = useSetAtom(historyTabAtom);
  const [isClearChatDialogOpen, setIsClearChatDialogOpen] = useState(false);

  const handleNew = () => {
    navigate("/home/assistant/conversations/new");
  };

  const handleHistory = () => {
    setHistoryTab(HistoryTab.Assistant);
    navigate("/home/history", {
      state: { historySource: "assistant" },
    });
  };

  const handleClear = () => {
    setIsClearChatDialogOpen(true);
  };

  const options: OptionProps[] = [
    ...(hasMessages
      ? [
          {
            icon: "trash",
            label: "Clear Chat",
            onClick: handleClear,
          } as OptionProps,
        ]
      : []),
    {
      icon: "plus",
      label: "New Chat",
      onClick: handleNew,
    } as OptionProps,
    {
      icon: "history",
      label: "History",
      onClick: handleHistory,
    } as OptionProps,
  ];

  return (
    <>
      <div className="fixed top-20 right-0 z-50">
        <div className="flex flex-col items-end gap-1.5">
          {options.map((option, index) => (
            <div key={index} className="flex w-24 justify-end">
              {
                <Option
                  icon={option.icon}
                  label={option.label}
                  onClick={option.onClick}
                />
              }
            </div>
          ))}
        </div>
      </div>

      <ClearChatDialog
        open={isClearChatDialogOpen}
        onOpenChange={setIsClearChatDialogOpen}
      />
    </>
  );
});

AssistantOptions.displayName = "AssistantOptions";

export default AssistantOptions;
