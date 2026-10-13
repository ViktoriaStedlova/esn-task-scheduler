import { formatInTimeZone } from "date-fns-tz";
import { EVENT_TZ, getEventDays } from "@/lib/time";
import type { Task, TaskCategory } from "@/lib/database.types";
import { categoryTheme } from "@/lib/colors";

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

export default function TaskForm({
  action,
  members,
  categories,
  eventStartDate,
  eventEndDate,
  task,
  defaults,
  defaultAssigneeIds = [],
  submitLabel,
}: {
  action: (formData: FormData) => void;
  members: Member[];
  categories: TaskCategory[];
  eventStartDate: string;
  eventEndDate: string;
  task?: Task;
  defaults?: Defaults;
  defaultAssigneeIds?: string[];
  submitLabel: string;
}) {
  const initial = task ?? defaults ?? {};
  const days = getEventDays(eventStartDate, eventEndDate);
  const defaultStartDay = task ? formatInTimeZone(task.start_time, EVENT_TZ, "yyyy-MM-dd") : days[0]?.value;
  const defaultEndDay = task ? formatInTimeZone(task.end_time, EVENT_TZ, "yyyy-MM-dd") : days[0]?.value;
  const defaultStartTime = task ? formatInTimeZone(task.start_time, EVENT_TZ, "HH:mm") : undefined;
  const defaultEndTime = task ? formatInTimeZone(task.end_time, EVENT_TZ, "HH:mm") : undefined;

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
          <label className="block text-sm font-medium mb-1" htmlFor="start_day">
            Start day
          </label>
          <select
            id="start_day"
            name="start_day"
            required
            defaultValue={defaultStartDay}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
          >
            {days.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="start_time_of_day">
            Start time
          </label>
          <input
            id="start_time_of_day"
            name="start_time_of_day"
            type="time"
            required
            defaultValue={defaultStartTime}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="end_day">
            End day
          </label>
          <select
            id="end_day"
            name="end_day"
            required
            defaultValue={defaultEndDay}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
          >
            {days.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="end_time_of_day">
            End time
          </label>
          <input
            id="end_time_of_day"
            name="end_time_of_day"
            type="time"
            required
            defaultValue={defaultEndTime}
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

      <div>
        <span className="block text-sm font-medium mb-1">Assign to</span>
        <p className="text-xs text-neutral-500 mb-2">
          Select one or more people — leave everyone unchecked to leave it unassigned. Use the
          &ldquo;Main&rdquo; circle to mark the person mainly responsible for the task (optional; it
          only applies to someone who is checked).
        </p>
        <div className="max-h-48 overflow-auto rounded-md border border-neutral-300 divide-y divide-neutral-100">
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <label className="flex flex-1 items-center gap-2">
                <input
                  type="checkbox"
                  name="assigned_to"
                  value={m.id}
                  defaultChecked={defaultAssigneeIds.includes(m.id)}
                />
                {m.name}
              </label>
              <label className="flex items-center gap-1 text-xs text-neutral-500" title="Main responsible">
                <input
                  type="radio"
                  name="main_responsible"
                  value={m.id}
                  defaultChecked={task?.main_responsible_id === m.id}
                />
                Main
              </label>
            </div>
          ))}
          {members.length === 0 && (
            <p className="px-3 py-2 text-sm text-neutral-400">No members yet.</p>
          )}
        </div>
        <label className="mt-2 flex items-center gap-1.5 text-xs text-neutral-500">
          <input type="radio" name="main_responsible" value="" defaultChecked={!task?.main_responsible_id} />
          No main responsible
        </label>
      </div>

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
  const dot = categoryTheme(category?.color).dot;
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${dot.className}`}
      style={dot.style}
      title={category?.name}
    />
  );
}
