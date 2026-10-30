// Re-export all functionality from sub-modules
export * from "./word/types";
export * from "./word/diff";
export * from "./word/paragraph";
export * from "./word/table";
export * from "./word/comments";
export * from "./word/document";
export * from "./word/html";

// Re-export helper functions
export { run, runResult, fromOffice, sync } from "./helper";
