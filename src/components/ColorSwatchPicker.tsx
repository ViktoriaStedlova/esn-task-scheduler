"use client";

import { useState } from "react";
import { CATEGORY_COLORS, categoryTheme, isCustomColor, normalizeCategoryColor } from "@/lib/colors";
import type { CategoryColor } from "@/lib/database.types";

export default function ColorSwatchPicker({
  name,
  defaultValue = "blue",
}: {
  name: string;
  defaultValue?: CategoryColor;
}) {
  const [selected, setSelected] = useState<CategoryColor>(normalizeCategoryColor(defaultValue));
  const customSelected = isCustomColor(selected);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={name} value={selected} />
      {CATEGORY_COLORS.map((color) => {
        const dot = categoryTheme(color).dot;
        const isSelected = color === selected;
        return (
          <button
            key={color}
            type="button"
            onClick={() => setSelected(color)}
            aria-label={color}
            title={color}
            className={`h-8 w-8 rounded-full ${dot.className} ${
              isSelected ? "ring-2 ring-offset-2 ring-neutral-900" : ""
            }`}
          />
        );
      })}
      {/* Any other color: a native color picker styled as one more swatch. */}
      <label
        title="Pick any color"
        className={`relative flex h-8 items-center gap-1.5 rounded-full border border-dashed border-neutral-400 pl-1 pr-3 text-xs text-neutral-600 cursor-pointer ${
          customSelected ? "ring-2 ring-offset-2 ring-neutral-900" : ""
        }`}
      >
        <span
          className="h-6 w-6 rounded-full border border-neutral-300"
          style={{
            background: customSelected
              ? selected
              : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
          }}
        />
        {customSelected ? selected : "Custom"}
        <input
          type="color"
          value={customSelected ? selected : "#ec008c"}
          onChange={(e) => setSelected(e.target.value.toLowerCase() as CategoryColor)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="Custom color"
        />
      </label>
    </div>
  );
}
