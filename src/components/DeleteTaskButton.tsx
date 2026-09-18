"use client";

import { useTransition } from "react";
import { softDeleteTask } from "@/app/events/actions";

export default function DeleteTaskButton({ eventId, taskId }: { eventId: string; taskId: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (!confirm("Delete this task? It can be restored from Trash.")) return;
        startTransition(() => softDeleteTask(taskId, eventId));
      }}
      className="text-red-600 hover:underline disabled:opacity-50"
    >
      Delete
    </button>
  );
}
