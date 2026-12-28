-- Per-tool workspace tabs. 'draft' and 'published' are separate copies.
create table if not exists public.manual_tool_workspaces (
  tool_id text not null references public.manual_tools(id) on delete cascade,
  status text not null check (status in ('draft','published')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tool_id, status)
);
create table if not exists public.manual_tool_tabs (
  id text not null,
  tool_id text not null,
  status text not null,
  title_ja text not null default '', title_en text not null default '',
  description_ja text not null default '', description_en text not null default '',
  sort_order int not null default 0,
  is_visible boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id, status),
  foreign key (tool_id, status) references public.manual_tool_workspaces(tool_id, status) on delete cascade
);
create index if not exists manual_tool_tabs_tool on public.manual_tool_tabs(tool_id, status, sort_order);
create unique index if not exists manual_tool_tabs_one_default on public.manual_tool_tabs(tool_id, status) where is_default;
create table if not exists public.manual_tool_tab_content (
  tab_id text not null,
  status text not null,
  fields jsonb not null default '{}' check (jsonb_typeof(fields) = 'object'),
  images jsonb not null default '[]' check (jsonb_typeof(images) = 'array'),
  videos jsonb not null default '[]' check (jsonb_typeof(videos) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (tab_id, status),
  foreign key (tab_id, status) references public.manual_tool_tabs(id, status) on delete cascade
);

-- Open access, matching the other manual_* tables (the app has no login yet).
do $$ declare t text; begin
  foreach t in array array['manual_tool_workspaces','manual_tool_tabs','manual_tool_tab_content'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_all', t);
    execute format('create policy %I on public.%I for all using (true) with check (true)', t||'_all', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

create or replace function public.save_tool_workspace(p_tool_id text, p_enabled boolean, p_tabs jsonb, p_publish boolean)
returns void language plpgsql security invoker set search_path = public as $$
declare s text; t jsonb; i int;
begin
  foreach s in array (case when p_publish then array['draft','published'] else array['draft'] end) loop
    insert into manual_tool_workspaces(tool_id,status,enabled) values (p_tool_id,s,p_enabled)
      on conflict (tool_id,status) do update set enabled = excluded.enabled, updated_at = now();
    delete from manual_tool_tabs where tool_id = p_tool_id and status = s
      and id not in (select x->>'id' from jsonb_array_elements(p_tabs) x);
    update manual_tool_tabs set is_default = false where tool_id = p_tool_id and status = s;
    i := 0;
    for t in select * from jsonb_array_elements(p_tabs) loop
      insert into manual_tool_tabs(id,tool_id,status,title_ja,title_en,description_ja,description_en,sort_order,is_visible,is_default)
      values (t->>'id',p_tool_id,s,t->>'titleJa',t->>'titleEn',t->>'descJa',t->>'descEn',i,(t->>'visible')::boolean,(t->>'isDefault')::boolean)
      on conflict (id,status) do update set title_ja=excluded.title_ja, title_en=excluded.title_en,
        description_ja=excluded.description_ja, description_en=excluded.description_en, sort_order=excluded.sort_order,
        is_visible=excluded.is_visible, is_default=excluded.is_default, updated_at=now();
      insert into manual_tool_tab_content(tab_id,status,fields,images,videos)
      values (t->>'id',s,t->'fields',t->'images',t->'videos')
      on conflict (tab_id,status) do update set fields=excluded.fields, images=excluded.images, videos=excluded.videos, updated_at=now();
      i := i + 1;
    end loop;
  end loop;
end $$;
