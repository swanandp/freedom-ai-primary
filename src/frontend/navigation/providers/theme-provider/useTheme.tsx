import { useContext } from "react";
import { ThemeProviderContext } from ".";

/**
 * Custom React hook to access the current theme context.
 *
 * This hook provides access to the current theme and a function to update the theme.
 * It must be used within a ThemeProvider, otherwise it will throw an error.
 *
 * @return {{ theme: Theme, setTheme: (theme: Theme) => void }} An object containing the current theme and a setter function.
 * @throws {Error} Throws an error if used outside of a ThemeProvider.
 */

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");

  return context;
};
