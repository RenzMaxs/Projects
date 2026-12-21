import path from "node:path";

/**
 * Convert a number or "mm:ss.ss" time string into seconds.
 */
export function parseTimeToSeconds(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, value);
  }
  if (typeof value !== "string") {
    throw new Error(`Invalid time value: ${String(value)}`);
  }
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  const parts = trimmed.split(":").map((part) => Number(part));
  if (parts.some((n) => !Number.isFinite(n)) || parts.length < 2 || parts.length > 3) {
    throw new Error(`Unrecognized time format "${value}". Use seconds or mm:ss.ss.`);
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

/**
 * Format seconds into a readable "mm:ss.ss" timestamp string.
 */
export function formatSeconds(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const centi = Math.round((rem - whole) * 100);
  const adjustedWhole = centi === 100 ? whole + 1 : whole;
  const adjustedCenti = centi === 100 ? 0 : centi;
  return `${String(mins).padStart(2, "0")}:${String(adjustedWhole).padStart(2, "0")}.${String(adjustedCenti).padStart(2, "0")}`;
}

/**
 * Clamp a number between min and max.
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Resolve a user-supplied file path relative to the current working directory.
 */
export function resolveUserPath(inputPath, baseDir = process.cwd()) {
  if (!inputPath || typeof inputPath !== "string") {
    return "";
  }
  return path.isAbsolute(inputPath) ? inputPath : path.resolve(baseDir, inputPath);
}

/**
 * Round a floating-point timestamp cleanly to 3 decimal places.
 */
export function roundMs(seconds) {
  return Math.round(seconds * 1000) / 1000;
}
