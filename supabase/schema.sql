create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.posts enable row level security;

grant select on table public.posts to anon, authenticated;
grant insert, update, delete on table public.posts to authenticated;

create policy "Anyone can read posts"
on public.posts for select
to anon, authenticated
using (true);

-- Only the invited site owner can modify posts.
create policy "Only admin can create posts"
on public.posts for insert
to authenticated
with check (auth.uid() = '80882993-ad18-4694-8abd-8e9323a85b91'::uuid);

create policy "Only admin can update posts"
on public.posts for update
to authenticated
using (auth.uid() = '80882993-ad18-4694-8abd-8e9323a85b91'::uuid)
with check (auth.uid() = '80882993-ad18-4694-8abd-8e9323a85b91'::uuid);

create policy "Only admin can delete posts"
on public.posts for delete
to authenticated
using (auth.uid() = '80882993-ad18-4694-8abd-8e9323a85b91'::uuid);
