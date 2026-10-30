import { beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";

// Global test setup
beforeAll(async () => {
  // Set up test environment variables
  process.env.NODE_ENV = "test";
});

afterAll(async () => {
  // Clean up after all tests
});

beforeEach(async () => {
  // Setup before each test
});

afterEach(async () => {
  // Cleanup after each test
});

// Mock external dependencies
vi.mock("@backend/lib/redis", () => ({
  createRedisMiddleware: vi.fn(() => (c: any, next: any) => {
    c.redis = {
      get: vi.fn(),
      set: vi.fn(),
      del: vi.fn(),
      hget: vi.fn(),
      hset: vi.fn(),
      hmget: vi.fn(),
      zrange: vi.fn(),
      zadd: vi.fn(),
      expire: vi.fn(),
    };
    return next();
  }),
}));

vi.mock("@backend/lib/db", () => ({
  createDbMiddleware: vi.fn(() => (c: any, next: any) => {
    c.db = {
      $connect: vi.fn().mockResolvedValue(undefined),
      chat: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      document: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      featureFlag: {
        findMany: vi.fn(),
      },
    };
    return next();
  }),
}));

vi.mock("@backend/lib/queue", () => ({
  createQueueMiddleware: vi.fn(() => (c: any, next: any) => {
    c.queue = {
      add: vi.fn(),
      process: vi.fn(),
    };
    return next();
  }),
}));

vi.mock("@backend/lib/supertokens", () => ({
  supertokensMiddleware: vi.fn(() => (c: any, next: any) => {
    c.user = {
      id: "test-user-id",
      email: "test@example.com",
    };
    return next();
  }),
  verifySession: vi.fn(() => (c: any, next: any) => {
    c.req.session = {
      getUserId: vi.fn(() => "test-user-id"),
    };
    return next();
  }),
}));
