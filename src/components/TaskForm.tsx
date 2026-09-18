import { format } from "date-fns";
import type { Task } from "@/lib/database.types";

interface Member {
  id: string;
  name: string;
}

function toLocalInputValue(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

export default function TaskForm({
  action,
  members,
  task,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  members: Member[];
  task?: Task;
  submitLabel: string;
}) {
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
          defaultValue={task?.title}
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
          defaultValue={task?.location ?? ""}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Room X"
        />
      </div>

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

      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={task?.description ?? ""}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Optional notes"
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-md bg-blue-600 text-white text-sm font-medium py-2.5 hover:bg-blue-700"
      >
        {submitLabel}
      </button>
    </form>
  );
}
