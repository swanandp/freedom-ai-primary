import { PrismaClient } from "@prisma/client";

/**
 * Simplified proofread seed data
 * Based on extracted database data
 */

export async function seedProofreadCategories(db: PrismaClient) {
  const categories = [
    {
      title: "Clause Reference Check",
      slug: "clause-reference-check",
      description: "Validates and fixes clause references",
      promptHelper:
        "Identify all clause references and ensure that they strictly follow the rules provided. Look for numbered patterns, phrases that direct attention, word processing links, appendix references, and target identification.",
      active: true,
    },
    {
      title: "Defined Terms Check",
      slug: "defined-terms-check",
      description: "Flags errors in defined terms",
      promptHelper:
        "Identify all defined terms and ensure it matches the defined terms rules. Look for canonical definitions, inline first-use definitions, cross-reference definitions, statutory references, local definitions, schedule definitions, acronyms, implicit definitions, redefinitions, and term families.",
      active: true,
    },
    {
      title: "Numbering Check",
      slug: "numbering-check",
      description: "Flags inconsistent list numbering",
      promptHelper:
        "Ensure all numbered items are sequential, properly formatted, and consistent throughout the document.",
      active: true,
    },
    {
      title: "Placeholder Check",
      slug: "placeholder-check",
      description: "Flags empty placeholders",
      promptHelper:
        "Look for placeholder text, incomplete sections, or temporary content that needs completion.",
      active: true,
    },
    {
      title: "Punctuation Check",
      slug: "punctuation-check",
      description: "Flags punctuation errors",
      promptHelper:
        "Check punctuation for consistency, proper placement, and adherence to legal writing standards.",
      active: true,
    },
  ];

  console.log("Seeding proofread categories...");

  for (const categoryData of categories) {
    // Check if category already exists
    const existingCategory = await db.proofreadCategory.findFirst({
      where: { slug: categoryData.slug },
    });

    if (!existingCategory) {
      await db.proofreadCategory.create({
        data: categoryData,
      });
      console.log(`Created proofread category: ${categoryData.title}`);
    } else {
      console.log(`Proofread category already exists: ${categoryData.title}`);
    }
  }

  console.log("Proofread categories seeding completed.");
}

