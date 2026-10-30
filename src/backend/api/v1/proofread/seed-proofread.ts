#!/usr/bin/env tsx

import { PrismaClient } from "@prisma/client";
import { seedProofreadCategories, seedProofreadRules } from "./proofread.seed";

const db = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

async function main() {
  console.log("🌱 Starting proofread data seeding...");

  try {
    // Check if categories already exist
    const existingCategories = await db.proofreadCategory.count();

    if (existingCategories > 0) {
      console.log(
        `✅ Proofread categories already exist (${existingCategories} found). Skipping category seeding.`,
      );
    } else {
      console.log("📝 Seeding proofread categories...");
      await seedProofreadCategories(db);
    }

    // Check if rules already exist
    const existingRules = await db.proofreadRule.count();

    if (existingRules > 0) {
      console.log(
        `✅ Proofread rules already exist (${existingRules} found). Skipping rule seeding.`,
      );
    } else {
      console.log("📝 Seeding proofread rules...");
      await seedProofreadRules(db);
    }

    // Display final counts
    const finalCategoryCount = await db.proofreadCategory.count();
    const finalRuleCount = await db.proofreadRule.count();

    console.log("🎉 Proofread data seeding completed successfully!");
    console.log(`📊 Final counts:`);
    console.log(`   - Categories: ${finalCategoryCount}`);
    console.log(`   - Rules: ${finalRuleCount}`);
  } catch (error) {
    console.error("❌ Error during seeding:", error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

main();
