begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists kgu_private;
revoke all on schema kgu_private from public, anon, authenticated;

create table public.kgu_posts (
  id uuid primary key,
  type text not null check (type in ('found', 'lost')),
  item_name text not null,
  category text not null,
  place text not null,
  time timestamptz not null,
  storage text,
  storage_detail text,
  description text,
  photo_path text,
  contact jsonb,
  lat double precision not null check (lat between 37.29 and 37.31),
  lng double precision not null check (lng between 127.02 and 127.05),
  status text not null default '찾는 중' check (status in ('찾는 중', '해결됨')),
  created_at timestamptz not null default now(),
  check (
    (type = 'found' and storage is not null and description is null and photo_path is null and contact is null)
    or (type = 'lost' and storage is null and storage_detail is null)
  )
);

create index kgu_posts_latest on public.kgu_posts (created_at desc, id desc);
alter table public.kgu_posts enable row level security;
revoke all on public.kgu_posts from public, anon, authenticated;
grant select on public.kgu_posts to anon, authenticated, service_role;
create policy kgu_posts_public_read on public.kgu_posts for select to anon, authenticated using (true);

create table kgu_private.credentials (
  post_id uuid primary key references public.kgu_posts(id) on delete cascade,
  password_hash text not null,
  failed_attempts integer not null default 0,
  first_failed_at timestamptz,
  locked_until timestamptz
);

create table kgu_private.photo_cleanup (
  path text primary key,
  queued_at timestamptz not null default now()
);
alter table kgu_private.credentials enable row level security;
alter table kgu_private.photo_cleanup enable row level security;
revoke all on all tables in schema kgu_private from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kgu-lost-photos', 'kgu-lost-photos', true, 1500000, array['image/jpeg']);

create policy kgu_photo_objects_server_only on storage.objects as restrictive
  for all to anon, authenticated
  using (bucket_id <> 'kgu-lost-photos')
  with check (bucket_id <> 'kgu-lost-photos');

create function public.kgu_create_post(p_id uuid, p_post jsonb, p_password text, p_photo_path text default null)
returns public.kgu_posts
language plpgsql security definer set search_path = ''
as $$
declare
  v_type text := p_post->>'type';
  v_name text := btrim(coalesce(p_post->>'item_name', ''));
  v_category text := p_post->>'category';
  v_place text := p_post->>'place';
  v_item text := p_post->>'item';
  v_storage text := p_post->>'storage';
  v_detail text := nullif(btrim(p_post->>'storage_detail'), '');
  v_description text := nullif(btrim(p_post->>'description'), '');
  v_contact jsonb := p_post->'contact';
  v_lat float8 := (p_post->>'lat')::float8;
  v_lng float8 := (p_post->>'lng')::float8;
  v_saved public.kgu_posts;
begin
  if p_password is null or p_password !~ '^[0-9]{4}$' then
    raise exception '비밀번호를 숫자 4자리로 입력해 주세요.' using errcode = '22023';
  end if;
  if v_type is null or v_type not in ('found', 'lost')
    or v_place is null or v_place not in ('중앙도서관', '학생회관', '제1강의동', '제2강의동', '체육관')
    or nullif(p_post->>'time', '') is null
    or v_lat is null or v_lat not between 37.29 and 37.31
    or v_lng is null or v_lng not between 127.02 and 127.05 then
    raise exception '장소, 시간, 지도 위치를 확인해 주세요.' using errcode = '22023';
  end if;

  if v_type = 'found' then
    if p_post ?| array['description','contact','photo_url','photo_alt','photo_path'] or p_photo_path is not null then
      raise exception '주웠어요에는 사진, 특징, 연락 방법을 저장할 수 없어요.' using errcode = '22023';
    end if;
    v_category := case
      when v_item in ('핸드폰','이어폰','노트북·태블릿','충전기') then '전자기기'
      when v_item in ('카드','학생증') then '카드·신분증'
      when v_item in ('지갑','가방','옷') then '패션·소지품'
      when v_item in ('열쇠','우산') then '생활용품'
      when v_item = '책' then '도서·문구'
      when v_item = '기타' then '기타'
    end;
    if v_category is null or (v_item <> '기타' and v_name <> v_item) or char_length(v_name) not between 1 and 30 then
      raise exception '물건 목록과 이름을 확인해 주세요.' using errcode = '22023';
    end if;
    if v_storage is null or v_storage not in ('도서관 안내데스크','학생지원팀','강의동 안내데스크','체육관 안내실')
      or coalesce(char_length(v_detail), 0) > 80 then
      raise exception '보관처와 상세 위치를 확인해 주세요.' using errcode = '22023';
    end if;
  else
    if v_storage is not null or v_detail is not null or char_length(v_name) not between 1 and 60
      or v_category is null or v_category not in ('전자기기','카드·신분증','패션·소지품','생활용품','도서·문구','기타')
      or coalesce(char_length(v_description), 0) > 500
      or (p_photo_path is not null and p_photo_path <> (p_id::text || '.jpg')) then
      raise exception '물건 이름, 카테고리, 특징 설명, 사진을 확인해 주세요.' using errcode = '22023';
    end if;
    if v_contact is not null then
      if (v_contact->>'type') is null or (v_contact->>'type') not in ('link','email','phone','place')
        or char_length(btrim(coalesce(v_contact->>'value', ''))) not between 1 and 200 then
        raise exception '연락 방법과 입력값을 확인해 주세요.' using errcode = '22023';
      end if;
      v_contact := jsonb_build_object('type', v_contact->>'type', 'value', btrim(v_contact->>'value'));
    end if;
  end if;

  insert into public.kgu_posts (
    id, type, item_name, category, place, time, storage, storage_detail, description, photo_path, contact, lat, lng
  ) values (
    p_id, v_type, v_name, v_category, v_place, (p_post->>'time')::timestamptz,
    v_storage, v_detail, v_description, p_photo_path, v_contact, v_lat, v_lng
  ) returning * into v_saved;
  insert into kgu_private.credentials (post_id, password_hash)
    values (p_id, extensions.crypt(p_password, extensions.gen_salt('bf', 10)));
  return v_saved;
