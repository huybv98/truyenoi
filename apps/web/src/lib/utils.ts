import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// text-body is a theme font size; without this, tailwind-merge reads it as a
// text color and drops whichever of the two classes comes first.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["body", "2xs"] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
