# Multi-Schema Structure

This project uses a custom multi-schema approach to organize database schemas by feature, combining multiple `.prisma` files into a single schema for Prisma generation.

## Structure

```
src/server/
├── prisma/
│   ├── schema.prisma              # Main schema template (generator + datasource)
│   ├── generate-schema.js         # Script to combine schemas
│   ├── schema-combined.prisma     # Generated combined schema (gitignored)
│   └── schema/
│       ├── chat.prisma            # Chat feature schema
│       └── document.prisma        # Document feature schema
└── schema/
    └── models/
        ├── index.ts               # Export all models
        ├── chat.ts                # Chat Zod schemas and types
        ├── document.ts            # Document Zod schemas and types
        └── models.ts              # Legacy models
```

## Features

### Chat Schema (`chat.prisma`)

- `Chat` model with messages relationship
- `Message` model for individual chat messages
- Supports user/assistant message roles

### Document Schema (`document.prisma`)

- `Document` model for user documents
- Simple CRUD operations
- User ownership tracking

## Usage

### Prisma Client

```typescript
import { prisma } from "../lib/prisma";

// Chat operations
const chats = await prisma.chat.findMany();
const messages = await prisma.message.findMany();

// Document operations
const documents = await prisma.document.findMany();
```

### Zod Validation

```typescript
import { createChat, createDocument } from "../schema/models";

// Validate chat creation
const chatData = createChat.parse({ title: "New Chat", userId: "123" });

// Validate document creation
const docData = createDocument.parse({
  title: "My Document",
  content: "Content here",
  userId: "123",
});
```

## Adding New Features

1. Create a new `.prisma` file in `prisma/schema/` (e.g., `user.prisma`)
2. Add the schema to `generate-schema.js` script
3. Create corresponding Zod schemas in `schema/models/`
4. Update the models index file
5. Generate the Prisma client: `npm run db:generate`

## How It Works

1. **Schema Separation**: Each feature has its own `.prisma` file
2. **Combination**: `generate-schema.js` combines all schemas into `schema-combined.prisma`
3. **Generation**: Prisma generates the client from the combined schema
4. **Cleanup**: The combined schema is gitignored to avoid conflicts

## Commands

```bash
# Generate combined schema and Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Open Prisma Studio
npm run db:studio
```
