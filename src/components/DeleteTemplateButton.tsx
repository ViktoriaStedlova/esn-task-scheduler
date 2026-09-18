"use client";

import { useTransition } from "react";
import { deleteTemplate } from "@/app/events/actions";

export default function DeleteTemplateButton({
  eventId,
  templateId,
}: {
  eventId: string;
  templateId: string;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (!confirm("Delete this template?")) return;
        startTransition(() => deleteTemplate(eventId, templateId));
      }}
      className="text-red-600 hover:underline disabled:opacity-50"
    >
      Delete
    </button>
  );
}
