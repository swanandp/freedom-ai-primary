import { motion } from "motion/react";
import { cn } from "@frontend/lib/utils";

interface ProgressSegment {
  label: string;
  value: number;
  color: string;
}

interface PlaybookExecuteProgressProps {
  segments: ProgressSegment[];
  className?: string;
  initialStateColor?: string;
  showLabels?: boolean;
}

/**
 * Individual progress segment with animated width
 */
const ProgressSegmentItem = ({
  segment,
  percentage,
}: {
  segment: ProgressSegment;
  percentage: number;
}) => {
  return (
    <motion.div
      className={cn(
        "flex flex-col items-center justify-center rounded-sm px-2 py-2",
        segment.color,
      )}
      initial={{ width: `${percentage}%` }}
      animate={{ width: `${percentage}%` }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
      aria-label={`${segment.label}: ${segment.value}`}
      role="progressbar"
      aria-valuenow={segment.value}
    />
  );
};

/**
 * Playbook run progress indicator with percentage-based animated segments
 */
const PlaybookExecuteProgress = ({
  segments,
  className,
  initialStateColor = "bg-border-subtle",
  showLabels = true,
}: PlaybookExecuteProgressProps) => {
  // Calculate total and percentages
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  // Determine if we should show the initial grey state (all values are 0)
  const isInitialState = total === 0;

  // When in initial state, show grey segment taking most space and colored indicators
  const greySegmentWidth = 85; // Grey segment takes 85% of the space
  const indicatorWidth = (100 - greySegmentWidth) / segments.length; // Divide remaining space equally

  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      {/* Progress bar segments */}
      <div
        className="flex w-full items-end gap-1 rounded-sm"
        role="group"
        aria-label="Playbook run progress"
      >
        {isInitialState && (
          <motion.div
            className={cn(
              "flex items-center justify-center rounded-sm px-2 py-2",
              initialStateColor,
            )}
            initial={{ width: `${greySegmentWidth}%` }}
            animate={{ width: `${greySegmentWidth}%` }}
            exit={{ width: "0%" }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
            }}
            aria-label="Initial state"
          />
        )}

        {segments.map((segment, index) => {
          let percentage: number;

          if (isInitialState) {
            // Show small equal-width indicators when total is 0
            percentage = indicatorWidth;
          } else {
            // Calculate percentage based on value
            percentage = (segment.value / total) * 100;
          }

          return (
            <ProgressSegmentItem
              key={`${segment.label}-${index}`}
              segment={segment}
              percentage={percentage}
            />
          );
        })}
      </div>

      {/* Labels below progress bar */}
      {showLabels && (
        <div className="flex w-full flex-wrap items-center justify-between gap-1 pt-3">
          {segments.map((segment, index) => (
            <div
              key={`label-${segment.label}-${index}`}
              className="flex items-start gap-2 text-sm"
            >
              <div
                className={cn("mt-[3px] size-2 rounded-[3px]", segment.color)}
              />

              <div className="flex flex-col leading-tight">
                <span className="text-2xs font-medium text-primary">
                  {segment.label}
                </span>
                <span className="text-sm font-medium text-primary">
                  {segment.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export { PlaybookExecuteProgress, type ProgressSegment };
