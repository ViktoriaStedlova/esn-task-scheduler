import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const accessCode = searchParams.get("access_code");

  if (!code) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
  }

  if (accessCode) {
    const { data: eventId, error: joinError } = await supabase.rpc(
      "join_event_by_access_code",
      { p_access_code: accessCode }
    );
    if (!joinError && eventId) {
      return NextResponse.redirect(`${origin}/events/${eventId}/calendar`);
    }
  }

  return NextResponse.redirect(`${origin}/events`);
}
