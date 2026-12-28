alter table public.manual_categories add column if not exists is_hidden boolean not null default false;
alter table public.manual_categories add column if not exists page_id text;
alter table public.manual_tools add column if not exists opens text check (opens in ('tab','page'));
alter table public.manual_tools add column if not exists opens_tab_id text;
