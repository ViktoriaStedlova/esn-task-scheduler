import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import {
  addMemberByEmail,
  addPlaceholderMember,
  updateMemberNickname,
  updateMemberRole,
} from "@/app/events/actions";
import RemoveMemberButton from "@/components/RemoveMemberButton";
import ClaimPlaceholderForm from "@/components/ClaimPlaceholderForm";
import { displayName } from "@/lib/profile";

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
      .select("id, role, profiles(id, full_name, nickname, email, is_placeholder)")
      .eq("event_id", eventId),
  ]);

  type MemberProfile = {
    id: string;
    full_name: string;
    nickname: string | null;
    email: string | null;
    is_placeholder: boolean;
  };
  const allMembers = (memberships ?? [])
    .map((m) => {
      const p = m.profiles as unknown as MemberProfile | null;
      if (!p) return null;
      return {
        membershipId: m.id,
        role: m.role,
        profileId: p.id,
        name: displayName(p),
        nickname: p.nickname,
        email: p.email,
        isPlaceholder: p.is_placeholder,
      };
    })
    .filter(
      (
        m
      ): m is {
        membershipId: string;
        role: "organizer" | "volunteer";
        profileId: string;
        name: string;
        nickname: string | null;
        email: string | null;
        isPlaceholder: boolean;
      } => m !== null
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const members = allMembers.filter((m) => !m.isPlaceholder);
  const placeholders = allMembers.filter((m) => m.isPlaceholder);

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

      <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
        <h3 className="font-medium text-sm">Add a placeholder person</h3>
        <p className="text-xs text-neutral-500">
          Don&apos;t have this volunteer&apos;s email yet? Add them by name (a nickname is
          fine) so you can build out the schedule now, then link them to a real account
          once they register and join.
        </p>
        <form action={addPlaceholderMember.bind(null, eventId)} className="flex flex-wrap gap-2">
          <input
            name="name"
            required
            placeholder="e.g. Zaki"
            className="flex-1 min-w-[200px] rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-50">
            Add
          </button>
        </form>
      </div>

      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {members.map((m) => (
          <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-medium">{m.name}</p>
              <p className="text-sm text-neutral-500">{m.email}</p>
            </div>
            <form
              action={updateMemberNickname.bind(null, eventId, m.profileId)}
              className="flex items-center gap-2"
            >
              <input
                name="nickname"
                defaultValue={m.nickname ?? ""}
                placeholder="Nickname"
                className="w-32 rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />
              <button type="submit" className="text-sm text-esn-blue hover:underline">
                Save
              </button>
            </form>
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
        {members.length === 0 && (
          <li className="px-4 py-6 text-sm text-neutral-500 text-center">No registered members yet.</li>
        )}
      </ul>

      {placeholders.length > 0 && (
        <div>
          <h3 className="font-medium text-sm text-neutral-500 mb-2">
            Not yet registered ({placeholders.length})
          </h3>
          <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
            {placeholders.map((p) => (
              <li key={p.membershipId} className="flex items-center justify-between gap-3 px-4 py-3">
                <p className="font-medium">{p.name}</p>
                <div className="flex items-center gap-3 text-sm shrink-0">
                  <ClaimPlaceholderForm
                    eventId={eventId}
                    placeholderId={p.profileId}
                    registeredMembers={members.map((m) => ({ id: m.profileId, name: m.name }))}
                  />
                  <RemoveMemberButton eventId={eventId} membershipId={p.membershipId} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
