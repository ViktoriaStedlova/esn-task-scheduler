"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { duplicateTask } from "@/app/events/actions";

export default function DuplicateTaskButton({
  eventId,
  taskId,
  className,
}: {
  eventId: string;
  taskId: string;
  className?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const newTaskId = await duplicateTask(eventId, taskId);
          router.push(`/events/${eventId}/manage/tasks/${newTaskId}/edit`);
        });
      }}
      className={className ?? "text-esn-blue hover:underline disabled:opacity-50"}
    >
      {isPending ? "Duplicating…" : "Duplicate"}
    </button>
  );
}
