import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { addMemberByEmail, updateMemberRole } from "@/app/events/actions";
import RemoveMemberButton from "@/components/RemoveMemberButton";

export default async function MembersPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: event }, { data: memberships }] = await Promise.all([
    supabase.from("events").select("access_code").eq("id", eventId).single(),
    supabase
      .from("event_memberships")
      .select("id, role, profiles(id, full_name, email)")
      .eq("event_id", eventId),
  ]);

  const members = (memberships ?? [])
    .map((m) => {
      const p = m.profiles as unknown as { id: string; full_name: string; email: string } | null;
      if (!p) return null;
      return { membershipId: m.id, role: m.role, name: p.full_name || p.email, email: p.email };
    })
    .filter((m): m is { membershipId: string; role: "organizer" | "volunteer"; name: string; email: string } => m !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-8">
      <div>
        <h2 className="text-lg font-semibold mb-2">Members</h2>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm">
          <p className="text-neutral-600">
            Share this access code so volunteers can join by entering it at sign-in:
          </p>
          <p className="text-2xl font-mono font-semibold tracking-widest mt-1">{event?.access_code}</p>
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
        <h3 className="font-medium text-sm">Invite by email</h3>
        <form action={addMemberByEmail.bind(null, eventId)} className="flex flex-wrap gap-2">
          <input
            name="email"
            type="email"
            required
            placeholder="volunteer@example.com"
            className="flex-1 min-w-[200px] rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <select name="role" defaultValue="volunteer" className="rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white">
            <option value="volunteer">Volunteer</option>
            <option value="organizer">Organizer</option>
          </select>
          <button type="submit" className="rounded-md bg-esn-blue text-white px-4 py-2 text-sm font-medium hover:bg-esn-blue/90">
            Invite
          </button>
        </form>
      </div>

      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {members.map((m) => (
          <li key={m.membershipId} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-medium">{m.name}</p>
              <p className="text-sm text-neutral-500">{m.email}</p>
            </div>
            <div className="flex items-center gap-3 text-sm shrink-0">
              <form action={updateMemberRole.bind(null, eventId, m.membershipId, m.role === "organizer" ? "volunteer" : "organizer")}>
                <button type="submit" className="text-esn-blue hover:underline">
                  {m.role === "organizer" ? "Make volunteer" : "Make organizer"}
                </button>
              </form>
              <RemoveMemberButton eventId={eventId} membershipId={m.membershipId} />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
