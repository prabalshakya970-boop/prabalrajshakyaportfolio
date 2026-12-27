-- Supabase setup for the portfolio CMS.
-- Run the whole file once in: Supabase dashboard > SQL Editor > New query.
-- Safe to run again: it never drops or overwrites content.
--
-- Security model: only the website's server functions (which hold the secret
-- key) may touch these tables. Row Level Security is on with no policies, so the
-- public "anon"/publishable key can read and write nothing.

create table if not exists public.posts (
  slug             text primary key,
  title            text not null,
  meta_title       text not null default '',
  meta_description text not null default '',
  excerpt          text not null default '',
  cover_image      text not null default '',
  cover_alt        text not null default '',
  category         text not null default '',
  tags             text[] not null default '{}',
  author           text not null default '',
  author_title     text not null default '',
  body             text not null default '',
  faq              jsonb,
  sources          jsonb,
  read_time        text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  publish_date     timestamptz,
  scheduled_date   timestamptz,
  url              text not null default '',
  external         boolean not null default false,
  extra            jsonb not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.pages (
  slug             text primary key,
  title            text not null,
  meta_title       text not null default '',
  meta_description text not null default '',
  eyebrow          text not null default '',
  lead             text not null default '',
  hero_image       text not null default '',
  body             text not null default '',
  cta_heading      text not null default '',
  cta_subtext      text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'published')),
  external         boolean not null default false,
  extra            jsonb not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.case_studies (
  slug             text primary key,
  title            text not null,
  client_name      text not null default '',
  client_url       text not null default '',
  meta_title       text not null default '',
  meta_description text not null default '',
  excerpt          text not null default '',
  cover_image      text not null default '',
  cover_alt        text not null default '',
  category         text not null default '',
  author           text not null default '',
  body             text not null default '',
  read_time        text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'published')),
  publish_date     timestamptz,
  extra            jsonb not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Copy of every text field and list edited under a page name in /admin.
create table if not exists public.site_content (
  id         text primary key,
  value      text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  phone      text not null default '',
  website    text not null default '',
  message    text not null,
  source     text not null default '',
  sender_key text not null default '', -- one-way hash, used only for rate limiting
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_created_at_idx on public.messages (created_at desc);

create table if not exists public.cms_meta (
  key   text primary key,
  value text not null default ''
);

-- Earlier versions of everything edited in /admin (newest 25 kept per item).
create table if not exists public.revisions (
  id         bigint generated always as identity primary key,
  collection text not null,
  slug       text not null,
  title      text not null default '',
  data       jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists revisions_item_idx on public.revisions (collection, slug, id desc);

create or replace function public.prune_revisions() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.revisions r
  where r.collection = new.collection and r.slug = new.slug
    and r.id not in (
      select k.id from public.revisions k
      where k.collection = new.collection and k.slug = new.slug
      order by k.id desc limit 25
    );
  return null;
end $$;
drop trigger if exists prune_revisions on public.revisions;
create trigger prune_revisions after insert on public.revisions
  for each row execute function public.prune_revisions();

-- Media library: one row per file uploaded through /admin.
create table if not exists public.media (
  path       text primary key,
  url        text not null,
  name       text not null default '',
  size       integer not null default 0,
  created_at timestamptz not null default now()
);

-- Failed sign-ins, used to slow down password guessing.
create table if not exists public.login_attempts (
  id         bigint generated always as identity primary key,
  sender_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_idx on public.login_attempts (sender_key, created_at);

alter table public.revisions      enable row level security;
alter table public.media          enable row level security;
alter table public.login_attempts enable row level security;
alter table public.posts        enable row level security;
alter table public.pages        enable row level security;
alter table public.case_studies enable row level security;
alter table public.site_content enable row level security;
alter table public.messages     enable row level security;
alter table public.cms_meta     enable row level security;

revoke all on public.posts, public.pages, public.case_studies, public.site_content,
  public.messages, public.cms_meta, public.revisions, public.media, public.login_attempts
  from anon, authenticated;
grant select, insert, update, delete on public.posts, public.pages, public.case_studies,
  public.site_content, public.messages, public.cms_meta, public.revisions, public.media,
  public.login_attempts to service_role;

-- Image storage. Files are publicly readable by URL; only the server can upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
