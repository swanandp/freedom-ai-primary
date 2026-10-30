import { useState, useEffect } from "react";
import { hc } from "@frontend/lib/hc";
import {
  getDocumentContext,
  getDocumentId,
} from "@frontend/lib/office/word/document-context";

// Cache key for localStorage
const CACHE_KEY = "freedomai-prompt-suggestions-cache";
const CACHE_EXPIRY_DAYS = 7; // Cache expires after 7 days

// Key for tracking previously shown suggestions
const PREVIOUS_SUGGESTIONS_KEY = "freedomai-previous-suggestions";

interface CachedSuggestions {
  suggestions: PromptSuggestion[];
  timestamp: number;
  documentId: string;
}

/**
 * Check if cache entry is expired
 */
const isCacheExpired = (timestamp: number): boolean => {
  const now = Date.now();
  const expiryTime = CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000; // Convert days to milliseconds
  return now - timestamp > expiryTime;
};

/**
 * Load suggestions from localStorage
 */
const loadFromLocalStorage = (
  documentId: string,
): PromptSuggestion[] | null => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;

    const cacheData: CachedSuggestions[] = JSON.parse(cached);
    const entry = cacheData.find((item) => item.documentId === documentId);

    if (!entry || isCacheExpired(entry.timestamp)) {
      return null;
    }

    return entry.suggestions;
  } catch (error) {
    console.error("Frontend: Error loading from localStorage:", error);
    return null;
  }
};

/**
 * Save suggestions to localStorage
 */
const saveToLocalStorage = (
  documentId: string,
  suggestions: PromptSuggestion[],
): void => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    let cacheData: CachedSuggestions[] = cached ? JSON.parse(cached) : [];

    // Remove existing entry for this document
    cacheData = cacheData.filter((item) => item.documentId !== documentId);

    // Add new entry
    cacheData.push({
      suggestions,
      timestamp: Date.now(),
      documentId,
    });

    // Keep only last 10 documents to prevent localStorage bloat
    if (cacheData.length > 10) {
      cacheData = cacheData.slice(-10);
    }

    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
  } catch (error) {
    console.error("Frontend: Error saving to localStorage:", error);
  }
};

/**
 * Load previously shown suggestions from localStorage
 */
const loadPreviousSuggestions = (documentId: string): string[] => {
  try {
    const cached = localStorage.getItem(PREVIOUS_SUGGESTIONS_KEY);
    if (!cached) return [];

    const cacheData: Array<{
      documentId: string;
      suggestionIds: string[];
      timestamp: number;
    }> = JSON.parse(cached);
    const entry = cacheData.find((item) => item.documentId === documentId);
    return entry?.suggestionIds || [];
  } catch (error) {
    console.error("Frontend: Error loading previous suggestions:", error);
    return [];
  }
};

/**
 * Save previously shown suggestions to localStorage
 */
const savePreviousSuggestions = (
  documentId: string,
  suggestionIds: string[],
): void => {
  try {
    const cached = localStorage.getItem(PREVIOUS_SUGGESTIONS_KEY);
    let cacheData: Array<{
      documentId: string;
      suggestionIds: string[];
      timestamp: number;
    }> = cached ? JSON.parse(cached) : [];

    // Remove existing entry for this document
    cacheData = cacheData.filter((item) => item.documentId !== documentId);

    // Limit to 2 previous suggestions per document
    const limitedSuggestionIds = suggestionIds.slice(-2);

    // Add new entry with timestamp
    cacheData.push({
      documentId,
      suggestionIds: limitedSuggestionIds,
      timestamp: Date.now(),
    });

    // Keep only last 10 documents to prevent localStorage bloat
    if (cacheData.length > 10) {
      // Sort by timestamp (most recent first) and keep only the 10 most recent
      cacheData = cacheData
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 10);
    }

    localStorage.setItem(PREVIOUS_SUGGESTIONS_KEY, JSON.stringify(cacheData));
  } catch (error) {
    console.error("Frontend: Error saving previous suggestions:", error);
  }
};

/**
 * Select 2 suggestions avoiding previously shown ones
 */
const selectNonRepeatingSuggestions = (
  suggestions: PromptSuggestion[],
  documentId: string,
): PromptSuggestion[] => {
  if (suggestions.length <= 2) {
    return suggestions;
  }

  const previousIds = loadPreviousSuggestions(documentId);

  // Filter out previously shown suggestions
  const availableSuggestions = suggestions.filter(
    (suggestion) => !previousIds.includes(suggestion.id),
  );

  // If we don't have enough available suggestions, reset the previous suggestions
  // and use all suggestions
  if (availableSuggestions.length < 2) {
    savePreviousSuggestions(documentId, []);
    const shuffled = [...suggestions].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, 2);

    // Save the newly selected suggestions
    savePreviousSuggestions(
      documentId,
      selected.map((s) => s.id),
    );
    return selected;
  }

  // Shuffle available suggestions and take first 2
  const shuffled = [...availableSuggestions].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, 2);

  // Save the newly selected suggestions
  const newPreviousIds = [...previousIds, ...selected.map((s) => s.id)];
  savePreviousSuggestions(documentId, newPreviousIds);

  return selected;
};

export interface PromptSuggestion {
  id: string;
  title: string;
  prompt: string;
  icon: string;
  bgColor: string;
  iconColor: string;
}

interface UsePromptSuggestionsResult {
  suggestions: PromptSuggestion[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch dynamic prompt suggestions based on document id and content
 */
export const usePromptSuggestions = (): UsePromptSuggestionsResult => {
  const [suggestions, setSuggestions] = useState<PromptSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSuggestions = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Get document ID for caching and document context for LLM
      const [documentId, documentContext] = await Promise.all([
        getDocumentId(),
        getDocumentContext(),
      ]);

      // Check localStorage cache using document ID
      const localStorageSuggestions = loadFromLocalStorage(documentId);
      if (localStorageSuggestions) {
        const selectedSuggestions = selectNonRepeatingSuggestions(
          localStorageSuggestions,
          documentId,
        );
        setSuggestions(selectedSuggestions);
        setIsLoading(false);
        return;
      }

      // Call the API to get dynamic suggestions with extended timeout
      const response = await hc.v1.assistant["prompt-suggestions"].$post({
        json: {
          documentContext,
        },
        timeout: 30000, // 30 seconds timeout
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch suggestions: ${response.status}`);
      }

      const result = await response.json();
      const allSuggestions = result.data || [];

      // Save to localStorage using document ID
      saveToLocalStorage(documentId, allSuggestions);

      // Select 2 non-repeating suggestions to display
      const selectedSuggestions = selectNonRepeatingSuggestions(
        allSuggestions,
        documentId,
      );
      setSuggestions(selectedSuggestions);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error occurred";
      setError(errorMessage);
      console.error("Error fetching prompt suggestions:", errorMessage);

      // Set fallback suggestions on error (generic professional prompts)
      setSuggestions([
        {
          id: "summarize",
          icon: "FileText",
          title: "Summarize this document",
          bgColor: "bg-elevated-subtle",
          iconColor: "text-secondary",
          prompt:
            "Please provide a clear, concise summary of this document highlighting the main points and key takeaways.",
        },
        {
          id: "improve-clarity",
          icon: "Edit",
          title: "Improve clarity and readability",
          bgColor: "bg-elevated-subtle",
          iconColor: "text-secondary",
          prompt:
            "Review this text and suggest edits to improve clarity, flow, and readability. Keep the same meaning and tone.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
  }, []);

  return {
    suggestions,
    isLoading,
    error,
    refetch: fetchSuggestions,
  };
};
