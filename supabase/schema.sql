-- ESN Task Scheduler — full schema, RLS policies, triggers, and Realtime setup.
-- Run this once against a fresh Supabase project (SQL Editor, or `supabase db push`).

-- ============================================================================
-- Extensions
-- ============================================================================
create extension if not exists "pgcrypto";

-- ============================================================================
-- Tables
-- ============================================================================

-- id is not FK-linked to auth.users: real accounts get id = auth.users.id via the
-- trigger below, but organizers can also create "placeholder" profiles (a name only,
-- no auth account yet) to build out a schedule before volunteers have registered.
-- Once a placeholder's real owner joins, claim_placeholder_member() merges them.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null default '',
  nickname text,
  email text,
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  end_date date not null,
  location text,
  access_code text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.event_memberships (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'volunteer' check (role in ('organizer', 'volunteer')),
  created_at timestamptz not null default now(),
  unique (event_id, profile_id)
);

-- A named palette (plus optional custom hex) keeps every category readable
-- against the light task-block backgrounds used in the timeline in both themes.
create table public.task_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  -- A palette name, or any custom color as a #rrggbb hex string.
  color text not null default 'blue' check (
    color in ('blue', 'green', 'amber', 'red', 'purple', 'pink', 'teal', 'orange', 'indigo', 'slate')
    or color ~ '^#[0-9a-fA-F]{6}$'
  ),
  created_at timestamptz not null default now(),
  unique (event_id, name)
);

-- A reusable blueprint for a task (title/description/location/category) that
-- recurs across the event — organizers pick one and just add a time + assignee(s).
create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  title text not null,
  description text,
  location text,
  category_id uuid references public.task_categories (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  title text not null,
  description text,
  location text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  category_id uuid references public.task_categories (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  -- Optional: the one assignee who is accountable for the task (must be among its assignees).
  main_responsible_id uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_end_after_start check (end_time > start_time)
);

-- A task can have zero or more assignees (many-to-many), so it can be assigned to
-- multiple people at once as a single task rather than one row per person.
create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (task_id, profile_id)
);

create index tasks_event_id_idx on public.tasks (event_id);
create index tasks_event_time_idx on public.tasks (event_id, start_time);
create index tasks_category_id_idx on public.tasks (category_id);
create index task_assignees_profile_id_idx on public.task_assignees (profile_id);
create index task_categories_event_id_idx on public.task_categories (event_id);
create index task_templates_event_id_idx on public.task_templates (event_id);
create index event_memberships_event_id_idx on public.event_memberships (event_id);
create index event_memberships_profile_id_idx on public.event_memberships (profile_id);

-- Full row images on UPDATE/DELETE so Realtime payloads carry old + new values.
alter table public.tasks replica identity full;
alter table public.task_assignees replica identity full;

-- ============================================================================
-- updated_at trigger
-- ============================================================================

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- Auto-create a profile row whenever a new auth user signs up
-- ============================================================================

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- Helper functions (SECURITY DEFINER to avoid recursive RLS on event_memberships)
-- ============================================================================

create function public.is_event_member(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.event_memberships
    where event_id = p_event_id and profile_id = auth.uid()
  );
$$;

create function public.is_event_organizer(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.event_memberships
    where event_id = p_event_id and profile_id = auth.uid() and role = 'organizer'
  );
$$;

-- Join an event as a volunteer using its access code. SECURITY DEFINER because
-- a regular user has no SELECT access to events they aren't a member of yet.
create function public.join_event_by_access_code(p_access_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
begin
  select id into v_event_id from public.events where access_code = p_access_code;

  if v_event_id is null then
    raise exception 'Invalid access code';
  end if;

  insert into public.event_memberships (event_id, profile_id, role)
  values (v_event_id, auth.uid(), 'volunteer')
  on conflict (event_id, profile_id) do nothing;

  return v_event_id;
end;
$$;

grant execute on function public.join_event_by_access_code(text) to authenticated;

-- Merges a placeholder profile into a real, already-joined member of the same event:
-- reassigns the placeholder's tasks to the target profile, drops the placeholder's
-- membership, and removes the placeholder profile if it's not used anywhere else.
create function public.claim_placeholder_member(
  p_event_id uuid,
  p_placeholder_id uuid,
  p_target_profile_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_event_organizer(p_event_id) then
    raise exception 'Forbidden: organizer role required';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_placeholder_id and is_placeholder
  ) then
    raise exception 'Not a placeholder profile';
  end if;

  if not exists (
    select 1 from public.event_memberships
    where event_id = p_event_id and profile_id = p_placeholder_id
  ) then
    raise exception 'Placeholder is not a member of this event';
  end if;

  if not exists (
    select 1 from public.event_memberships
    where event_id = p_event_id and profile_id = p_target_profile_id
  ) then
    raise exception 'Target user is not a member of this event';
  end if;

  -- Move the placeholder's task assignments to the target, skipping any task
  -- where the target is already an assignee (would otherwise violate the
  -- task_assignees primary key).
  update public.task_assignees ta
    set profile_id = p_target_profile_id
    where ta.profile_id = p_placeholder_id
      and ta.task_id in (select id from public.tasks where event_id = p_event_id)
      and not exists (
        select 1 from public.task_assignees ta2
        where ta2.task_id = ta.task_id and ta2.profile_id = p_target_profile_id
      );

  delete from public.task_assignees
    where profile_id = p_placeholder_id
      and task_id in (select id from public.tasks where event_id = p_event_id);

  delete from public.event_memberships
    where event_id = p_event_id and profile_id = p_placeholder_id;

  if not exists (
    select 1 from public.event_memberships where profile_id = p_placeholder_id
  ) then
    delete from public.profiles where id = p_placeholder_id;
  end if;
end;
$$;

grant execute on function public.claim_placeholder_member(uuid, uuid, uuid) to authenticated;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_memberships enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_categories enable row level security;
alter table public.task_templates enable row level security;

-- profiles: visible to yourself and anyone who shares an event with you
-- (needed to render names in the timeline, member lists, assignment pickers).
create policy "profiles_select_self_or_event_peer"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.event_memberships mine
      join public.event_memberships theirs on theirs.event_id = mine.event_id
      where mine.profile_id = auth.uid() and theirs.profile_id = public.profiles.id
    )
  );

