create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 1 and 1000),
  page text not null default 'about',
  created_at timestamptz not null default now()
);

alter table public.posts add column if not exists page text not null default 'about';
alter table public.posts drop constraint if exists posts_page_check;
alter table public.posts add constraint posts_page_check
  check (page = 'about' or page ~ '^option-[1-5]$');
create index if not exists posts_page_created_at_idx on public.posts (page, created_at);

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
