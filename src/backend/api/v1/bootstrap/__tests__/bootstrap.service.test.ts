import { describe, it, expect, vi, beforeEach } from "vitest";
import { BootstrapService } from "../bootstrap.service";

describe("BootstrapService", () => {
  let bootstrapService: BootstrapService;
  let mockDb: any;

  beforeEach(() => {
    mockDb = {
      featureFlag: {
        findMany: vi.fn(),
      },
    };

    bootstrapService = new BootstrapService(mockDb);
  });

  describe("constructor", () => {
    it("should initialize with database dependency", () => {
      expect(bootstrapService).toBeDefined();
    });
  });

  describe("getAllFeatureFlags", () => {
    it("should return valid response from database", async () => {
      const mockFeatures = [
        {
          id: "1",
          name: "feature1",
          config: { enabled: true },
          status: "enabled",
          createdAt: new Date("2023-01-01"),
        },
        {
          id: "2",
          name: "feature2",
          config: { enabled: false },
          status: "disabled",
          createdAt: new Date("2023-01-02"),
        },
      ];

      mockDb.featureFlag.findMany.mockResolvedValue(mockFeatures);

      const result = await bootstrapService.getAllFeatureFlags();

      expect(result).toEqual(mockFeatures);
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledWith({
        orderBy: {
          createdAt: "desc",
        },
      });
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledTimes(1);
    });

    it("should return empty array when database query fails", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const dbError = new Error("Database connection failed");
      mockDb.featureFlag.findMany.mockRejectedValue(dbError);

      const result = await bootstrapService.getAllFeatureFlags();

      expect(result).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith(
        "Error fetching feature flags from database:",
        dbError,
      );
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledTimes(1);
      consoleSpy.mockRestore();
    });

    it("should return empty array when no feature flags exist", async () => {
      mockDb.featureFlag.findMany.mockResolvedValue([]);

      const result = await bootstrapService.getAllFeatureFlags();

      expect(result).toEqual([]);
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledWith({
        orderBy: {
          createdAt: "desc",
        },
      });
    });

    it("should handle null response from database", async () => {
      mockDb.featureFlag.findMany.mockResolvedValue(null);

      const result = await bootstrapService.getAllFeatureFlags();

      expect(result).toBeNull();
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledTimes(1);
    });

    it("should handle undefined response from database", async () => {
      mockDb.featureFlag.findMany.mockResolvedValue(undefined);

      const result = await bootstrapService.getAllFeatureFlags();

      expect(result).toBeUndefined();
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledTimes(1);
    });

    it("should handle multiple calls to the service", async () => {
      const mockFeatures = [{ id: "1", name: "test-feature" }];
      mockDb.featureFlag.findMany.mockResolvedValue(mockFeatures);

      // Make multiple calls to the service
      const result1 = await bootstrapService.getAllFeatureFlags();
      const result2 = await bootstrapService.getAllFeatureFlags();

      expect(result1).toEqual(mockFeatures);
      expect(result2).toEqual(mockFeatures);
      expect(mockDb.featureFlag.findMany).toHaveBeenCalledTimes(2);
    });
  });
});
