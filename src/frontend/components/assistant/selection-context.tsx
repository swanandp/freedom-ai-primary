import { useAtom, useAtomValue } from "jotai";
import { AnimatePresence, motion } from "motion/react";
import { selectionContextAtom } from "@frontend/atoms/document";
import { useMeasure } from "@uidotdev/usehooks";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@frontend/components/ui/collapsible";
import { useEffect, useState, memo } from "react";
import { cn } from "@frontend/lib/utils";
import { X, ChevronDown } from "lucide-react";
import { run } from "@/frontend/lib/office/helper";
import { isExecutingToolsAtom } from "@/frontend/atoms/execution";

const SelectionContext = memo(() => {
  const [selectionContext, setSelectionContext] = useAtom(selectionContextAtom);
  const [ref, bounds] = useMeasure();
  const [open, setOpen] = useState(true);
  const isExecutingTools = useAtomValue(isExecutingToolsAtom);

  const hasSelection = !!selectionContext?.text;

  // Replicate Microsoft Word's word counting algorithm
  // Note: This may not exactly match Microsoft Word's algorithm
  // Mainly because if the selection contains superscript/subscript the current algorithm does not take that into account
  const numOfWords = (selectionContext?.text || "")
    .trim()
    .replace(/[(){}\[\],.!?;:"'<>]/g, " ")
    .split(/\s+/)
    .filter((word) => word !== "").length;

  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;
    if (!isExecutingTools) {
      intervalId = setInterval(() => {
        run(async (context) => {
          const selection = context.document.getSelection();
          selection.load("text");
          selection.paragraphs.load("items/uniqueLocalId");
          await context.sync();
          const newText = selection.text || "";
          const newParagraphIds = selection.paragraphs.items.map(
            (p) => p.uniqueLocalId,
          );
          // The `selectionContextAtom` uses `atomWithCompare` which handles deep comparison
          // at the atom level. This means even though we're passing a new object on every
          // interval (every 2s), the atom will only trigger re-renders when the actual
          // text or paragraph IDs have changed.
          setSelectionContext({
            text: newText,
            paragraphIds: newParagraphIds,
          });
        });
      }, 2000);
    }
    if (isExecutingTools && intervalId) {
      clearInterval(intervalId);
    }
    return () => {
      intervalId && clearInterval(intervalId);
    };
  }, [setSelectionContext, isExecutingTools]);

  const handleDismiss = async () => {
    if (selectionContext?.text) {
      await Word.run(async (context) => {
        context.document.getSelection().getRange().select("End");
      });
    }
  };

  useEffect(() => {
    if (open && selectionContext?.text === "") {
      setOpen(false);
    }
  }, [open, selectionContext?.text]);

  return (
    <div className="w-full">
      <AnimatePresence>
        <motion.div
          animate={{ height: hasSelection ? bounds?.height || 16 : 16 }}
          initial={{ height: 16 }}
          exit={{ height: 16 }}
          style={{ overflow: "hidden" }}
        >
          <div
            className="rounded-t-xl border-x border-t border-primary-hover bg-elevated-subtle px-3 pt-4 pb-8"
            ref={ref}
          >
            <Collapsible open={open} onOpenChange={setOpen}>
              <div className="flex justify-between">
                <span className="border-l-[1.5px] border-primary-pressed pl-1 text-xs font-semibold text-primary-pressed">
                  {numOfWords} words selected
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleDismiss}>
                    <X className="h-3 w-3 text-primary-pressed" />
                  </button>
                  <CollapsibleTrigger>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 text-primary-pressed transition-transform",
                        open ? "rotate-180" : "rotate-0",
                      )}
                    />
                  </CollapsibleTrigger>
                </div>
              </div>
              <CollapsibleContent className="mt-1">
                <p className="line-clamp-2 text-xs leading-[1.6] font-medium text-primary-pressed">
                  {selectionContext?.text}
                </p>
              </CollapsibleContent>
            </Collapsible>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
});

SelectionContext.displayName = "SelectionContext";

export default SelectionContext;
