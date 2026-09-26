import Link from "next/link";
import { requireProfile } from "@/lib/current-user";
import { updateNickname } from "./actions";

export default async function AccountPage() {
  const profile = await requireProfile();

  return (
    <main className="flex-1 max-w-sm mx-auto w-full px-4 py-10 space-y-6">
      <div>
        <Link href="/events" className="text-xs text-neutral-500 hover:underline">
          ← All events
        </Link>
        <h1 className="text-xl font-semibold mt-1">Your profile</h1>
        <p className="text-sm text-neutral-600">
          {profile.full_name || "No name set"} · {profile.email}
        </p>
      </div>

      <form action={updateNickname} className="space-y-4">
        <div>
          <label htmlFor="nickname" className="block text-sm font-medium mb-1">
            Nickname
          </label>
          <input
            id="nickname"
            name="nickname"
            defaultValue={profile.nickname ?? ""}
            placeholder="What should people see instead of your name?"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-esn-cyan"
          />
          <p className="text-xs text-neutral-400 mt-1">
            Shown everywhere in the app instead of your full name — on the calendar, task
            lists, and member lists. Leave blank to use your full name.
          </p>
        </div>

        <button
          type="submit"
          className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2.5 hover:bg-esn-blue/90"
        >
          Save
        </button>
      </form>
    </main>
  );
}
