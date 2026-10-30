import { env } from "@backend/lib/env";
import { tavily } from "@tavily/core";

// Initialize Tavily client
const getTavilyClient = () => {
  if (!env.TAVILY_API_KEY) {
    throw new Error("TAVILY_API_KEY not provided");
  }
  return tavily({ apiKey: env.TAVILY_API_KEY });
};

// Basic web search tool
export const webSearchExecute = async ({ query }: { query: string }) => {
  try {
    const tavilyClient = getTavilyClient();
    const response = await tavilyClient.search(query);

    return {
      results: response.results.map((result) => ({
        title: result.title,
        url: result.url,
        content: result.content,
        score: result.score,
      })),
      answer: response.answer || "Search completed successfully",
    };
  } catch (error) {
    console.error("Error executing web search:", error);
    return {
      results: [],
      answer: "Search failed. Please try again or check your Tavily API key.",
    };
  }
};

export const tavilyToolsExecute = {
  webSearchExecute,
};
