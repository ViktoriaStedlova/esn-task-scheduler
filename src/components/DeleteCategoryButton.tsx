"use client";

import { useTransition } from "react";
import { deleteCategory } from "@/app/events/actions";

export default function DeleteCategoryButton({
  eventId,
  categoryId,
}: {
  eventId: string;
  categoryId: string;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (!confirm("Delete this category? Tasks using it will become uncategorized.")) return;
        startTransition(() => deleteCategory(eventId, categoryId));
      }}
      className="text-red-600 hover:underline disabled:opacity-50"
    >
      Delete
    </button>
  );
}
