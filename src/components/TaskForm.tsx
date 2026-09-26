import { format } from "date-fns";
import type { Task, TaskCategory } from "@/lib/database.types";
import { categoryColorClasses } from "@/lib/colors";

interface Member {
  id: string;
  name: string;
}

interface Defaults {
  title?: string;
  description?: string | null;
  location?: string | null;
  category_id?: string | null;
}

function toLocalInputValue(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

export default function TaskForm({
  action,
  members,
  categories,
  task,
  defaults,
  allowMultipleAssignees = false,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  members: Member[];
  categories: TaskCategory[];
  task?: Task;
  defaults?: Defaults;
  allowMultipleAssignees?: boolean;
  submitLabel: string;
}) {
  const initial = task ?? defaults ?? {};

  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          defaultValue={initial.title}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Breakfast duty"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="start_time">
            Start
          </label>
          <input
            id="start_time"
            name="start_time"
            type="datetime-local"
            required
            defaultValue={task ? toLocalInputValue(task.start_time) : undefined}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="end_time">
            End
          </label>
          <input
            id="end_time"
            name="end_time"
            type="datetime-local"
            required
            defaultValue={task ? toLocalInputValue(task.end_time) : undefined}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="location">
          Location
        </label>
        <input
          id="location"
          name="location"
          defaultValue={initial.location ?? ""}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Room X"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="category_id">
          Category
        </label>
        <select
          id="category_id"
          name="category_id"
          defaultValue={initial.category_id ?? ""}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {allowMultipleAssignees ? (
        <div>
          <span className="block text-sm font-medium mb-1">Assign to</span>
          <p className="text-xs text-neutral-500 mb-2">
            Select one or more people to create this task for each of them at once. Leave
            everyone unchecked to create it unassigned.
          </p>
          <div className="max-h-48 overflow-auto rounded-md border border-neutral-300 divide-y divide-neutral-100">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                <input type="checkbox" name="assigned_to" value={m.id} />
                {m.name}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="assigned_to">
            Assigned to
          </label>
          <select
            id="assigned_to"
            name="assigned_to"
            defaultValue={task?.assigned_to ?? ""}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={initial.description ?? ""}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Optional notes"
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2.5 hover:bg-esn-blue/90"
      >
        {submitLabel}
      </button>
    </form>
  );
}

export function CategoryDot({
  category,
}: {
  category: Pick<TaskCategory, "name" | "color"> | null | undefined;
}) {
  const classes = categoryColorClasses(category?.color);
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${classes.dot}`} title={category?.name} />;
}
