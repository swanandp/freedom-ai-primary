/**
 * Convert bytes into a human-readable format (B, KB, MB, GB, TB, etc.)
 * @param {number} bytes
 * @param {number} decimals Number of decimals to keep (default: 2)
 * @returns {string}
 */
export const formatBytes = (bytes: number, decimals = 2): string => {
  if (!bytes) return "0 B";

  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);

  return `${parseFloat(value.toFixed(decimals))} ${sizes[i]}`;
};
