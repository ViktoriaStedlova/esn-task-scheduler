"use client";

import { useEffect, useMemo, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { formatTaskRange, isNowWithin, isToday } from "@/lib/time";
import { categoryTheme } from "@/lib/colors";
import type { Task, TaskAssignee, TaskCategory } from "@/lib/database.types";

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
          // Only ever updates/removes a task already in my list — whether a task
          // becomes newly *mine* is decided by the task_assignees subscription below.
          setTasks((prev) => {
            if (payload.eventType === "DELETE") {
              const oldId = (payload.old as Partial<Task>).id;
              return prev.filter((t) => t.id !== oldId);
            }
            const row = payload.new as Task;
            if (row.deleted_at) return prev.filter((t) => t.id !== row.id);
            return prev.map((t) => (t.id === row.id ? row : t));
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "task_assignees",
          filter: `profile_id=eq.${profileId}`,
        },
        (payload: RealtimePostgresChangesPayload<TaskAssignee>) => {
          if (payload.eventType === "INSERT") {
            const { task_id } = payload.new as TaskAssignee;
            supabase
              .from("tasks")
              .select("*")
              .eq("id", task_id)
              .is("deleted_at", null)
              .single()
              .then(({ data }) => {
                if (!data) return;
                setTasks((prev) => (prev.some((t) => t.id === data.id) ? prev : [...prev, data]));
              });
          } else if (payload.eventType === "DELETE") {
            const { task_id } = payload.old as TaskAssignee;
            setTasks((prev) => prev.filter((t) => t.id !== task_id));
          }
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
                ? "border-esn-green bg-esn-green/10"
                : isNext
                ? "border-esn-cyan/50 bg-esn-cyan/5"
                : "border-neutral-200"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              {current && (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-green-800 bg-esn-green/15 rounded-full px-2 py-0.5">
                  Happening now
                </span>
              )}
              {isNext && (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-800 bg-esn-cyan/15 rounded-full px-2 py-0.5">
                  Next
                </span>
              )}
              {!current && !isNext && (
                <span className="text-[11px] uppercase tracking-wide text-neutral-400">
                  {isToday(task.start_time) ? "Today" : "Upcoming"}
                </span>
              )}
              {task.main_responsible_id === profileId && (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 bg-amber-100 rounded-full px-2 py-0.5">
                  Main responsible
                </span>
              )}
            </div>
            <p className="font-medium flex items-center gap-1.5">
              {task.category_id && (
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    categoryTheme(categoryById.get(task.category_id)?.color).dot.className
                  }`}
                  style={categoryTheme(categoryById.get(task.category_id)?.color).dot.style}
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
