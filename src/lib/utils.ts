import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Sanitizes a string by removing potential HTML tags and limiting length.
 * Use this for all user-provided text inputs before saving to database.
 */
export function sanitizeString(val: string, maxLength: number = 1000): string {
  if (!val) return "";
  return val
    .trim()
    .slice(0, maxLength)
    .replace(/<[^>]*>/g, "") // Strip HTML tags
    .replace(/[<>]/g, "");   // Extra safety for broken tags
}
