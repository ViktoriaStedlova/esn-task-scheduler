"use client";

import { useEffect, useMemo, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { formatTaskRange, isNowWithin, isToday } from "@/lib/time";
import { categoryColorClasses } from "@/lib/colors";
import type { Task, TaskCategory } from "@/lib/database.types";

export default function MyTasksList({
  eventId,
  profileId,
  initialTasks,
  categories,
}: {
  eventId: string;
  profileId: string;
  initialTasks: Task[];
  categories: TaskCategory[];
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const categoryById = useMemo(() => {
    const map = new Map<string, TaskCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`event-${eventId}-my-tasks`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `event_id=eq.${eventId}` },
        (payload: RealtimePostgresChangesPayload<Task>) => {
          setTasks((prev) => {
            if (payload.eventType === "DELETE") {
              const oldId = (payload.old as Partial<Task>).id;
              return prev.filter((t) => t.id !== oldId);
            }
            const row = payload.new as Task;
            const stillMine = row.assigned_to === profileId && !row.deleted_at;
            const exists = prev.some((t) => t.id === row.id);

            if (!stillMine) return prev.filter((t) => t.id !== row.id);
            if (exists) return prev.map((t) => (t.id === row.id ? row : t));
            return [...prev, row];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, profileId]);

  const sorted = useMemo(
    () => [...tasks].sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [tasks]
  );

  // Refreshed periodically (not read directly during render) so "happening now" / "next"
  // status stays accurate without violating React's component-purity rules.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const nextTaskId = useMemo(() => {
    const upcoming = sorted.find(
      (t) => isNowWithin(t.start_time, t.end_time) || new Date(t.start_time).getTime() > now
    );
    return upcoming?.id;
  }, [sorted, now]);

  if (sorted.length === 0) {
    return (
      <main className="flex-1 flex items-center justify-center px-4">
        <p className="text-sm text-neutral-500">You have no assigned tasks yet.</p>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-3">
      {sorted.map((task) => {
        const current = now >= new Date(task.start_time).getTime() && now <= new Date(task.end_time).getTime();
        const isNext = task.id === nextTaskId && !current;
        return (
          <div
            key={task.id}
            className={`rounded-lg border p-4 ${
              current
                ? "border-blue-500 bg-blue-50"
                : isNext
                ? "border-blue-200 bg-blue-50/40"
                : "border-neutral-200"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              {current && (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 bg-blue-100 rounded-full px-2 py-0.5">
                  Happening now
                </span>
              )}
              {isNext && (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-600 bg-blue-100/60 rounded-full px-2 py-0.5">
                  Next
                </span>
              )}
              {!current && !isNext && (
                <span className="text-[11px] uppercase tracking-wide text-neutral-400">
                  {isToday(task.start_time) ? "Today" : "Upcoming"}
                </span>
              )}
            </div>
            <p className="font-medium flex items-center gap-1.5">
              {task.category_id && (
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    categoryColorClasses(categoryById.get(task.category_id)?.color).dot
                  }`}
                />
              )}
              {task.title}
            </p>
            <p className="text-sm text-neutral-600">{formatTaskRange(task.start_time, task.end_time)}</p>
            {task.location && <p className="text-sm text-neutral-600">{task.location}</p>}
            {task.description && (
              <p className="text-sm text-neutral-500 mt-1">{task.description}</p>
            )}
          </div>
        );
      })}
    </main>
  );
}
