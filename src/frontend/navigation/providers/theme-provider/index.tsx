import { createContext, useEffect, useState } from "react";
import { ThemeProviderState, ThemeProviderProps, Theme } from "./types";

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
};

export const ThemeProviderContext =
  createContext<ThemeProviderState>(initialState);

/**
 * ThemeProvider component for managing and providing theme context to its children.
 *
 * This component allows you to set and persist the application's theme (light, dark, or system) using localStorage.
 * It also supports detecting the system theme, including integration with Office.js if available.
 * The selected theme is applied to the root HTML element as a class, enabling CSS-based theming.
 *
 * @param {ThemeProviderProps} props - The properties for the ThemeProvider component.
 * @param {React.ReactNode} props.children - The child components that will have access to the theme context.
 * @param {Theme} [props.defaultTheme="system"] - The default theme to use if none is stored in localStorage.
 * @param {string} [props.storageKey="freedomai-ui-theme"] - The key used to store the theme in localStorage.
 * @return {JSX.Element} The ThemeProvider context provider wrapping the children.
 */
export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "freedomai-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme,
  );

  useEffect(() => {
    const root = window.document.documentElement;

    root.classList.remove("light", "dark");

    if (theme === "system") {
      let systemTheme = "light";

      // Check Office.js theme first if available
      if (typeof Office !== "undefined" && Office.context?.officeTheme) {
        systemTheme = Office.context.officeTheme.isDarkTheme ? "dark" : "light";
      } else {
        // Fallback to browser media query
        systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
      }

      root.classList.add(systemTheme);
      return;
    }

    root.classList.add(theme);
  }, [theme]);

  const value = {
    theme,
    setTheme: (theme: Theme) => {
      localStorage.setItem(storageKey, theme);
      setTheme(theme);
    },
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}
