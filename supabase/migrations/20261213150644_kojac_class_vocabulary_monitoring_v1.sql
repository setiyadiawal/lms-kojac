create function private.kojac_class_vocabulary_monitoring(p_class_id uuid, p_chapter_number integer)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.user_id = auth.uid()
      and p.is_approved is true and p.is_blocked is false
  ) or not coalesce(private.classroom_can_teach_class(p_class_id, null), false)
    or not exists (select 1 from public.classes c where c.id=p_class_id and c.status='active')
  then
    raise exception 'class_access_denied' using errcode='42501';
  end if;
  if p_chapter_number is null or p_chapter_number < 1 then
    raise exception 'invalid_chapter' using errcode='22023';
  end if;

  with roster as (
    select distinct e.user_id as id,
      coalesce(nullif(trim(p.full_name),''),nullif(trim(p.nickname),''),'Siswa') as name
    from public.class_enrollments e join public.profiles p on p.user_id=e.user_id
    where e.class_id=p_class_id and e.status='active'
  ), words as (
    select li.id, li.prompt, coalesce(li.reading,'') as reading,
      coalesce(li.meaning_id,'') as meaning,
      case when li.extra->>'sort_order' ~ '^[0-9]{1,8}$'
        then (li.extra->>'sort_order')::integer else 99999999 end as "order"
    from public.learning_items li
    where li.item_type='vocabulary' and li.is_published
      and li.extra->>'chapter_number'=p_chapter_number::text
  ), reviews as (
    select r.user_id, jsonb_object_agg(r.item_id, jsonb_build_object(
      'last_reviewed_at',r.last_reviewed_at, 'last_rating',r.last_rating,
      'repetitions',r.repetitions, 'correct_count',r.correct_count, 'wrong_count',r.wrong_count
    )) as items
    from public.review_progress r join words w on w.id=r.item_id
    join roster s on s.id=r.user_id
    group by r.user_id
  )
  select jsonb_build_object(
    'class_id',p_class_id,'chapter',p_chapter_number,'generated_at',now(),
    'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.name,s.id) from roster s),'[]'::jsonb),
    'words',coalesce((select jsonb_agg(to_jsonb(w) order by w."order",w.id) from words w),'[]'::jsonb),
    'reviews',coalesce((select jsonb_object_agg(user_id,items) from reviews),'{}'::jsonb)
  ) into result;
  return result;
end
$$;
revoke all on function private.kojac_class_vocabulary_monitoring(uuid,integer) from public, anon;
grant execute on function private.kojac_class_vocabulary_monitoring(uuid,integer) to authenticated;

create function public.get_my_class_vocabulary_monitoring(p_class_id uuid,p_chapter_number integer)
returns jsonb language sql stable security invoker
set search_path = pg_catalog
as $$
  select private.kojac_class_vocabulary_monitoring(p_class_id,p_chapter_number)
$$;
revoke all on function public.get_my_class_vocabulary_monitoring(uuid,integer) from public, anon;
grant execute on function public.get_my_class_vocabulary_monitoring(uuid,integer) to authenticated;
notify pgrst, 'reload schema';
