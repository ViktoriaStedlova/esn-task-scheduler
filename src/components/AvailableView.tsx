"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { EVENT_TZ, formatTime } from "@/lib/time";
import { categoryTheme } from "@/lib/colors";
import type { TaskCategory } from "@/lib/database.types";

interface Row {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  category_id: string | null;
  location: string | null;
  assigneeIds: string[];
}

const DEFAULT_CATEGORY_NAME = "Available at university";

export default function AvailableView({
  eventId,
  days,
  categories,
  tasks,
  memberNames,
}: {
  eventId: string;
  days: { value: string; label: string }[];
  categories: TaskCategory[];
  tasks: Row[];
  memberNames: Record<string, string>;
}) {
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Starts on "Available at university" when that category exists, otherwise on everything.
  const [selected, setSelected] = useState<string[]>(() => {
    const def = categories.find((c) => c.name === DEFAULT_CATEGORY_NAME);
    return def ? [def.id] : [];
  });
  const [day, setDay] = useState("all");
  const [atTime, setAtTime] = useState("");
  const [query, setQuery] = useState("");

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selected.length > 0 && (!t.category_id || !selected.includes(t.category_id))) return false;
      if (day !== "all" && formatInTimeZone(t.start_time, EVENT_TZ, "yyyy-MM-dd") !== day) return false;
      if (atTime) {
        // Compare clock times on the task's own day (all in the event's timezone).
        const start = formatInTimeZone(t.start_time, EVENT_TZ, "HH:mm");
        const end = formatInTimeZone(t.end_time, EVENT_TZ, "HH:mm");
        const crossesMidnight =
          formatInTimeZone(t.start_time, EVENT_TZ, "yyyy-MM-dd") !==
          formatInTimeZone(t.end_time, EVENT_TZ, "yyyy-MM-dd");
        const inside = crossesMidnight ? atTime >= start || atTime < end : atTime >= start && atTime < end;
        if (!inside) return false;
      }
      if (q) {
        const names = t.assigneeIds.map((id) => memberNames[id] ?? "").join(" ").toLowerCase();
        if (!names.includes(q) && !t.title.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, selected, day, atTime, query, memberNames]);

  const grouped = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const t of filtered) {
      const key = formatInTimeZone(t.start_time, EVENT_TZ, "yyyy-MM-dd");
      const list = map.get(key);
      if (list) list.push(t);
      else map.set(key, [t]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const dayLabel = (value: string) => days.find((d) => d.value === value)?.label ?? value;
  const peopleCount = useMemo(() => {
    const ids = new Set<string>();
    for (const t of filtered) for (const id of t.assigneeIds) ids.add(id);
    return ids.size;
  }, [filtered]);

  return (
    <main className="flex-1 overflow-auto">
      <div className="max-w-3xl mx-auto w-full px-4 py-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Available</h2>
          <p className="text-xs text-neutral-500">
            Filter tasks by category. By default it shows who is available at the university.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => {
            const on = selected.includes(c.id);
            const dot = categoryTheme(c.color).dot;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                  on
                    ? "border-esn-blue bg-esn-blue/10 text-esn-blue font-medium"
                    : "border-neutral-300 text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dot.className}`} style={dot.style} />
                {c.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSelected([])}
            className="rounded-full px-3 py-1 text-xs text-neutral-500 hover:underline"
          >
            All categories
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="text-xs text-neutral-500">
            Day
            <select
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-900"
            >
              <option value="all">All days</option>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-neutral-500">
            At time
            <input
              type="time"
              value={atTime}
              onChange={(e) => setAtTime(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-900"
            />
          </label>
          <label className="col-span-2 text-xs text-neutral-500 sm:col-span-1">
            Person or task
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-900"
            />
          </label>
        </div>

        <p className="text-sm text-neutral-600">
          {filtered.length} {filtered.length === 1 ? "task" : "tasks"} · {peopleCount}{" "}
          {peopleCount === 1 ? "person" : "people"}
          {(atTime || day !== "all") && (
            <button
              type="button"
              onClick={() => {
                setAtTime("");
                setDay("all");
              }}
              className="ml-3 text-xs text-esn-blue hover:underline"
            >
              Clear day and time
            </button>
          )}
        </p>

        {grouped.length === 0 && (
          <p className="rounded-lg border border-neutral-200 px-4 py-6 text-center text-sm text-neutral-500">
            Nothing matches these filters.
          </p>
        )}

        {grouped.map(([dayValue, rows]) => (
          <section key={dayValue} className="space-y-1.5">
            <h3 className="text-sm font-semibold">{dayLabel(dayValue)}</h3>
            <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
              {rows.map((t) => {
                const cat = t.category_id ? categoryById.get(t.category_id) : undefined;
                const dot = categoryTheme(cat?.color).dot;
                const names = t.assigneeIds.map((id) => memberNames[id] ?? "?").join(", ");
                return (
                  <li key={t.id} className="flex items-start gap-3 px-3 py-2 text-sm">
                    <span className="w-24 shrink-0 tabular-nums text-neutral-600">
                      {formatTime(t.start_time)}–{formatTime(t.end_time)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{names || "Unassigned"}</p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-neutral-500">
                        {cat && (
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${dot.className}`}
                            style={dot.style}
                          />
                        )}
                        {t.title}
                        {t.location ? ` · ${t.location}` : ""}
                      </p>
                    </div>
                    <Link
                      href={`/events/${eventId}/manage/tasks/${t.id}/edit`}
                      className="shrink-0 text-xs text-esn-blue hover:underline"
                    >
                      Edit
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
