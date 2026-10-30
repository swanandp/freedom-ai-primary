import { PrismaClient } from "@prisma/client";

export interface FeatureConfig {
  name: string;
  config: Record<string, any>;
  status: "enabled" | "disabled";
}

export interface BootstrapResponse {
  features: FeatureConfig[];
}

export class BootstrapService {
  private db: any;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async getAllFeatureFlags(): Promise<any[]> {
    try {
      // Fetch all feature flags from database
      const features = await this.db.featureFlag.findMany({
        orderBy: {
          createdAt: "desc",
        },
      });

      return features;
    } catch (error) {
      console.error("Error fetching feature flags from database:", error);
      // Return empty array if database query fails
      return [];
    }
  }
}
