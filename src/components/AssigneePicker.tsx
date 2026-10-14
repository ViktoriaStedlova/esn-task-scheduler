"use client";

import { useState } from "react";
import { matchesSearch } from "@/lib/search";

interface Member {
  id: string;
  name: string;
}

/** The "Assign to" list with a name search. Rows that don't match are only hidden
 * (not removed), so people already ticked stay ticked and are still submitted. */
export default function AssigneePicker({
  members,
  defaultAssigneeIds,
  defaultMainId,
}: {
  members: Member[];
  defaultAssigneeIds: string[];
  defaultMainId: string | null;
}) {
  const [query, setQuery] = useState("");
  const visibleCount = members.filter((m) => matchesSearch(m.name, query)).length;

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name…"
        aria-label="Search people"
        className="mb-2 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
      />
      <div className="max-h-48 overflow-auto rounded-md border border-neutral-300 divide-y divide-neutral-100">
        {members.map((m) => (
          <div
            key={m.id}
            className={`flex items-center gap-2 px-3 py-2 text-sm ${
              matchesSearch(m.name, query) ? "" : "hidden"
            }`}
          >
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
                defaultChecked={defaultMainId === m.id}
              />
              Main
            </label>
          </div>
        ))}
        {members.length === 0 && <p className="px-3 py-2 text-sm text-neutral-400">No members yet.</p>}
        {members.length > 0 && visibleCount === 0 && (
          <p className="px-3 py-2 text-sm text-neutral-400">No one matches &ldquo;{query}&rdquo;.</p>
        )}
      </div>
      <label className="mt-2 flex items-center gap-1.5 text-xs text-neutral-500">
        <input type="radio" name="main_responsible" value="" defaultChecked={!defaultMainId} />
        No main responsible
      </label>
    </div>
  );
}
