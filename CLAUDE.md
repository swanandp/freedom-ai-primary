# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Microsoft Word add-in for Freedom AI built with:

- **Frontend**: React 19 with TypeScript, Tailwind CSS 4, React Router 7
- **Backend**: Hono framework with Node.js adapter
- **Authentication**: SuperTokens with email/password, third-party, and passwordless flows
- **Build System**: Vite with custom plugins for SSR and Office add-in development
- **Deployment**: Cloudflare Workers (via Wrangler)

## Development Commands

```bash
# Start development server with HTTPS (required for Office add-ins which opens authentication dialogs)
npm run dev

# Build the project
npm run build

# Type checking
npm run type-check

# Preview build locally
npm run preview

# Deploy to Cloudflare Workers
npm run deploy

# Database commands (Prisma)
npm run db:generate     # Generate Prisma client
npm run db:push         # Push schema changes to database
npm run db:studio       # Open Prisma Studio

# Code quality and formatting
npm run type-check      # Run TypeScript type checking
npm run type-check:strict  # Run TypeScript with strict mode
npm run format:check    # Check code formatting
npm run format:apply    # Apply Prettier formatting

# SSL certificate management (required for Office add-ins)
npm run certs:install   # Install SSL certificates for localhost development
npm run certs:verify    # Verify certificates are properly installed
npm run certs:uninstall # Remove SSL certificates

# Docker development environment
docker-compose up --build    # Start all services (app, MongoDB, Redis)
# IMPORTANT: After first docker-compose up, initialize MongoDB replica set:
docker compose exec mongo mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})"
docker-compose down -v       # Stop and remove volumes
docker-compose logs -f freedomai_app  # Follow application logs
docker-compose logs mongo    # View MongoDB logs
docker-compose logs redis    # View Redis logs
```

## Architecture

### Entry Points

- **Main App**: `src/index.tsx` - Hono app with CORS, static file serving, and routing
- **Backend API**: `src/backend/index.ts` - Backend routes with SuperTokens middleware, Redis, and BullMQ
- **Frontend App**: `src/frontend/app.tsx` - React app with Office add-in initialization
- **Dialog Renderer**: `src/dialog-renderer.tsx` - Renders Office dialogs for authentication flows

### Key Directories

- `src/frontend/` - React frontend code (components, pages, hooks, providers)
- `src/backend/` - Backend API routes, middleware, and business logic
- `src/shared/` - Shared types and utilities between client/server
- `public/assets/` - Office add-in icons and static assets

### Database Architecture

- **Prisma ORM** with MongoDB as the database provider
- **MongoDB** configured as replica set for transaction support (required by Prisma)
- **Redis** for caching, session storage, and BullMQ job queues
- Main schema file: `src/backend/prisma/schema.prisma` (contains Chat, Message, Document models)
- MongoDB accessible at localhost:27017 in Docker setup
- Mongo Express web interface available at localhost:8081

### Office Add-in Integration

- The app checks for `Office.onReady()` before loading the React app
- Manifest file: `freedomai-word-addin.xml` (configured for localhost:5173)
- Taskpane loads at `/taskpane.html` route

### Authentication Architecture

- SuperTokens handles all authentication flows (email/password, OAuth, passwordless)
- Custom Hono middleware in `src/backend/lib/supertokens.ts`
- Session management with automatic cookie handling
- Auth routes under `/api/v1/auth`
- Google OAuth integration with Office dialog support
- Authentication dialogs rendered via `dialog.html` route

### Client-Server Communication

- Type-safe API client using Hono's `hc` in `src/frontend/lib/hc.ts`
- React Query for data fetching and caching
- Shared response types in `src/shared/responses.ts`
- Office messaging utilities for dialog communication

### Background Processing

- **BullMQ** for job queues (profanity checking, document processing)
- **Redis** as queue backend and cache
- Workers in `src/backend/api/v1/chat/workers/`

## Environment Variables

Required environment variables (see `.env.example`):

- `HOST` - Application host URL
- `SERVER_PORT` - Server port (defaults to 8082)
- `SUPERTOKENS_CONNECTION_URI` - SuperTokens service URL
- `SUPERTOKENS_API_KEY` - SuperTokens API key
- `TAVILY_API_KEY` - Tavily API key
- MongoDB and Redis connection strings (automatically configured in Docker)

### LLM Provider

All model calls go through `llm(role)` in `src/backend/lib/llm.ts`. `LLM_PROVIDER` selects the backend:

- `openrouter` (default) - `OPENROUTER_API_KEY`; models from `OPENROUTER_MODEL`, `PLAYBOOK_MODEL`, `ASSISTANT_MODEL`
- `anthropic` - Claude API directly; `ANTHROPIC_API_KEY`; models from `ANTHROPIC_DEFAULT_MODEL`, `ANTHROPIC_PLAYBOOK_MODEL`, `ANTHROPIC_ASSISTANT_MODEL` (all default to `claude-opus-5-5`)

Model IDs are provider-specific, so each provider has its own model variables. Use `bin/model` to switch instead of editing `.env` by hand: `bin/model` shows the active setup, `bin/model <id> [role...]` sets a model (checking OpenRouter IDs against the live list), `bin/model search <term>` finds IDs, and `bin/model restore` undoes the last change. It only rewrites the provider/model keys and backs up `.env` to `.env.backups/` first. An unknown `LLM_PROVIDER`, or an OpenRouter-style ID (`vendor/model`) with `anthropic`, fails at startup.

## Development Setup Requirements

- **Node.js** >=v22.19.0 <v23.0.0 (specified in package.json engines & .node-version file)
- **Docker & Docker Compose** for MongoDB and Redis services
- **Redis** must be running (via Docker or `brew services start redis`)
- **MongoDB** with replica set support (automatically configured in Docker)
- **HTTPS certificates** for Office add-in development (run `npm run certs:install`)
- Office add-in requires HTTPS certificates for security
- MongoDB Express UI available at http://localhost:8081 (username: admin, password: admin123)

## Office Add-in Development

- The manifest file points to `localhost:5173` for development
- Icons are served from `/assets/` directory
- Add-in requires Word document context
- Uses shared runtime for persistent state
- Debug console: `defaults write com.microsoft.Word OfficeWebAddinDeveloperExtras -bool true`

## Vite Configuration

- **HTTPS development server** using Office add-in certificates
- **Custom alias paths**: `@backend`, `@frontend`, `@shared`
- **Dual build modes**: `frontend` mode for client assets, default mode for server
- **Frontend build**: Handles React components, styles, and dialog entries
- **Server build**: Hono app with Node.js adapter for Cloudflare Workers deployment
- **Hot reload**: Enabled with custom Hono dev server middleware

## Code Quality and Linting

- **TypeScript**: Strict mode with unused variable/parameter checking
- **ESNext** target with bundler module resolution
- **Office.js** types included via `@types/office-js`
- **ESLint**: Configured with React, TypeScript, JSON, Markdown, and CSS support
- **Prettier**: Code formatting with Tailwind CSS plugin
- **Husky + lint-staged**: Pre-commit hooks for automatic formatting
- Path aliases (`@backend`, `@frontend`, `@shared`) for clean imports
