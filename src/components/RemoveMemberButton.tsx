"use client";

import { useTransition } from "react";
import { removeMember } from "@/app/events/actions";

export default function RemoveMemberButton({
  eventId,
  membershipId,
}: {
  eventId: string;
  membershipId: string;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (!confirm("Remove this member from the event?")) return;
        startTransition(() => removeMember(eventId, membershipId));
      }}
      className="text-red-600 hover:underline disabled:opacity-50"
    >
      Remove
    </button>
  );
}
