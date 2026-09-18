"use client";

import { useRouter } from "next/navigation";
import type { TaskTemplate } from "@/lib/database.types";

export default function TemplatePicker({
  eventId,
  templates,
  selectedTemplateId,
}: {
  eventId: string;
  templates: TaskTemplate[];
  selectedTemplateId?: string;
}) {
  const router = useRouter();

  if (templates.length === 0) return null;

  return (
    <div>
      <label className="block text-sm font-medium mb-1" htmlFor="template">
        Start from a template <span className="text-neutral-400 font-normal">(optional)</span>
      </label>
      <select
        id="template"
        defaultValue={selectedTemplateId ?? ""}
        onChange={(e) => {
          const value = e.target.value;
          router.push(
            value
              ? `/events/${eventId}/manage/tasks/new?template=${value}`
              : `/events/${eventId}/manage/tasks/new`
          );
        }}
        className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
      >
        <option value="">Blank task</option>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
    </div>
  );
}
