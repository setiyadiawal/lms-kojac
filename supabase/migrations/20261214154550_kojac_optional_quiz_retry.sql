create table private.kojac_quiz_retry (
  quiz_id uuid not null,
  student_id uuid not null,
  answers jsonb not null,
  correct integer not null check(correct between 0 and jsonb_array_length(answers)),
  submitted_at timestamptz not null default now(),
  primary key(quiz_id,student_id),
  foreign key(quiz_id,student_id) references private.kojac_quiz_results(quiz_id,student_id) on delete cascade
);
alter table private.kojac_quiz_retry enable row level security;
revoke all on private.kojac_quiz_retry from public,anon,authenticated;

create function private.kojac_quiz_retry(qid uuid, teacher_view boolean, choices jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid_ uuid := auth.uid();
  q private.kojac_quizzes%rowtype;
  original jsonb;
  missed int[];
  hits int;
begin
  if uid_ is null or not exists (select from public.profiles p where p.user_id=uid_
    and p.is_approved and p.is_blocked is false)
  then raise exception 'Akses ditolak' using errcode='42501'; end if;
  select x.* into q from private.kojac_quizzes x join public.classes c on c.id=x.class_id
    where x.id=qid and x.closed and c.status='active';
  if not found then raise exception 'Kuis tidak tersedia' using errcode='42501'; end if;

  if teacher_view is true then
    if choices is not null or not coalesce(private.classroom_can_teach_class(q.class_id,null),false)
    then raise exception 'Akses ditolak' using errcode='42501'; end if;
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'name',coalesce(nullif(trim(p.full_name),''),nullif(trim(p.nickname),''),'Siswa'),
      'initial',r.score,'correct',t.correct,'total',jsonb_array_length(t.answers)
    ) order by p.full_name,r.student_id),'[]')
    from private.kojac_quiz_results r join public.profiles p on p.user_id=r.student_id
    left join private.kojac_quiz_retry t using(quiz_id,student_id)
    where r.quiz_id=qid and r.score<100 and exists (
      select from public.class_enrollments e where e.user_id=r.student_id and e.class_id=q.class_id and e.status='active'));
  end if;
  if not exists(select from public.user_roles where user_id=uid_ and role::text='siswa')
    or not exists(select from public.class_enrollments e where e.user_id=uid_ and e.class_id=q.class_id and e.status='active')
  then raise exception 'Akses ditolak' using errcode='42501'; end if;
  select r.answers into original from private.kojac_quiz_results r where r.quiz_id=qid and r.student_id=uid_;
  if not found then raise exception 'Belum ada jawaban' using errcode='42501'; end if;
  missed:=array(select i from generate_series(0,jsonb_array_length(q.questions)-1) i
    where original->i is distinct from q.answer_key->i order by i);
  if cardinality(missed)=0 then return jsonb_build_object('total',0); end if;
  select t.correct into hits from private.kojac_quiz_retry t where t.quiz_id=qid and t.student_id=uid_;
  if not found then
    if choices is null then
      return jsonb_build_object('total',cardinality(missed),'indices',missed);
    end if;
    if jsonb_typeof(choices) is distinct from 'array' or jsonb_array_length(choices)<>cardinality(missed)
      or exists(select from jsonb_array_elements(choices) with ordinality t(a,n)
        where jsonb_typeof(a)<>'number' or a::text !~ '^[0-3]$'
        or a::int>=jsonb_array_length(q.questions->(missed[n::int])->'options'))
    then raise exception 'Pilihan tidak valid'; end if;
    select count(*) into hits from jsonb_array_elements(choices) with ordinality t(a,n)
      where a=q.answer_key->(missed[n::int]);
    insert into private.kojac_quiz_retry(quiz_id,student_id,answers,correct)
      values(qid,uid_,choices,hits) on conflict do nothing;
    select t.correct into hits from private.kojac_quiz_retry t where t.quiz_id=qid and t.student_id=uid_;
  end if;
  return jsonb_build_object('total',cardinality(missed),'correct',hits);
end $$;
create function public.kojac_quiz_retry(qid uuid, teacher_view boolean, choices jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select private.kojac_quiz_retry(qid,teacher_view,choices)
$$;
revoke all on function private.kojac_quiz_retry(uuid,boolean,jsonb), public.kojac_quiz_retry(uuid,boolean,jsonb) from public,anon;
grant execute on function private.kojac_quiz_retry(uuid,boolean,jsonb), public.kojac_quiz_retry(uuid,boolean,jsonb) to authenticated;
