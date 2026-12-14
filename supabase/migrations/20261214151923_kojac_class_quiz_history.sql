create function private.get_my_class_quiz_history(p_class_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select from public.profiles where user_id=auth.uid() and is_approved and is_blocked is false
  ) or not coalesce(private.classroom_can_teach_class(p_class_id,null),false)
    or not exists (select from public.classes where id=p_class_id and status='active')
  then raise exception 'Akses kelas tidak tersedia' using errcode='42501';
  end if;
  return (
    with roster as (
      select distinct e.user_id as id,
        coalesce(nullif(trim(p.full_name),''),nullif(trim(p.nickname),''),'Siswa') as name
      from public.class_enrollments e join public.profiles p on p.user_id=e.user_id
      where e.class_id=p_class_id and e.status='active'
    )
    select jsonb_build_object(
      'class_id',p_class_id,
      'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.name,s.id) from roster s),'[]'),
      'quizzes',coalesce((select jsonb_agg(jsonb_build_object(
        'id',q.id,'title',q.title,'closed',q.closed,
        'prompts',(select jsonb_agg(item->>'prompt' order by n)
          from jsonb_array_elements(q.questions) with ordinality t(item,n)),
        'results',coalesce((select jsonb_agg(jsonb_build_object(
          'student',r.student_id,'score',r.score,'sent',r.submitted_at,
          'missed',array(select i from generate_series(0,jsonb_array_length(q.questions)-1) i
              where r.answers->i is distinct from q.answer_key->i order by i)
        ) order by r.submitted_at desc)
        from private.kojac_quiz_results r join roster s on s.id=r.student_id
        where r.quiz_id=q.id),'[]')
      ) order by q.created_at desc,q.id)
      from private.kojac_quizzes q where q.class_id=p_class_id),'[]')
    )
  );
end $$;
create function public.get_my_class_quiz_history(p_class_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.get_my_class_quiz_history(p_class_id)
$$;
revoke all on function private.get_my_class_quiz_history(uuid), public.get_my_class_quiz_history(uuid) from public,anon;
grant execute on function private.get_my_class_quiz_history(uuid), public.get_my_class_quiz_history(uuid) to authenticated;
