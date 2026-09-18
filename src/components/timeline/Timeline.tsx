"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { formatTime } from "@/lib/time";
import { categoryColorClasses } from "@/lib/colors";
import type { Task, TaskCategory } from "@/lib/database.types";

interface Member {
  id: string;
  name: string;
  role: string;
}

const PX_PER_MIN = 1;

function minutesSinceMidnight(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export default function Timeline({
  eventId,
  eventStartDate,
  eventEndDate,
  members,
  initialTasks,
  categories,
  isOrganizer,
}: {
  eventId: string;
  eventStartDate: string;
  eventEndDate: string;
  members: Member[];
  initialTasks: Task[];
  categories: TaskCategory[];
  isOrganizer: boolean;
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const categoryById = useMemo(() => {
    const map = new Map<string, TaskCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const days = useMemo(
    () => eachDayOfInterval({ start: parseISO(eventStartDate), end: parseISO(eventEndDate) }),
    [eventStartDate, eventEndDate]
  );

  const [selectedDay, setSelectedDay] = useState(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const withinEvent = days.some((d) => format(d, "yyyy-MM-dd") === today);
    return withinEvent ? today : format(days[0] ?? new Date(), "yyyy-MM-dd");
  });
  const [rangeStart, setRangeStart] = useState("00:00");
  const [rangeEnd, setRangeEnd] = useState("23:59");
  const [selectedPeople, setSelectedPeople] = useState<string[]>(members.map((m) => m.id));
  const [peoplePickerOpen, setPeoplePickerOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`event-${eventId}-tasks`)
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
            const exists = prev.some((t) => t.id === row.id);
            return exists ? prev.map((t) => (t.id === row.id ? row : t)) : [...prev, row];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  const rangeStartMin = timeToMinutes(rangeStart);
  const rangeEndMin = Math.max(timeToMinutes(rangeEnd), rangeStartMin + 60);
  const totalMinutes = rangeEndMin - rangeStartMin;

  const hourMarks = useMemo(() => {
    const marks: number[] = [];
    for (let m = Math.ceil(rangeStartMin / 60) * 60; m <= rangeEndMin; m += 60) marks.push(m);
    return marks;
  }, [rangeStartMin, rangeEndMin]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.deleted_at) return false;
      if (!t.assigned_to) return false;
      if (!selectedPeople.includes(t.assigned_to)) return false;
      return format(new Date(t.start_time), "yyyy-MM-dd") === selectedDay;
    });
  }, [tasks, selectedDay, selectedPeople]);

  const columns = members.filter((m) => selectedPeople.includes(m.id));

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="border-b border-neutral-200 px-4 py-2 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <span className="text-neutral-500">Day</span>
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            className="rounded border border-neutral-300 px-2 py-1"
          >
            {days.map((d) => {
              const value = format(d, "yyyy-MM-dd");
              return (
                <option key={value} value={value}>
                  {format(d, "EEE d MMM")}
                </option>
              );
            })}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <span className="text-neutral-500">From</span>
          <input
            type="time"
            value={rangeStart}
            onChange={(e) => setRangeStart(e.target.value)}
            className="rounded border border-neutral-300 px-2 py-1"
          />
        </label>
        <label className="flex items-center gap-1.5">
          <span className="text-neutral-500">To</span>
          <input
            type="time"
            value={rangeEnd}
            onChange={(e) => setRangeEnd(e.target.value)}
            className="rounded border border-neutral-300 px-2 py-1"
          />
        </label>
        <div className="relative">
          <button
            type="button"
            onClick={() => setPeoplePickerOpen((v) => !v)}
            className="rounded border border-neutral-300 px-2 py-1"
          >
            People ({selectedPeople.length}/{members.length})
          </button>
          {peoplePickerOpen && (
            <div className="absolute z-20 mt-1 w-56 max-h-64 overflow-auto rounded border border-neutral-200 bg-white shadow-lg p-2 space-y-1">
              <div className="flex justify-between text-xs pb-1 border-b border-neutral-100 mb-1">
                <button
                  type="button"
                  className="text-blue-600"
                  onClick={() => setSelectedPeople(members.map((m) => m.id))}
                >
                  All
                </button>
                <button type="button" className="text-blue-600" onClick={() => setSelectedPeople([])}>
                  None
                </button>
              </div>
              {members.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedPeople.includes(m.id)}
                    onChange={(e) => {
                      setSelectedPeople((prev) =>
                        e.target.checked ? [...prev, m.id] : prev.filter((id) => id !== m.id)
                      );
                    }}
                  />
                  {m.name}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {categories.length > 0 && (
        <div className="border-b border-neutral-200 px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
          {categories.map((c) => {
            const classes = categoryColorClasses(c.color);
            return (
              <span key={c.id} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${classes.dot}`} />
                {c.name}
              </span>
            );
          })}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <div className="flex min-w-max">
          <div className="sticky left-0 z-10 bg-white border-r border-neutral-200 w-14 shrink-0">
            <div className="h-10 border-b border-neutral-200 bg-white" />
            <div className="relative" style={{ height: totalMinutes * PX_PER_MIN }}>
              {hourMarks.map((m) => (
                <div
                  key={m}
                  className="absolute left-0 right-0 -translate-y-1/2 text-[11px] text-neutral-500 pr-1.5 text-right"
                  style={{ top: (m - rangeStartMin) * PX_PER_MIN }}
                >
                  {String(Math.floor(m / 60)).padStart(2, "0")}:00
                </div>
              ))}
            </div>
          </div>

          {columns.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-neutral-500 py-10">
              No people selected.
            </div>
          ) : (
            columns.map((member) => {
              const memberTasks = visibleTasks.filter((t) => t.assigned_to === member.id);
              return (
                <div key={member.id} className="w-40 shrink-0 border-r border-neutral-100">
                  <div className="h-10 border-b border-neutral-200 flex items-center justify-center px-2 text-xs font-medium text-center truncate bg-white">
                    {member.name}
                  </div>
                  <div className="relative" style={{ height: totalMinutes * PX_PER_MIN }}>
                    {hourMarks.map((m) => (
                      <div
                        key={m}
                        className="absolute left-0 right-0 border-t border-neutral-100"
                        style={{ top: (m - rangeStartMin) * PX_PER_MIN }}
                      />
                    ))}
                    {memberTasks.map((task) => {
                      const startMin = minutesSinceMidnight(task.start_time);
                      const endMin = minutesSinceMidnight(task.end_time);
                      const top = (startMin - rangeStartMin) * PX_PER_MIN;
                      const height = Math.max((endMin - startMin) * PX_PER_MIN, 22);
                      const classes = categoryColorClasses(
                        task.category_id ? categoryById.get(task.category_id)?.color : undefined
                      );
                      const block = (
                        <div
                          className={`absolute left-0.5 right-0.5 rounded-md ${classes.bg} border ${classes.border} ${classes.text} text-[11px] px-1.5 py-1 overflow-hidden hover:brightness-95 transition-[filter]`}
                          style={{ top, height }}
                        >
                          <p className="font-medium truncate">{task.title}</p>
                          <p className="truncate opacity-80">
                            {formatTime(task.start_time)}–{formatTime(task.end_time)}
                            {task.location ? ` · ${task.location}` : ""}
                          </p>
                        </div>
                      );
                      return isOrganizer ? (
                        <Link key={task.id} href={`/events/${eventId}/manage/tasks/${task.id}/edit`}>
                          {block}
                        </Link>
                      ) : (
                        <div key={task.id}>{block}</div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
