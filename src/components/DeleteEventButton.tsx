"use client";

import { useState, useTransition } from "react";
import { deleteEvent } from "@/app/events/actions";

export default function DeleteEventButton({
  eventId,
  eventName,
}: {
  eventId: string;
  eventName: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isPending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-md border border-red-300 text-red-700 px-4 py-2 text-sm font-medium hover:bg-red-50"
      >
        Delete this event
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-red-800">
        This permanently deletes <span className="font-medium">{eventName}</span>, all of its
        tasks, categories, templates, and membership — for everyone. This cannot be undone.
      </p>
      <p className="text-sm text-neutral-600">
        Type the event name to confirm:{" "}
        <span className="font-medium text-neutral-900">{eventName}</span>
      </p>
      <input
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
        placeholder={eventName}
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={confirmText !== eventName || isPending}
          onClick={() => startTransition(() => deleteEvent(eventId))}
          className="rounded-md bg-red-600 text-white px-4 py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-40"
        >
          {isPending ? "Deleting…" : "Delete permanently"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setConfirmText("");
          }}
          className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
