import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { createCategory } from "@/app/events/actions";
import { categoryColorClasses } from "@/lib/colors";
import ColorSwatchPicker from "@/components/ColorSwatchPicker";
import DeleteCategoryButton from "@/components/DeleteCategoryButton";

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from("task_categories")
    .select("*")
    .eq("event_id", eventId)
    .order("name");

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-8">
      <h2 className="text-lg font-semibold">Categories</h2>

      <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
        <h3 className="font-medium text-sm">New category</h3>
        <form action={createCategory.bind(null, eventId)} className="space-y-3">
          <input
            name="name"
            required
            placeholder="e.g. Kitchen, Transport, Registration"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <ColorSwatchPicker name="color" />
          <button
            type="submit"
            className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2 hover:bg-esn-blue/90"
          >
            Add category
          </button>
        </form>
      </div>

      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {(categories ?? []).map((category) => {
          const classes = categoryColorClasses(category.color);
          return (
            <li key={category.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className={`h-3 w-3 rounded-full ${classes.dot}`} />
                <span className="text-sm font-medium">{category.name}</span>
              </div>
              <DeleteCategoryButton eventId={eventId} categoryId={category.id} />
            </li>
          );
        })}
        {(categories ?? []).length === 0 && (
          <li className="px-4 py-6 text-sm text-neutral-500 text-center">No categories yet.</li>
        )}
      </ul>
    </main>
  );
}
