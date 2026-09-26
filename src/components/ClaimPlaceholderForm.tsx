"use client";

import { useState, useTransition } from "react";
import { claimPlaceholder } from "@/app/events/actions";

export default function ClaimPlaceholderForm({
  eventId,
  placeholderId,
  registeredMembers,
}: {
  eventId: string;
  placeholderId: string;
  registeredMembers: { id: string; name: string }[];
}) {
  const [selected, setSelected] = useState("");
  const [isPending, startTransition] = useTransition();

  if (registeredMembers.length === 0) {
    return <span className="text-xs text-neutral-400">no registered members yet</span>;
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="rounded-md border border-neutral-300 px-2 py-1 text-sm bg-white"
      >
        <option value="">Link to…</option>
        {registeredMembers.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={!selected || isPending}
        onClick={() => {
          if (!selected) return;
          if (!confirm("Move all of this placeholder's tasks to the selected member?")) return;
          startTransition(() => claimPlaceholder(eventId, placeholderId, selected));
        }}
        className="text-esn-blue hover:underline disabled:opacity-40"
      >
        {isPending ? "Linking…" : "Link"}
      </button>
    </div>
  );
}
