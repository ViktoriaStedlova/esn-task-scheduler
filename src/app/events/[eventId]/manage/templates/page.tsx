import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { createTemplate } from "@/app/events/actions";
import { CategoryDot } from "@/components/TaskForm";
import DeleteTemplateButton from "@/components/DeleteTemplateButton";

export default async function TemplatesPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: templates }, { data: categories }] = await Promise.all([
    supabase
      .from("task_templates")
      .select("*, task_categories(id, name, color)")
      .eq("event_id", eventId)
      .order("title"),
    supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
  ]);

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-8">
      <h2 className="text-lg font-semibold">Task templates</h2>
      <p className="text-sm text-neutral-600 -mt-6">
        Reusable blueprints for tasks that recur across the event — pick one when creating a
        task and just fill in the time and who&apos;s doing it.
      </p>

      <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
        <h3 className="font-medium text-sm">New template</h3>
        <form action={createTemplate.bind(null, eventId)} className="space-y-3">
          <input
            name="title"
            required
            placeholder="e.g. Breakfast duty"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <input
            name="location"
            placeholder="Location (optional)"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <select
            name="category_id"
            defaultValue=""
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">No category</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <textarea
            name="description"
            rows={2}
            placeholder="Optional notes"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2 hover:bg-esn-blue/90"
          >
            Add template
          </button>
        </form>
      </div>

      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {(templates ?? []).map((template) => (
          <li key={template.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <CategoryDot category={template.task_categories} />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{template.title}</p>
                {template.location && (
                  <p className="text-xs text-neutral-500 truncate">{template.location}</p>
                )}
              </div>
            </div>
            <DeleteTemplateButton eventId={eventId} templateId={template.id} />
          </li>
        ))}
        {(templates ?? []).length === 0 && (
          <li className="px-4 py-6 text-sm text-neutral-500 text-center">No templates yet.</li>
        )}
      </ul>
    </main>
  );
}
