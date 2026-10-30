import { FileText, Link, Quote, ListOrdered, Braces } from "lucide-react";

export interface CategoryConfig {
  slug: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  textColor: string;
}

export const PROOFREAD_CATEGORY_CONFIGS: Record<string, CategoryConfig> = {
  "defined-terms-check": {
    slug: "defined-terms-check",
    icon: FileText,
    color: "bg-red-600",
    bgColor: "#fef2f2",
    textColor: "#dc2626",
  },
  "clause-reference-check": {
    slug: "clause-reference-check",
    icon: Link,
    color: "bg-[#FF9800]",
    bgColor: "#fff7ed",
    textColor: "#ea580c",
  },
  "placeholder-check": {
    slug: "placeholder-check",
    icon: Braces,
    color: "bg-green-700",
    bgColor: "#f0fdf4",
    textColor: "#16a34a",
  },
  "punctuation-check": {
    slug: "punctuation-check",
    icon: Quote,
    color: "bg-primary-active",
    bgColor: "#eff6ff",
    textColor: "#2563eb",
  },
  "numbering-check": {
    slug: "numbering-check",
    icon: ListOrdered,
    color: "bg-primary",
    bgColor: "#f9fafb",
    textColor: "#374151",
  },
};

export const getCategoryConfig = (slug: string): CategoryConfig | null => {
  return PROOFREAD_CATEGORY_CONFIGS[slug] || null;
};

export const getCategoryIcon = (slug: string) => {
  const config = getCategoryConfig(slug);
  return config?.icon || FileText;
};

export const getCategoryColor = (slug: string) => {
  const config = getCategoryConfig(slug);
  return config?.color || "#6b7280";
};

export const getCategoryBgColor = (slug: string) => {
  const config = getCategoryConfig(slug);
  return config?.bgColor || "#f9fafb";
};

export const getCategoryTextColor = (slug: string) => {
  const config = getCategoryConfig(slug);
  return config?.textColor || "#374151";
};
