import type { CategoryColor } from "@/lib/database.types";

// ESN-brand hues first (blue, cyan/teal, magenta/pink, orange, green), then a few
// extra generic colors for variety beyond the 5-color brand palette.
export const CATEGORY_COLORS: CategoryColor[] = [
  "blue",
  "teal",
  "pink",
  "orange",
  "green",
  "amber",
  "red",
  "purple",
  "indigo",
  "slate",
];

interface ColorClasses {
  bg: string;
  border: string;
  text: string;
  dot: string;
  /** A dark, same-hue fill + white text — for small chips that sit on top of `bg`. */
  chip: string;
}

// Half the palette maps to the exact ESN brand hues (dot/border/tint use the real
// ESN color; text uses a plain dark shade of the same family since several ESN
// colors are too light for legible text on a white background).
const COLOR_CLASSES: Record<CategoryColor, ColorClasses> = {
  blue: { bg: "bg-esn-blue/10", border: "border-esn-blue/40", text: "text-esn-blue", dot: "bg-esn-blue", chip: "bg-esn-blue" },
  green: { bg: "bg-esn-green/10", border: "border-esn-green/40", text: "text-green-900", dot: "bg-esn-green", chip: "bg-green-800" },
  amber: { bg: "bg-amber-100", border: "border-amber-300", text: "text-amber-900", dot: "bg-amber-500", chip: "bg-amber-800" },
  red: { bg: "bg-red-100", border: "border-red-300", text: "text-red-900", dot: "bg-red-500", chip: "bg-red-800" },
  purple: { bg: "bg-purple-100", border: "border-purple-300", text: "text-purple-900", dot: "bg-purple-500", chip: "bg-purple-800" },
  pink: { bg: "bg-esn-magenta/10", border: "border-esn-magenta/40", text: "text-esn-magenta", dot: "bg-esn-magenta", chip: "bg-pink-800" },
  teal: { bg: "bg-esn-cyan/10", border: "border-esn-cyan/40", text: "text-sky-900", dot: "bg-esn-cyan", chip: "bg-sky-800" },
  orange: { bg: "bg-esn-orange/10", border: "border-esn-orange/40", text: "text-orange-900", dot: "bg-esn-orange", chip: "bg-orange-800" },
  indigo: { bg: "bg-indigo-100", border: "border-indigo-300", text: "text-indigo-900", dot: "bg-indigo-500", chip: "bg-indigo-800" },
  slate: { bg: "bg-slate-200", border: "border-slate-400", text: "text-slate-900", dot: "bg-slate-500", chip: "bg-slate-700" },
};

export function categoryColorClasses(color: CategoryColor | null | undefined): ColorClasses {
  return COLOR_CLASSES[color ?? "blue"];
}
