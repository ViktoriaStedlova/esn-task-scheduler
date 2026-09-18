"use client";

import { useState } from "react";
import { CATEGORY_COLORS, categoryColorClasses } from "@/lib/colors";
import type { CategoryColor } from "@/lib/database.types";

export default function ColorSwatchPicker({
  name,
  defaultValue = "blue",
}: {
  name: string;
  defaultValue?: CategoryColor;
}) {
  const [selected, setSelected] = useState<CategoryColor>(defaultValue);

  return (
    <div className="flex flex-wrap gap-2">
      <input type="hidden" name={name} value={selected} />
      {CATEGORY_COLORS.map((color) => {
        const classes = categoryColorClasses(color);
        const isSelected = color === selected;
        return (
          <button
            key={color}
            type="button"
            onClick={() => setSelected(color)}
            aria-label={color}
            title={color}
            className={`h-8 w-8 rounded-full ${classes.dot} ${
              isSelected ? "ring-2 ring-offset-2 ring-neutral-900" : ""
            }`}
          />
        );
      })}
    </div>
  );
}
