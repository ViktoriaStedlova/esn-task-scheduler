import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import TaskForm from "@/components/TaskForm";
import TemplatePicker from "@/components/TemplatePicker";
import { createTask } from "@/app/events/actions";

export default async function NewTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ template?: string }>;
}) {
  const { eventId } = await params;
  const { template: templateId } = await searchParams;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: event }, { data: memberships }, { data: categories }, { data: templates }] =
    await Promise.all([
      supabase.from("events").select("start_date, end_date").eq("id", eventId).single(),
      supabase
        .from("event_memberships")
        .select("profiles(id, full_name, email, is_placeholder)")
        .eq("event_id", eventId),
      supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
      supabase.from("task_templates").select("*").eq("event_id", eventId).order("title"),
    ]);

  type MemberProfile = { id: string; full_name: string; email: string | null; is_placeholder: boolean };
  const members = (memberships ?? [])
    .map((m) => m.profiles as unknown as MemberProfile | null)
    .filter((p): p is MemberProfile => p !== null)
    .map((p) => ({ id: p.id, name: p.full_name || p.email || "Unnamed", isPlaceholder: p.is_placeholder }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const selectedTemplate = templateId
    ? (templates ?? []).find((t) => t.id === templateId)
    : undefined;

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-4">
      <h2 className="text-lg font-semibold">New task</h2>
      <TemplatePicker eventId={eventId} templates={templates ?? []} selectedTemplateId={templateId} />
      <TaskForm
        key={selectedTemplate?.id ?? "blank"}
        action={createTask.bind(null, eventId)}
        members={members}
        categories={categories ?? []}
        eventStartDate={event?.start_date ?? ""}
        eventEndDate={event?.end_date ?? ""}
        defaults={
          selectedTemplate
            ? {
                title: selectedTemplate.title,
                description: selectedTemplate.description,
                location: selectedTemplate.location,
                category_id: selectedTemplate.category_id,
              }
            : undefined
        }
        allowMultipleAssignees
        submitLabel="Create task"
      />
    </main>
  );
}
