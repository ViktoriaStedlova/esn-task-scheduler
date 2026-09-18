import type { CategoryColor } from "@/lib/database.types";

export const CATEGORY_COLORS: CategoryColor[] = [
  "blue",
  "green",
  "amber",
  "red",
  "purple",
  "pink",
  "teal",
  "orange",
  "indigo",
  "slate",
];

interface ColorClasses {
  bg: string;
  border: string;
  text: string;
  dot: string;
}

const COLOR_CLASSES: Record<CategoryColor, ColorClasses> = {
  blue: { bg: "bg-blue-100", border: "border-blue-300", text: "text-blue-900", dot: "bg-blue-500" },
  green: { bg: "bg-green-100", border: "border-green-300", text: "text-green-900", dot: "bg-green-500" },
  amber: { bg: "bg-amber-100", border: "border-amber-300", text: "text-amber-900", dot: "bg-amber-500" },
  red: { bg: "bg-red-100", border: "border-red-300", text: "text-red-900", dot: "bg-red-500" },
  purple: { bg: "bg-purple-100", border: "border-purple-300", text: "text-purple-900", dot: "bg-purple-500" },
  pink: { bg: "bg-pink-100", border: "border-pink-300", text: "text-pink-900", dot: "bg-pink-500" },
  teal: { bg: "bg-teal-100", border: "border-teal-300", text: "text-teal-900", dot: "bg-teal-500" },
  orange: { bg: "bg-orange-100", border: "border-orange-300", text: "text-orange-900", dot: "bg-orange-500" },
  indigo: { bg: "bg-indigo-100", border: "border-indigo-300", text: "text-indigo-900", dot: "bg-indigo-500" },
  slate: { bg: "bg-slate-200", border: "border-slate-400", text: "text-slate-900", dot: "bg-slate-500" },
};

export function categoryColorClasses(color: CategoryColor | null | undefined): ColorClasses {
  return COLOR_CLASSES[color ?? "blue"];
}
