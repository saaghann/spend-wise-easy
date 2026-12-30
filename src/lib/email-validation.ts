import { z } from "zod";

export const MAX_EMAIL_LENGTH = 254;

const LOCAL_PART_SPECIALS = ".!#$%&'*+-/=?^_`{|}~";
const UNICODE_LETTER_OR_NUMBER = /^[\p{L}\p{N}]$/u;

function isEmailAddress(value: string) {
  if (value.length === 0 || value.length > MAX_EMAIL_LENGTH) return false;

  const atIndex = value.indexOf("@");
  if (atIndex <= 0 || atIndex !== value.lastIndexOf("@") || atIndex === value.length - 1) {
    return false;
  }

  const localPart = value.slice(0, atIndex);
  const domain = value.slice(atIndex + 1);
  if (
    localPart.length > 64 ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    domain.length > 253
  ) {
    return false;
  }

  for (const character of localPart) {
    if (character === "." || LOCAL_PART_SPECIALS.includes(character)) continue;
    if (!UNICODE_LETTER_OR_NUMBER.test(character)) return false;
  }

  const labels = domain.split(".");
  if (labels.length < 2) return false;

  for (const label of labels) {
    if (label.length === 0 || label.length > 63 || label.startsWith("-") || label.endsWith("-")) {
      return false;
    }
    for (const character of label) {
      if (character === "-") continue;
      if (!UNICODE_LETTER_OR_NUMBER.test(character)) return false;
    }
  }

  return true;
}

// The raw value is length-checked before trimming or format checks. The remaining
// parser uses bounded scans and never applies a backtracking expression to input.
export const emailAddressSchema = z
  .string()
  .max(MAX_EMAIL_LENGTH, "Email address must be 254 characters or fewer.")
  .trim()
  .refine(isEmailAddress, "Please enter a valid email address.");