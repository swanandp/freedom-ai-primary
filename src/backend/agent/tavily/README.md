# Tavily Web Search Integration

This directory contains the Tavily web search integration for the FreedomAI Word Add-in, following the [official Vercel AI SDK integration guide](https://docs.tavily.com/documentation/integrations/vercel).

## Overview

The Tavily integration provides real-time web search capabilities to the AI agent, allowing users to search for current information and get up-to-date results.

## Features

- **Basic Web Search**: Simple search functionality with query input

## Files

- `tavily-search.ts`: Main implementation with web search tools
- `__tests__/tavily-search.test.ts`: Tests for the integration

## Setup

1. **Get Tavily API Key**: Sign up at [Tavily](https://www.tavily.com) to get your API key
2. **Set Environment Variable**: Add `TAVILY_API_KEY=your_key_here` to your `.env` file

## Usage

The tools are automatically integrated into the agent service and available for use:

- `webSearch`: Basic web search with query input

## Error Handling

All tools include proper error handling and will return fallback responses if the Tavily service is unavailable or if there are API key issues.
