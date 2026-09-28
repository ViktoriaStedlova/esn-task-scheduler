"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { EVENT_TZ, formatTime, getEventDays } from "@/lib/time";
import { categoryColorClasses } from "@/lib/colors";
import { duplicateTask } from "@/app/events/actions";
import type { Task, TaskAssignee, TaskCategory, TaskWithAssignees } from "@/lib/database.types";

interface Member {
  id: string;
  name: string;
  role: string;
}

const PX_PER_MIN = 1;

/** Minutes between `dayValue`'s midnight (in EVENT_TZ) and `iso`. Can exceed
 * 1440 for a task that runs past midnight into the next day. */
function minutesFromDayStart(iso: string, dayValue: string): number {
  const dayStart = fromZonedTime(`${dayValue}T00:00:00`, EVENT_TZ);
  return (new Date(iso).getTime() - dayStart.getTime()) / 60000;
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
  initialTasks: TaskWithAssignees[];
  categories: TaskCategory[];
  isOrganizer: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskWithAssignees[]>(initialTasks);
  const categoryById = useMemo(() => {
    const map = new Map<string, TaskCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.name);
    return map;
  }, [members]);

  const days = useMemo(() => getEventDays(eventStartDate, eventEndDate), [eventStartDate, eventEndDate]);

  const [selectedDay, setSelectedDay] = useState(() => {
    const today = formatInTimeZone(new Date(), EVENT_TZ, "yyyy-MM-dd");
    const withinEvent = days.some((d) => d.value === today);
    return withinEvent ? today : days[0]?.value ?? today;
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
            const existing = prev.find((t) => t.id === row.id);
            const merged: TaskWithAssignees = { ...row, assigneeIds: existing?.assigneeIds ?? [] };
            return existing ? prev.map((t) => (t.id === row.id ? merged : t)) : [...prev, merged];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "task_assignees" },
        (payload: RealtimePostgresChangesPayload<TaskAssignee>) => {
          setTasks((prev) => {
            if (payload.eventType === "INSERT") {
              const { task_id, profile_id } = payload.new as TaskAssignee;
              return prev.map((t) =>
                t.id === task_id && !t.assigneeIds.includes(profile_id)
                  ? { ...t, assigneeIds: [...t.assigneeIds, profile_id] }
                  : t
              );
            }
            if (payload.eventType === "DELETE") {
              const { task_id, profile_id } = payload.old as TaskAssignee;
              return prev.map((t) =>
                t.id === task_id
                  ? { ...t, assigneeIds: t.assigneeIds.filter((id) => id !== profile_id) }
                  : t
              );
            }
            return prev;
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
      return formatInTimeZone(t.start_time, EVENT_TZ, "yyyy-MM-dd") === selectedDay;
    });
  }, [tasks, selectedDay]);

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
            {days.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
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
                  className="text-esn-blue"
                  onClick={() => setSelectedPeople(members.map((m) => m.id))}
                >
                  All
                </button>
                <button type="button" className="text-esn-blue" onClick={() => setSelectedPeople([])}>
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
              const memberTasks = visibleTasks.filter((t) => t.assigneeIds.includes(member.id));
              return (
                <div key={member.id} className="w-40 shrink-0 border-r border-neutral-100">
                  <div className="h-10 border-b border-neutral-200 flex items-center justify-center px-2 text-center bg-white">
                    <span className="text-xs font-medium truncate w-full">{member.name}</span>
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
                      const startMin = minutesFromDayStart(task.start_time, selectedDay);
                      const endMin = minutesFromDayStart(task.end_time, selectedDay);
                      const top = (startMin - rangeStartMin) * PX_PER_MIN;
                      const height = Math.max((endMin - startMin) * PX_PER_MIN, 22);
                      const classes = categoryColorClasses(
                        task.category_id ? categoryById.get(task.category_id)?.color : undefined
                      );
                      const editHref = `/events/${eventId}/manage/tasks/${task.id}/edit`;
                      return (
                        <div
                          key={task.id}
                          role={isOrganizer ? "button" : undefined}
                          tabIndex={isOrganizer ? 0 : undefined}
                          onClick={isOrganizer ? () => router.push(editHref) : undefined}
                          onKeyDown={
                            isOrganizer
                              ? (e) => {
                                  if (e.key === "Enter") router.push(editHref);
                                }
                              : undefined
                          }
                          className={`absolute left-0.5 right-0.5 rounded-md ${classes.bg} border ${classes.border} ${classes.text} text-[11px] px-1.5 py-1 overflow-hidden hover:brightness-95 transition-[filter] ${
                            isOrganizer ? "cursor-pointer" : ""
                          }`}
                          style={{ top, height }}
                        >
                          {isOrganizer && (
                            <button
                              type="button"
                              title="Duplicate task"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateTask(eventId, task.id).then((newId) => {
                                  router.push(`/events/${eventId}/manage/tasks/${newId}/edit`);
                                });
                              }}
                              className="absolute top-0.5 right-0.5 h-4 w-4 flex items-center justify-center rounded bg-white/70 text-[10px] leading-none hover:bg-white"
                            >
                              ⧉
                            </button>
                          )}
                          <p className="font-medium truncate pr-4">{task.title}</p>
                          <p className="truncate opacity-80">
                            {formatTime(task.start_time)}–{formatTime(task.end_time)}
                            {task.location ? ` · ${task.location}` : ""}
                          </p>
                          <span
                            className={`inline-block mt-0.5 max-w-full truncate rounded ${classes.chip} text-white text-[10px] leading-tight px-1 py-0.5`}
                          >
                            {task.assigneeIds.map((id) => memberNameById.get(id) ?? "?").join(", ")}
                          </span>
                        </div>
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
