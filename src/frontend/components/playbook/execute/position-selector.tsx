import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@frontend/components/ui/select";
import { cn } from "@/frontend/lib/utils";

export type Position =
  | "starting"
  | "fallback1"
  | "fallback2"
  | "fallback3"
  | "unacceptable";

interface PositionSelectorProps {
  value: Position;
  onValueChange: (value: Position) => void;
  matchedPosition: string | undefined;
  disabled?: boolean;
}

/**
 * Position selector component for selecting an upgraded target position
 * Only shows options that are strictly better than the matched position.
 */
const PositionSelector = ({
  value,
  onValueChange,
  matchedPosition,
  disabled = false,
}: PositionSelectorProps) => {
  const options = getUpgradableTargets(matchedPosition);

  // If no upgradable options exist (e.g., matched is "starting"), render nothing
  if (options.length === 0) return null;

  return (
    <Select
      value={value}
      onValueChange={(newValue) => onValueChange(newValue as Position)}
      disabled={disabled}
    >
      <SelectTrigger className="h-auto w-full rounded-[20px] border-0 bg-elevated-subtle px-4 py-1.5">
        <SelectValue>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "size-2 rounded-[3px]",
                getPositionBadgeColor(value),
              )}
            />
            <span className="text-xs text-primary">
              {getPositionLabel(value)}
            </span>
          </div>
        </SelectValue>
      </SelectTrigger>

      <SelectContent>
        {options.map((opt) => (
          <PositionSelectItem
            key={opt}
            value={opt}
            label={getPositionLabel(opt)}
          />
        ))}
      </SelectContent>
    </Select>
  );
};

export { PositionSelector };

/**
 * Position select item component
 * @param value - The value of the select item
 * @param label - The label of the select item
 */
const PositionSelectItem = ({
  value,
  label,
}: {
  value: string;
  label: string;
}) => (
  <SelectItem value={value} className="px-3 py-2">
    <span className="text-xs text-primary">{label}</span>
  </SelectItem>
);

/**
 * Get the color of the position badge
 * @param position - The position of the badge
 * @returns The color of the badge
 */
const getPositionBadgeColor = (position: Position) => {
  switch (position) {
    case "starting":
      return "bg-green-700";
    case "fallback1":
    case "fallback2":
    case "fallback3":
      return "bg-orange-400";
    case "unacceptable":
      return "bg-red-600";
    default:
      return "bg-gray-400";
  }
};

const positionsOrdered: Position[] = [
  "unacceptable",
  "fallback3",
  "fallback2",
  "fallback1",
  "starting",
];

const getPositionLabel = (position: Position): string => {
  switch (position) {
    case "starting":
      return "Starting Position";
    case "fallback1":
      return "Fallback 1 Position";
    case "fallback2":
      return "Fallback 2 Position";
    case "fallback3":
      return "Fallback 3 Position";
    case "unacceptable":
      return "Unacceptable Position";
  }
};

/**
 * Returns the list of valid upgrade targets, strictly better than the matched position.
 * Falls back to ["starting"] if matchedPosition is unknown.
 */
const getUpgradableTargets = (matchedPosition?: string): Position[] => {
  const mp = matchedPosition as Position | undefined;
  const idx = mp ? positionsOrdered.indexOf(mp) : -1;
  // If matchedPosition is not found, allow sensible defaults
  if (idx === -1) {
    return ["starting", "fallback1", "fallback2", "fallback3"];
  }
  return positionsOrdered.slice(idx + 1);
};
