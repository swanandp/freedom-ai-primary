import { useEffect, useState } from "react";

interface AnimatedFullScreenLoaderProps {
  title: string;
  show: boolean;
  onHidden?: () => void;
}

/**
 * A fullscreen loading spinner with smooth fade in/out animations.
 * Controls visibility with CSS transitions and manages component lifecycle
 * to ensure animations complete before mounting/unmounting. The component
 * handles proper timing for fade transitions and cleanup callbacks.
 *
 * @param title - The text to display below the spinner
 * @param show - Whether the loading spinner should be visible
 * @param onHidden - Optional callback fired when the component finishes hiding
 * @returns JSX element with fullscreen loading spinner or null when not rendered
 */
export const AnimatedFullScreenLoader = ({
  title,
  show,
  onHidden,
}: AnimatedFullScreenLoaderProps) => {
  const [isVisible, setIsVisible] = useState(show);
  const [shouldRender, setShouldRender] = useState(show);

  useEffect(() => {
    if (show) {
      setShouldRender(true);
      // Small delay to ensure the element is rendered before animation
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
      // Wait for fade-out animation to complete before unmounting
      const timer = setTimeout(() => {
        setShouldRender(false);
        onHidden?.();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [show, onHidden]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 flex h-screen flex-col items-center justify-center bg-block-bg font-sans text-primary transition-opacity duration-300 ease-in-out ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-border-subtle border-t-primary-active" />
      <p className="m-0 text-sm">{title}</p>
    </div>
  );
};