end;
$$;

create function public.kgu_manage_post(p_id uuid, p_password text, p_action text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_auth kgu_private.credentials;
  v_post public.kgu_posts;
  v_path text;
  v_now timestamptz := clock_timestamp();
begin
  if p_action is null or p_action not in ('resolve','delete') or p_password is null or p_password !~ '^[0-9]{4}$' then
    return jsonb_build_object('result', 'invalid');
  end if;
  select * into v_auth from kgu_private.credentials where post_id = p_id for update;
  if not found then return jsonb_build_object('result', 'missing'); end if;
  v_now := clock_timestamp();
  if v_auth.locked_until > v_now then
    return jsonb_build_object('result', 'locked');
  end if;
  if extensions.crypt(p_password, v_auth.password_hash) <> v_auth.password_hash then
    if v_auth.first_failed_at is null or v_auth.first_failed_at < v_now - interval '15 minutes'
      or v_auth.locked_until is not null then
      v_auth.failed_attempts := 0;
      v_auth.first_failed_at := v_now;
    end if;
    v_auth.failed_attempts := v_auth.failed_attempts + 1;
    update kgu_private.credentials set
      failed_attempts = v_auth.failed_attempts,
      first_failed_at = v_auth.first_failed_at,
      locked_until = case when v_auth.failed_attempts >= 5 then v_now + interval '15 minutes' end
      where post_id = p_id;
    return jsonb_build_object('result', case when v_auth.failed_attempts >= 5 then 'locked' else 'mismatch' end);
  end if;

  if p_action = 'resolve' then
    update public.kgu_posts set status = '해결됨' where id = p_id returning * into v_post;
    update kgu_private.credentials set failed_attempts = 0, first_failed_at = null, locked_until = null
      where post_id = p_id;
    return jsonb_build_object('result', 'resolved', 'post', to_jsonb(v_post));
  end if;
  delete from public.kgu_posts where id = p_id returning photo_path into v_path;
  if v_path is not null then
    insert into kgu_private.photo_cleanup (path) values (v_path) on conflict do nothing;
  end if;
  return jsonb_build_object('result', 'deleted');
end;
$$;

create function public.kgu_pending_photos()
returns setof text
language sql stable security definer set search_path = ''
as $$
  select path from kgu_private.photo_cleanup order by queued_at limit 20;
$$;

create function public.kgu_finish_photo_cleanup(p_paths text[])
returns void
language sql security definer set search_path = ''
as $$
  delete from kgu_private.photo_cleanup where path = any(p_paths);
$$;

revoke all on function public.kgu_create_post(uuid, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.kgu_manage_post(uuid, text, text) from public, anon, authenticated;
revoke all on function public.kgu_pending_photos() from public, anon, authenticated;
revoke all on function public.kgu_finish_photo_cleanup(text[]) from public, anon, authenticated;
grant execute on function public.kgu_create_post(uuid, jsonb, text, text) to service_role;
grant execute on function public.kgu_manage_post(uuid, text, text) to service_role;
grant execute on function public.kgu_pending_photos() to service_role;
grant execute on function public.kgu_finish_photo_cleanup(text[]) to service_role;

commit;