create policy "profiles_update_self"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Nicknames are organizer-managed (Manage -> Members), not self-service: an
-- organizer can update the profile of anyone who shares an event with them where
-- they organize.
create policy "profiles_update_by_event_organizer"
  on public.profiles for update
  using (
    exists (
      select 1
      from public.event_memberships target
      join public.event_memberships mine on mine.event_id = target.event_id
      where target.profile_id = public.profiles.id
        and mine.profile_id = auth.uid()
        and mine.role = 'organizer'
    )
  )
  with check (
    exists (
      select 1
      from public.event_memberships target
      join public.event_memberships mine on mine.event_id = target.event_id
      where target.profile_id = public.profiles.id
        and mine.profile_id = auth.uid()
        and mine.role = 'organizer'
    )
  );

-- Any signed-in user can create a placeholder profile (a name with no auth account
-- yet); this policy cannot be used to create or impersonate a real profile since
-- is_placeholder must be true.
create policy "profiles_insert_placeholder"
  on public.profiles for insert
  with check (is_placeholder = true);

-- events: visible to members; creatable by any signed-in user; editable by organizers.
-- The creator can also see the event before their organizer membership row exists yet
-- (needed for INSERT ... RETURNING right after creating the event, which Postgres RLS
-- checks against this SELECT policy too).
create policy "events_select_members"
  on public.events for select
  using (public.is_event_member(id) or created_by = auth.uid());

create policy "events_insert_authenticated"
  on public.events for insert
  with check (created_by = auth.uid());

create policy "events_update_organizers"
  on public.events for update
  using (public.is_event_organizer(id))
  with check (public.is_event_organizer(id));

-- Deleting an event cascades to its memberships, tasks, categories, and templates.
create policy "events_delete_organizers"
  on public.events for delete
  using (public.is_event_organizer(id));

-- event_memberships: members can see their event's roster; organizers manage it;
-- the event creator may bootstrap their own first (organizer) membership row.
create policy "memberships_select_event_peers"
  on public.event_memberships for select
  using (public.is_event_member(event_id));

create policy "memberships_insert_bootstrap_creator"
  on public.event_memberships for insert
  with check (
    profile_id = auth.uid()
    and role = 'organizer'
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.created_by = auth.uid()
    )
  );

create policy "memberships_manage_organizers"
  on public.event_memberships for all
  using (public.is_event_organizer(event_id))
  with check (public.is_event_organizer(event_id));

-- tasks: members read non-deleted tasks; organizers also read soft-deleted ones
-- (the "trash" / restore view); only organizers write.
create policy "tasks_select_members"
  on public.tasks for select
  using (
    public.is_event_member(event_id)
    and (deleted_at is null or public.is_event_organizer(event_id))
  );

create policy "tasks_insert_organizers"
  on public.tasks for insert
  with check (public.is_event_organizer(event_id));

create policy "tasks_update_organizers"
  on public.tasks for update
  using (public.is_event_organizer(event_id))
  with check (public.is_event_organizer(event_id));

-- task_assignees: a task can have several assignees; members can see who's assigned
-- to any task they can see; only organizers add/remove assignees.
create policy "task_assignees_select_members"
  on public.task_assignees for select
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_assignees.task_id and public.is_event_member(t.event_id)
    )
  );

create policy "task_assignees_manage_organizers"
  on public.task_assignees for all
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_assignees.task_id and public.is_event_organizer(t.event_id)
    )
  )
  with check (
    exists (
      select 1 from public.tasks t
      where t.id = task_assignees.task_id and public.is_event_organizer(t.event_id)
    )
  );

-- task_categories / task_templates: members read (needed to render category colors
-- on the shared calendar, which volunteers can also see); only organizers write.
create policy "task_categories_select_members"
  on public.task_categories for select
  using (public.is_event_member(event_id));

create policy "task_categories_manage_organizers"
  on public.task_categories for all
  using (public.is_event_organizer(event_id))
  with check (public.is_event_organizer(event_id));

create policy "task_templates_select_members"
  on public.task_templates for select
  using (public.is_event_member(event_id));

create policy "task_templates_manage_organizers"
  on public.task_templates for all
  using (public.is_event_organizer(event_id))
  with check (public.is_event_organizer(event_id));

-- ============================================================================
-- Realtime
-- ============================================================================

alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.task_assignees;
alter publication supabase_realtime add table public.event_memberships;
alter publication supabase_realtime add table public.task_categories;
