import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEventMembership } from "@/lib/current-user";
import { formatDayLabel } from "@/lib/time";
import NavLink from "@/components/NavLink";

export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const supabase = await createClient();

  // Runs alongside the profile+membership check (getEventMembership) rather than
  // after it — the event row doesn't depend on knowing who's asking.
  const [membership, { data: event }] = await Promise.all([
    getEventMembership(eventId),
    supabase.from("events").select("*").eq("id", eventId).single(),
  ]);

  if (!membership) notFound();
  if (!event) notFound();

  const isOrganizer = membership.role === "organizer";

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <header className="border-b border-neutral-200">
        <div className="max-w-6xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <Link href="/events" className="text-xs text-neutral-500 hover:underline">
              ← All events
            </Link>
            <h1 className="font-semibold leading-tight">{event.name}</h1>
            <p className="text-xs text-neutral-500">
              {formatDayLabel(event.start_date)} – {formatDayLabel(event.end_date)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
          </div>
          {isOrganizer && (
            <span className="shrink-0 text-xs rounded-full bg-esn-magenta/10 text-esn-magenta px-2.5 py-1 font-medium">
              Organizer
            </span>
          )}
        </div>
        <nav className="max-w-6xl mx-auto w-full px-4 flex gap-1 text-sm">
          <NavLink href={`/events/${eventId}/calendar`}>Calendar</NavLink>
          <NavLink href={`/events/${eventId}/my-tasks`}>My tasks</NavLink>
          {isOrganizer && <NavLink href={`/events/${eventId}/manage`}>Manage</NavLink>}
          {isOrganizer && <NavLink href={`/events/${eventId}/available`}>Available</NavLink>}
        </nav>
      </header>
      <div className="flex-1 flex flex-col min-h-0">{children}</div>
    </div>
  );
}
