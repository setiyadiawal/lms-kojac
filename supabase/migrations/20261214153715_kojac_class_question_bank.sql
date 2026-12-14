create table private.class_question_bank (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  author_id uuid not null,
  created_at timestamptz not null default now(),
  chapter integer not null check (chapter between 1 and 999),
  category text not null check (length(category) between 1 and 50),
  question jsonb not null
);
create unique index class_question_bank_unique on private.class_question_bank(class_id,chapter,category,md5(question::text));
alter table private.class_question_bank enable row level security;
revoke all on private.class_question_bank from public,anon,authenticated;

create function private.class_question_bank(op text, cid uuid, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item jsonb;
  opts jsonb;
  inserted integer := 0;
  affected integer;
begin
  if auth.uid() is null or not exists (
    select from public.profiles where user_id=auth.uid() and is_approved and is_blocked is false
  ) or not coalesce(private.classroom_can_teach_class(cid,null),false)
    or not exists(select from public.classes where id=cid and status='active')
  then raise exception 'Akses kelas tidak tersedia' using errcode='42501'; end if;
  if op='list' then
    return (select coalesce(jsonb_agg(question || jsonb_build_object(
      'id',id,'chapter',chapter,'category',category) order by created_at desc,id),'[]')
      from private.class_question_bank where class_id=cid);
  elsif op='save' then
    if jsonb_typeof(payload) is distinct from 'array' or jsonb_array_length(payload) not between 1 and 10
    then raise exception 'Jumlah soal tidak valid'; end if;
    for item in select value from jsonb_array_elements(payload) loop
      opts := item->'options';
      if jsonb_typeof(item->'prompt') is distinct from 'string' or length(trim(item->>'prompt')) not between 1 and 300
        or jsonb_typeof(item->'category') is distinct from 'string'
        or coalesce(item->>'chapter','') !~ '^[1-9][0-9]{0,2}$'
        or jsonb_typeof(opts) is distinct from 'array' or jsonb_array_length(opts) not in (3,4)
        or (select count(distinct trim(x#>>'{}')) from jsonb_array_elements(opts) x
            where jsonb_typeof(x)='string' and length(trim(x#>>'{}')) between 1 and 120)<>jsonb_array_length(opts)
        or jsonb_typeof(item->'keyIndex') is distinct from 'number'
        or (item->>'keyIndex') !~ '^[0-3]$' or (item->>'keyIndex')::int>=jsonb_array_length(opts)
      then raise exception 'Soal tidak valid'; end if;
      insert into private.class_question_bank(class_id,author_id,chapter,category,question)
      values(cid,auth.uid(),(item->>'chapter')::int,trim(item->>'category'),
        jsonb_build_object('prompt',trim(item->>'prompt'),'options',
          (select jsonb_agg(trim(x) order by n) from jsonb_array_elements_text(opts) with ordinality t(x,n)),
          'keyIndex',item->'keyIndex'))
      on conflict do nothing;
      get diagnostics affected = row_count;
      inserted := inserted + affected;
    end loop;
    return to_jsonb(inserted);
  end if;
  raise exception 'Operasi tidak valid';
end $$;
create function public.class_question_bank(op text, cid uuid, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select private.class_question_bank(op,cid,payload)
$$;
revoke all on function private.class_question_bank(text,uuid,jsonb), public.class_question_bank(text,uuid,jsonb) from public,anon;
grant execute on function private.class_question_bank(text,uuid,jsonb), public.class_question_bank(text,uuid,jsonb) to authenticated;
