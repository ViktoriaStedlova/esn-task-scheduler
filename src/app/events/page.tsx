import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/current-user";
import { createEvent, joinEventByCode } from "./actions";
import { formatDayLabel } from "@/lib/time";
import { displayName } from "@/lib/profile";

export default async function EventsPage() {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("event_memberships")
    .select("role, events(id, name, start_date, end_date, location)")
    .eq("profile_id", profile.id);

  const events = (memberships ?? [])
    .map((m) => ({ ...(m.events as unknown as {
      id: string; name: string; start_date: string; end_date: string; location: string | null;
    }), role: m.role }))
    .filter((e) => e.id)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  return (
    <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 space-y-10">
      <header>
        <h1 className="text-xl font-semibold">Your events</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Signed in as {displayName(profile)} ·{" "}
          <Link href="/account" className="text-esn-blue hover:underline">
            Edit profile
          </Link>
        </p>
      </header>

      {events.length > 0 ? (
        <ul className="space-y-2">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/events/${event.id}/calendar`}
                className="flex items-center justify-between rounded-lg border border-neutral-200 px-4 py-3 hover:border-esn-cyan hover:bg-esn-cyan/5 transition-colors"
              >
                <div>
                  <p className="font-medium">{event.name}</p>
                  <p className="text-sm text-neutral-600">
                    {formatDayLabel(event.start_date)} – {formatDayLabel(event.end_date)}
                    {event.location ? ` · ${event.location}` : ""}
                  </p>
                </div>
                <span className="text-xs uppercase tracking-wide text-neutral-500">
                  {event.role}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-600">
          You&apos;re not part of any event yet. Join one with an access code below, or
          create a new one.
        </p>
      )}

      <section className="grid sm:grid-cols-2 gap-6">
        <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
          <h2 className="font-medium text-sm">Join an event</h2>
          <form action={joinEventByCode} className="space-y-2">
            <input
              name="access_code"
              placeholder="Access code"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm uppercase tracking-widest"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2 hover:bg-esn-blue/90"
            >
              Join
            </button>
          </form>
        </div>

        <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
          <h2 className="font-medium text-sm">Create a new event</h2>
          <form action={createEvent} className="space-y-2">
            <input
              name="name"
              placeholder="Event name"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                name="start_date"
                type="date"
                required
                className="w-1/2 rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
              <input
                name="end_date"
                type="date"
                required
                className="w-1/2 rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              name="location"
              placeholder="Location (optional)"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2 hover:bg-esn-blue/90"
            >
              Create event
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
