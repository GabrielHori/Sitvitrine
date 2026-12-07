create table if not exists public.portfolio_posts (
    id uuid primary key default gen_random_uuid(),
    title varchar(120) not null,
    category varchar(80) not null,
    description varchar(800) not null,
    image_path text not null,
    is_published boolean not null default false,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint portfolio_posts_title_not_blank check (length(btrim(title)) >= 2),
    constraint portfolio_posts_category_not_blank check (length(btrim(category)) >= 2),
    constraint portfolio_posts_description_not_blank check (length(btrim(description)) >= 5),
    constraint portfolio_posts_sort_order_valid check (sort_order between 0 and 10000)
);

create index if not exists portfolio_posts_public_order_idx
    on public.portfolio_posts (is_published, sort_order, created_at desc);

alter table public.portfolio_posts enable row level security;
revoke all on table public.portfolio_posts from public, anon, authenticated;
grant all on table public.portfolio_posts to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'portfolio-media',
    'portfolio-media',
    true,
    3145728,
    array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
    name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into public.portfolio_posts (
    title,
    category,
    description,
    image_path,
    is_published,
    sort_order
)
select
    'Configuration gaming',
    'Montage PC',
    'Assemblage soigné, gestion des câbles et tests de stabilité avant restitution.',
    'images/build1.webp',
    true,
    0
where not exists (
    select 1
    from public.portfolio_posts
    where image_path = 'images/build1.webp'
);
