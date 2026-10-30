import { useUser } from "@frontend/hooks/auth/user";
import { useNavigate } from "react-router";
import Session from "supertokens-web-js/recipe/session";
import { queryClient } from "@frontend/navigation/providers";
import { Mode, modeAtom } from "@frontend/atoms/modes";
import { useAtom, useAtomValue } from "jotai";
import { cn } from "@frontend/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@frontend/components/ui/dropdown-menu";
import { User as UserIcon, LogOut, Menu, Settings } from "lucide-react";
import { FreedomAILogo } from "@frontend/assets/icons/freedomai-logo";
import { AssistantIcon } from "@frontend/assets/icons/assistant-icon";
import { PlaybookIcon } from "@frontend/assets/icons/playbook-icon";
import { ProofreadIcon } from "@frontend/assets/icons/proofread-icon";
import { Button } from "./ui/button";
import { useState } from "react";
import { SystemInstructionsDialog } from "@frontend/components/system-instructions-dialog";
import { lastAssistantRouteAtom } from "@frontend/atoms/conversations";
import { useFlag } from "@openfeature/react-sdk";

export const AppHeader = () => {
  const { data: user } = useUser();
  const navigate = useNavigate();
  const [currentMode, setMode] = useAtom(modeAtom);
  const lastAssistantRoute = useAtomValue(lastAssistantRouteAtom);

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSystemInstructionsOpen, setIsSystemInstructionsOpen] =
    useState(false);

  // Feature flag for system instructions
  const { value: isSystemInstructionsEnabled } = useFlag(
    "use_system_prompt",
    true,
  );

  const handleSignOut = async () => {
    try {
      setIsSigningOut(true);
      await Session.signOut();

      // clear all connected caches
      queryClient.clear();

      navigate("/");
    } catch (error) {
      console.error("[AppHeader] handleSignOut - Sign out failed:", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  const navigateTo = (mode: Mode, path: string) => {
    setMode(mode);
    navigate(path);
  };

  return (
    <div className="sticky top-0 z-1 mx-4 flex h-14 items-center justify-between gap-3 bg-block-bg py-1">
      {/* Logo and branding */}
      <div className="flex shrink-0 items-center gap-2">
        <FreedomAILogo className="h-8 w-8 text-primary" />
        <span className="text-sm font-semibold text-primary">FreedomAI</span>
      </div>

      {/* Hamburger: all nav + profile */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150",
              "hover:bg-muted hover:text-foreground",
              "data-[state=open]:bg-muted data-[state=open]:text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
            aria-label="Menu"
          >
            <Menu size={18} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-[240px] rounded-xl border-border-subtle/80 bg-popover p-3 shadow-lg"
        >
          <div className="flex flex-col gap-0.5">
            <DropdownMenuItem
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm focus:bg-muted/80",
                currentMode === Mode.ASSISTANT && "bg-muted/80 font-medium text-foreground",
              )}
              onSelect={() => navigateTo(Mode.ASSISTANT, lastAssistantRoute)}
            >
              <AssistantIcon />
              <span>Assistant</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm focus:bg-muted/80",
                currentMode === Mode.PLAYBOOK && "bg-muted/80 font-medium text-foreground",
              )}
              onSelect={() => navigateTo(Mode.PLAYBOOK, "/home/playbook")}
            >
              <PlaybookIcon />
              <span>Playbook</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm focus:bg-muted/80",
                currentMode === Mode.PROOFREAD && "bg-muted/80 font-medium text-foreground",
              )}
              onSelect={() => navigateTo(Mode.PROOFREAD, "/home/proofread")}
            >
              <ProofreadIcon />
              <span>Proofread</span>
            </DropdownMenuItem>
          </div>
          <DropdownMenuSeparator className="my-3 bg-border-subtle/60" />
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 px-3 py-1.5">
              <UserIcon size={14} className="shrink-0 text-muted-foreground" />
              <span className="truncate text-xs text-muted-foreground">
                {user?.data?.user.email}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-full justify-start rounded-lg font-normal text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                onClick={handleSignOut}
                loading={isSigningOut}
              >
                <LogOut size={14} className="mr-2 shrink-0" />
                {isSigningOut ? "Logging out..." : "Logout"}
              </Button>
              {isSystemInstructionsEnabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-full justify-start rounded-lg font-normal text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  onClick={() => setIsSystemInstructionsOpen(true)}
                >
                  <Settings size={14} className="mr-2 shrink-0" />
                  System Instructions
                </Button>
              )}
            </div>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {isSystemInstructionsEnabled && (
        <SystemInstructionsDialog
          open={isSystemInstructionsOpen}
          onOpenChange={setIsSystemInstructionsOpen}
        />
      )}
    </div>
  );
};