export async function seedProofreadRules(db: PrismaClient) {
  // Get all categories first
  const categories = await db.proofreadCategory.findMany();

  const rules = [
    // Clause Reference Check rules
    {
      title: "Typed References",
      slug: "typed-references",
      description:
        "Identify manually typed references and convert them to dynamic references when targets exist",
      prompt:
        "Identify occurrences of structural words (e.g., 'Clause', 'Schedule', 'Section') followed by number/letter sequences (e.g., 'Clause 2.11', 'Section 3.2(b)'). If the referenced clause exists in the document, offer to convert the typed reference to a dynamic reference linked to the target. If the target does not exist, flag as 'Target not found.'",
      suggestEdit: true,
      categorySlug: "clause-reference-check",
    },
    {
      title: "Target Not Found",
      slug: "target-not-found",
      description:
        "Flag dynamic references where the target element does not exist in the document",
      prompt:
        "Identify correctly inserted dynamic references that point to non-existent targets (for example, 'see Clause 4' when Clause 4 does not exist). Flag these references as 'Target not found.'",
      suggestEdit: true,
      categorySlug: "clause-reference-check",
    },
    {
      title: "Wrong Target Description",
      slug: "wrong-target-description",
      description:
        "Ensure descriptive text in references matches the heading of the referenced target",
      prompt:
        "Scrutinize clause references that include descriptive text around them (e.g., '...Clause 9.4(e), referring to Right of First Refusal'). Locate the actual target (Clause 9.4(e)) and compare its heading to the descriptive text in the reference. If the descriptive text and the target's heading do not match, flag as 'Wrong target.'",
      suggestEdit: true,
      categorySlug: "clause-reference-check",
    },

    // Defined Terms Check rules
    {
      title: "Inconsistent Usage of Defined Terms",
      slug: "inconsistent-usage-defined-terms",
      description:
        "Check all instances of a Defined Term within the main body of the document for inconsistent capitalization",
      prompt:
        "Review the document for all instances of defined terms listed in the Definitions section. Flag occurrences where a defined term is used but its capitalization does not match the capitalization in its initial definition. Look for variations in capitalization, spelling, or formatting that deviate from the original definition. Example: If 'Company' is defined, flag instances where it appears as 'company' or 'COMPANY' in the main text.",
      suggestEdit: true,
      categorySlug: "defined-terms-check",
    },
    {
      title: "Used But Not Defined Terms",
      slug: "used-but-not-defined-terms",
      description:
        "Identify terms used in the document that appear to be intended as defined terms but are not formally defined",
      prompt:
        "Scan the document for capitalized words or phrases that appear to be defined terms but are not present in the official list of Defined Terms. Exclude terms at the start of sentences, proper names/entities, or terms within the known list of Defined Terms. Look for patterns like 'the Company', 'the Agreement', 'the Services' where these terms are capitalized but not defined in the Definitions section.",
      suggestEdit: true,
      categorySlug: "defined-terms-check",
    },
    {
      title: "Defined But Not Used Terms",
      slug: "defined-but-not-used-terms",
      description:
        "Verify that every defined term is actually utilized in the main content of the document",
      prompt:
        "Check the official list of Defined Terms against the rest of the document to ensure each term appears at least twice (once in the definition and at least once in the document's body). Flag terms that are defined but have only one occurrence (i.e., in the definition itself). This helps identify unnecessary definitions that clutter the document.",
      suggestEdit: true,
      categorySlug: "defined-terms-check",
    },
    {
      title: "Not in Alphabetical Order",
      slug: "not-alphabetical-order",
      description:
        "Verify the alphabetical order of terms within definitions sections",
      prompt:
        "Check the order of the Defined Terms list in sections like 'Definitions', 'Interpretation', or annexures. Flag any Defined Term that is out of alphabetical sequence. This applies to definitions that are in a list format, either in an annexure or in a dedicated 'Definitions' section. Ensure proper alphabetical ordering for better document navigation.",
      suggestEdit: true,
      categorySlug: "defined-terms-check",
    },

    // Numbering Check rules
    {
      title: "Section Numbering",
      slug: "section-numbering",
      description:
        "Verify section numbering is sequential and properly formatted",
      prompt:
        "Check that all sections are numbered sequentially (1, 2, 3, etc.) without gaps or duplicates. Ensure numbering format is consistent throughout the document.",
      suggestEdit: true,
      categorySlug: "numbering-check",
    },
    {
      title: "Subsection Numbering",
      slug: "subsection-numbering",
      description: "Verify subsection numbering follows proper hierarchy",
      prompt:
        "Ensure subsections are numbered correctly within their parent sections (e.g., 1.1, 1.2, 2.1, 2.2). Check that the numbering hierarchy is logical and consistent.",
      suggestEdit: true,
      categorySlug: "numbering-check",
    },
    {
      title: "List Numbering",
      slug: "list-numbering",
      description: "Check that numbered lists are properly formatted",
      prompt:
        "Verify that numbered lists use consistent formatting and numbering. Check that list items are properly indented and that numbering continues correctly across page breaks.",
      suggestEdit: true,
      categorySlug: "numbering-check",
    },
    {
      title: "Statement End Punctuation",
      slug: "statement-end-punctuation",
      description:
        "Check for proper end punctuation in statements and sentences",
      prompt:
        "Review each statement and sentence to ensure it ends with appropriate punctuation (period, comma, semicolon, or colon). Pay special attention to legal document formatting where certain punctuation patterns are expected.",
      suggestEdit: true,
      categorySlug: "numbering-check",
    },
    {
      title: "List-Tier and Definition List Rules",
      slug: "list-tier-definition-list-rules",
      description:
        "Ensure list items follow legal-style end punctuation by level and context",
      prompt:
        "Validate semicolons for multi-line list items, a period on the final item, and proper handling of nested levels (e.g., parent uses ';', child may use ','). Only the penultimate item may use the connector token (', and', ', or', '; and', or '; or'); definition lists typically end each item with ';' and the last with '.'.",
      suggestEdit: true,
      categorySlug: "numbering-check",
    },

    // Placeholder Check rules
    {
      title: "Placeholder Marker Detection",
      slug: "placeholder-marker-detection",
      description:
        "Search the entire document for instances of empty placeholders or spaces that need to be filled in",
      prompt:
        "Scan the entire document for placeholder markers that lawyers commonly use to indicate missing information. Look for patterns such as: empty brackets [], date placeholders [Date], bullet placeholders [●], asterisk placeholders [*], underscore lines _____, and similar markers. Also check for generic placeholders like [INSERT], [TO BE COMPLETED], [TBD], [XXX], [Name], [Address], [Amount], [Percentage], [Time], [Location], etc. Flag all such instances with their surrounding context so users can easily locate and complete them. Include line numbers or section references where possible to help users navigate to each placeholder.",
      suggestEdit: true,
      categorySlug: "placeholder-check",
    },

    // Punctuation Check rules
    {
      title: "Comma Usage",
      slug: "comma-usage",
      description: "Check for proper comma usage in legal documents",
      prompt:
        "Review comma usage for consistency and correctness. Pay special attention to serial commas, introductory clauses, and compound sentences. Ensure commas are used consistently throughout the document.",
      suggestEdit: true,
      categorySlug: "punctuation-check",
    },
    {
      title: "Semicolon and Colon Usage",
      slug: "semicolon-colon-usage",
      description: "Verify proper use of semicolons and colons",
      prompt:
        "Check that semicolons and colons are used correctly and consistently. Ensure semicolons separate independent clauses and colons introduce lists or explanations appropriately.",
      suggestEdit: true,
      categorySlug: "punctuation-check",
    },
    {
      title: "Quotation Marks and Apostrophes",
      slug: "quotation-marks-apostrophes",
      description: "Check quotation marks and apostrophes for consistency",
      prompt:
        "Verify that quotation marks and apostrophes are used consistently throughout the document. Check for proper formatting of quotes, citations, and possessive forms.",
      suggestEdit: true,
      categorySlug: "punctuation-check",
    },
    {
      title: "Headings and Captions Exclusions",
      slug: "headings-captions-exclusions",
      description:
        "Prevents true errors on titles, clause headings, and labels that should not end with punctuation",
      prompt:
        "Excludes headings, titles, captions, and table/figure labels from 'missing punctuation' checks. Note: Trailing punctuation in headings is flagged as a style violation (with configurable exceptions for schedules/annexures).",
      suggestEdit: true,
      categorySlug: "punctuation-check",
    },
    {
      title: "Abbreviations and Numeric Tokens",
      slug: "abbreviations-numeric-tokens",
      description:
        "Avoids misreading abbreviations or numbers as sentence ends",
      prompt:
        "Recognizes tokens like 'Ltd.', 'No.', 'Art.', 'e.g.', initials (A.B.), and clause numbers (e.g., '2.1.') to prevent true positives/negatives.",
      suggestEdit: true,
      categorySlug: "punctuation-check",
    },
  ];

  console.log("Seeding proofread rules...");

  for (const ruleData of rules) {
    const category = categories.find(
      (cat) => cat.slug === ruleData.categorySlug,
    );

    if (!category) {
      console.log(
        `Category not found for rule: ${ruleData.title} (slug: ${ruleData.categorySlug})`,
      );
      continue;
    }

    // Check if rule already exists
    const existingRule = await db.proofreadRule.findFirst({
      where: {
        slug: ruleData.slug,
      },
    });

    if (!existingRule) {
      await db.proofreadRule.create({
        data: {
          title: ruleData.title,
          slug: ruleData.slug,
          description: ruleData.description,
          prompt: ruleData.prompt,
          suggestEdit: ruleData.suggestEdit,
          categoryId: category.id,
        },
      });
      console.log(`Created proofread rule: ${ruleData.title}`);
    } else {
      console.log(`Proofread rule already exists: ${ruleData.title}`);
    }
  }

  console.log("Proofread rules seeding completed.");
}
