"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { EVENT_TZ, formatTaskRange, formatTime, getEventDays } from "@/lib/time";
import { categoryTheme } from "@/lib/colors";
import { matchesSearch } from "@/lib/search";
import { duplicateTask } from "@/app/events/actions";
import type { Task, TaskAssignee, TaskCategory, TaskWithAssignees } from "@/lib/database.types";

interface Member {
  id: string;
  name: string;
  role: string;
}

// Pixels per minute of the day: tall enough that 10-15 minute tasks stay readable.
const zoom = 1.5;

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

const TITLE_PREFIX = /^(Ing|Mgr|Bc|MUDr|JUDr|PhDr|RNDr|MVDr|Doc|Prof)\.\s*/i;
/** First name only, for compact display inside narrow task blocks. */
function shortName(name: string): string {
  const stripped = name.replace(TITLE_PREFIX, "");
  return stripped.split(" ")[0] || stripped;
}

function storageKey(eventId: string): string {
  return `esn-timeline-view-${eventId}`;
}

function readStoredView(eventId: string): { day?: string; from?: string; to?: string } {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(eventId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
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
  const [peopleQuery, setPeopleQuery] = useState("");
  const [infoTask, setInfoTask] = useState<TaskWithAssignees | null>(null);

  // Restore the last-used day/time range after mount (client-only, so the
  // server-rendered HTML always matches the client's first render).
  useEffect(() => {
    const stored = readStoredView(eventId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time rehydration from localStorage
    if (stored.day && days.some((d) => d.value === stored.day)) setSelectedDay(stored.day);
    if (stored.from) setRangeStart(stored.from);
    if (stored.to) setRangeEnd(stored.to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey(eventId),
        JSON.stringify({ day: selectedDay, from: rangeStart, to: rangeEnd })
      );
    } catch {
      // ignore — per-viewer convenience only
    }
  }, [eventId, selectedDay, rangeStart, rangeEnd]);

  useEffect(() => {
    const supabase = createClient();

    // Saving one task fires a burst of realtime events (the task row plus one per
    // assignee change). Apply a burst in a single render instead of one per event.
    let queue: Array<(prev: TaskWithAssignees[]) => TaskWithAssignees[]> = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const enqueue = (fn: (prev: TaskWithAssignees[]) => TaskWithAssignees[]) => {
      queue.push(fn);
      if (timer) return;
      timer = setTimeout(() => {
        const fns = queue;
        queue = [];
        timer = null;
        setTasks((prev) => fns.reduce((acc, f) => f(acc), prev));
      }, 60);
    };

    const channel = supabase
      .channel(`event-${eventId}-tasks`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `event_id=eq.${eventId}` },
        (payload: RealtimePostgresChangesPayload<Task>) => {
          enqueue((prev) => {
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
          enqueue((prev) => {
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
      if (timer) clearTimeout(timer);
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

  const tasksByMember = useMemo(() => {
    const map = new Map<string, TaskWithAssignees[]>();
    for (const t of visibleTasks) {
      for (const id of t.assigneeIds) {
        const list = map.get(id);
        if (list) list.push(t);
        else map.set(id, [t]);
      }
    }
    return map;
  }, [visibleTasks]);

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
            <div className="absolute z-40 mt-1 w-60 max-h-72 overflow-auto rounded border border-neutral-200 bg-white shadow-lg p-2 space-y-1">
              <input
                type="search"
                value={peopleQuery}
                onChange={(e) => setPeopleQuery(e.target.value)}
                placeholder="Search by name…"
                aria-label="Search people"
                className="mb-1 w-full rounded border border-neutral-300 px-2 py-1 text-sm"
              />
              <div className="flex justify-between text-xs pb-1 border-b border-neutral-100 mb-1">
                <button
                  type="button"
                  className="text-esn-blue"
                  onClick={() => {
                    const ids = members.filter((m) => matchesSearch(m.name, peopleQuery)).map((m) => m.id);
                    setSelectedPeople((prev) => [...new Set([...prev, ...ids])]);
                  }}
                >
                  {peopleQuery ? "Select shown" : "All"}
                </button>
                <button
                  type="button"
                  className="text-esn-blue"
                  onClick={() => {
                    const ids = new Set(
                      members.filter((m) => matchesSearch(m.name, peopleQuery)).map((m) => m.id)
                    );
                    setSelectedPeople((prev) => prev.filter((id) => !ids.has(id)));
                  }}
                >
                  {peopleQuery ? "Hide shown" : "None"}
                </button>
              </div>
              {members
                .filter((m) => matchesSearch(m.name, peopleQuery))
                .map((m) => (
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
            const dot = categoryTheme(c.color).dot;
            return (
              <span key={c.id} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${dot.className}`} style={dot.style} />
                {c.name}
              </span>
            );
          })}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <div className="flex min-w-max">
          <div className="sticky left-0 z-20 bg-white border-r border-neutral-200 w-14 shrink-0">
            <div className="sticky top-0 z-20 h-10 border-b border-neutral-200 bg-white" />
            <div className="relative" style={{ height: totalMinutes * zoom }}>
              {hourMarks.map((m) => (
                <div
                  key={m}
                  className="absolute left-0 right-0 -translate-y-1/2 text-[11px] text-neutral-500 pr-1.5 text-right"
                  style={{ top: (m - rangeStartMin) * zoom }}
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
              const memberTasks = tasksByMember.get(member.id) ?? [];
              return (
                <div key={member.id} className="w-40 shrink-0 border-r border-neutral-100">
                  <div className="sticky top-0 z-10 h-10 border-b border-neutral-200 flex items-center justify-center px-2 text-center bg-white">
                    <span className="text-xs font-medium truncate w-full">{member.name}</span>
                  </div>
                  <div className="relative" style={{ height: totalMinutes * zoom }}>
                    {hourMarks.map((m) => (
                      <div
                        key={m}
                        className="absolute left-0 right-0 border-t border-neutral-100"
                        style={{ top: (m - rangeStartMin) * zoom }}
                      />
                    ))}
                    {memberTasks.map((task) => {
                      const startMin = minutesFromDayStart(task.start_time, selectedDay);
                      const endMin = minutesFromDayStart(task.end_time, selectedDay);
                      const top = (startMin - rangeStartMin) * zoom;
                      const height = Math.max((endMin - startMin) * zoom, 14);
                      const compact = height < 34;
                      const theme = categoryTheme(
                        task.category_id ? categoryById.get(task.category_id)?.color : undefined
                      );
                      const editHref = `/events/${eventId}/manage/tasks/${task.id}/edit`;
                      // Main responsible person first, marked with a star.
                      const orderedIds = [...task.assigneeIds].sort(
                        (a, b) => Number(b === task.main_responsible_id) - Number(a === task.main_responsible_id)
                      );
                      const assigneeNames = orderedIds.map(
                        (id) => `${id === task.main_responsible_id ? "★ " : ""}${memberNameById.get(id) ?? "?"}`
                      );
                      const canStackNames = height >= 45 && assigneeNames.length > 0;
                      const showButtons = isOrganizer && !compact;
                      return (
                        <div
                          key={task.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setInfoTask(task)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setInfoTask(task);
                          }}
                          className={`absolute left-0.5 right-0.5 rounded-md ${theme.block.className} text-[11px] ${compact ? "px-1.5 py-0 leading-[14px]" : "px-1.5 py-1"} overflow-hidden hover:brightness-95 transition-[filter] cursor-pointer`}
                          style={{ ...theme.block.style, top, height }}
                        >
                          {showButtons && (
                            <div className="absolute top-0.5 right-0.5 flex gap-0.5">
                              <button
                                type="button"
                                title="Edit task"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(editHref);
                                }}
                                className="h-4 w-4 flex items-center justify-center rounded bg-white/70 text-[10px] leading-none hover:bg-white"
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                title="Duplicate task"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  duplicateTask(eventId, task.id).then((newId) => {
                                    router.push(`/events/${eventId}/manage/tasks/${newId}/edit`);
                                  });
                                }}
                                className="h-4 w-4 flex items-center justify-center rounded bg-white/70 text-[10px] leading-none hover:bg-white"
                              >
                                ⧉
                              </button>
                            </div>
                          )}
                          {compact ? (
                            <p className="truncate font-medium">
                              {task.title}
                              <span className="ml-1 font-normal opacity-80">
                                {formatTime(task.start_time)}–{formatTime(task.end_time)}
                              </span>
                            </p>
                          ) : (
                            <>
                              <p className="font-medium truncate pr-8">{task.title}</p>
                              <p className="truncate opacity-80">
                                {formatTime(task.start_time)}–{formatTime(task.end_time)}
                                {task.location ? ` · ${task.location}` : ""}
                              </p>
                            </>
                          )}
                          {compact ? null : canStackNames ? (
                            <div className="mt-0.5 flex flex-wrap items-start gap-0.5 max-w-full">
                              {assigneeNames.map((n, i) => (
                                <span
                                  key={i}
                                  className={`inline-block max-w-full truncate rounded ${theme.chip.className} text-white text-[9px] leading-tight px-1 py-0.5`}
                                  style={theme.chip.style}
                                >
                                  {n.startsWith("★ ") ? `★ ${shortName(n.slice(2))}` : shortName(n)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            assigneeNames.length > 0 && (
                              <span
                                className={`inline-block mt-0.5 max-w-full truncate rounded ${theme.chip.className} text-white text-[10px] leading-tight px-1 py-0.5`}
                                style={theme.chip.style}
                              >
                                {assigneeNames.join(", ")}
                              </span>
                            )
                          )}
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

      {infoTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4"
          onClick={() => setInfoTask(null)}
        >
          <div
            className="w-full max-w-xs rounded-lg bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-sm">{infoTask.title}</h3>
              <button
                type="button"
                onClick={() => setInfoTask(null)}
                className="text-neutral-400 hover:text-neutral-600 text-lg leading-none"
              >
                &times;
              </button>
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              {formatTaskRange(infoTask.start_time, infoTask.end_time)}
              {infoTask.location ? ` · ${infoTask.location}` : ""}
            </p>
            {infoTask.description && (
              <p className="text-sm text-neutral-700 mt-2 whitespace-pre-wrap">{infoTask.description}</p>
            )}
            <div className="mt-3">
              <p className="text-xs font-medium text-neutral-500 mb-1">Assigned to</p>
              {infoTask.assigneeIds.length > 0 ? (
                <ul className="text-sm space-y-0.5">
                  {[...infoTask.assigneeIds]
                    .sort(
                      (a, b) =>
                        Number(b === infoTask.main_responsible_id) - Number(a === infoTask.main_responsible_id)
                    )
                    .map((id) => (
                      <li key={id}>
                        {id === infoTask.main_responsible_id && "★ "}
                        {memberNameById.get(id) ?? "?"}
                        {id === infoTask.main_responsible_id && (
                          <span className="ml-1 text-xs text-neutral-500">(main responsible)</span>
                        )}
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-400">Unassigned</p>
              )}
            </div>
            {isOrganizer && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/events/${eventId}/manage/tasks/${infoTask.id}/edit`)}
                  className="flex-1 rounded-md bg-esn-blue text-white text-sm font-medium py-2 hover:bg-esn-blue/90"
                >
                  Edit task
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = infoTask.id;
                    duplicateTask(eventId, id).then((newId) => {
                      router.push(`/events/${eventId}/manage/tasks/${newId}/edit`);
                    });
                  }}
                  className="rounded-md border border-neutral-300 text-sm font-medium px-3 py-2 hover:bg-neutral-50"
                >
                  Duplicate
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
