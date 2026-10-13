"use client";

import { useState } from "react";
import { updateCategory } from "@/app/events/actions";
import { categoryTheme } from "@/lib/colors";
import ColorSwatchPicker from "@/components/ColorSwatchPicker";
import DeleteCategoryButton from "@/components/DeleteCategoryButton";
import type { TaskCategory } from "@/lib/database.types";

export default function EditCategoryForm({
  eventId,
  category,
}: {
  eventId: string;
  category: TaskCategory;
}) {
  const [editing, setEditing] = useState(false);
  const dot = categoryTheme(category.color).dot;

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${dot.className}`} style={dot.style} />
          <span className="text-sm font-medium">{category.name}</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <button type="button" onClick={() => setEditing(true)} className="text-esn-blue hover:underline">
            Edit
          </button>
          <DeleteCategoryButton eventId={eventId} categoryId={category.id} />
        </div>
      </li>
    );
  }

  return (
    <li className="px-4 py-3">
      <form
        action={async (formData) => {
          await updateCategory(eventId, category.id, formData);
          setEditing(false);
        }}
        className="space-y-3"
      >
        <input
          name="name"
          required
          defaultValue={category.name}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
        <ColorSwatchPicker name="color" defaultValue={category.color} />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md bg-esn-blue text-white text-sm font-medium px-4 py-2 hover:bg-esn-blue/90"
          >
            Save
          </button>
          <button type="button" onClick={() => setEditing(false)} className="text-sm text-neutral-500 hover:underline">
            Cancel
          </button>
        </div>
      </form>
    </li>
  );
}
