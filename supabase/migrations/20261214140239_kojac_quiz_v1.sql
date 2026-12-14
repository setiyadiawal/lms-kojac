create table private.kojac_quizzes (
 id uuid primary key default gen_random_uuid(),
 class_id uuid not null references public.classes(id) on delete cascade,
 author_id uuid not null,
 title text not null check (length(title) between 1 and 120),
 questions jsonb not null,
 answer_key jsonb not null,
 created_at timestamptz not null default now(),
 closed boolean not null default false
);
create index kojac_quizzes_class on private.kojac_quizzes(class_id,created_at desc);
create table private.kojac_quiz_results (
 quiz_id uuid references private.kojac_quizzes(id) on delete cascade,
 student_id uuid not null,
 answers jsonb not null,
 score integer not null check(score between 0 and 100),
 submitted_at timestamptz not null default now(),
 primary key(quiz_id,student_id)
);
alter table private.kojac_quizzes enable row level security;
alter table private.kojac_quiz_results enable row level security;
revoke all on private.kojac_quizzes, private.kojac_quiz_results from public,anon,authenticated;

create function private.kojac_quiz(op text, cid uuid, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid_ uuid := auth.uid();
 teach boolean;
 quiz private.kojac_quizzes%rowtype;
 qs jsonb := payload->'questions';
 choices jsonb := payload->'answers';
 grade integer;
begin
 if uid_ is null or not exists(select from public.profiles where user_id=uid_ and is_approved and is_blocked is false)
 then raise exception 'Akses ditolak'; end if;
 if cid is not null then
   teach := coalesce(private.classroom_can_teach_class(cid,null),false);
   if not teach and not (op='list' and exists(select from public.user_roles where user_id=uid_
     and role::text in ('founder','co_founder','manager','administrator')))
   then raise exception 'Akses ditolak'; end if;
   if op='publish' then
     if jsonb_typeof(qs) is distinct from 'array' or jsonb_array_length(qs) not between 1 and 10
       or jsonb_typeof(payload->'title') is distinct from 'string'
       or exists(select from jsonb_array_elements(qs) q where
          jsonb_typeof(q->'prompt') is distinct from 'string' or length(trim(q->>'prompt')) not between 1 and 300
          or jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options')<>3
          or (select count(distinct trim(x#>>'{}')) from jsonb_array_elements(q->'options') x
              where jsonb_typeof(x)='string' and length(trim(x#>>'{}')) between 1 and 120)<>3)
     then raise exception 'Soal tidak valid'; end if;
   elsif op='close' then
     update private.kojac_quizzes set closed=true where id=(payload->>'id')::uuid and class_id=cid;
     if not found then raise exception 'Kuis tidak ditemukan'; end if;
     return 'true';
   elsif op='list' then
     return (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'closed',q.closed,
       'questions',q.questions,'results',(select coalesce(jsonb_agg(jsonb_build_object(
       'name',coalesce(nullif(p.full_name,''),p.nickname,'Siswa'),'score',r.score) order by r.submitted_at),'[]')
       from private.kojac_quiz_results r join public.profiles p on p.user_id=r.student_id where r.quiz_id=q.id))
       order by q.created_at desc),'[]') from private.kojac_quizzes q where q.class_id=cid);
   else raise exception 'Operasi tidak valid'; end if;
 else
   if not exists(select from public.user_roles where user_id=uid_ and role::text='siswa')
   then raise exception 'Akses ditolak'; end if;
   if op='list' then
     return (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'closed',q.closed,
       'questions',q.questions,'className',c.name,'score',r.score) order by q.created_at desc),'[]')
       from private.kojac_quizzes q join public.classes c on c.id=q.class_id
       left join private.kojac_quiz_results r on r.quiz_id=q.id and r.student_id=uid_
       where exists(select from public.class_enrollments e where e.class_id=q.class_id and e.user_id=uid_ and e.status='active'));
   elsif op='submit' then
     select * into strict quiz from private.kojac_quizzes q where id=(payload->>'id')::uuid and not closed
       and exists(select from public.class_enrollments e where e.class_id=q.class_id and e.user_id=uid_ and e.status='active')
       for share;
     qs := quiz.questions;
   else raise exception 'Operasi tidak valid'; end if;
 end if;
 if jsonb_typeof(choices) is distinct from 'array' or jsonb_array_length(choices)<>jsonb_array_length(qs)
   or exists(select from jsonb_array_elements(choices) a where a not in ('0'::jsonb,'1'::jsonb,'2'::jsonb))
 then raise exception 'Jawaban tidak valid'; end if;
 if op='publish' then
   insert into private.kojac_quizzes(class_id,author_id,title,questions,answer_key)
   select cid,uid_,trim(payload->>'title'),jsonb_agg(jsonb_build_object('prompt',q->'prompt','options',q->'options') order by n),choices
   from jsonb_array_elements(qs) with ordinality as t(q,n);
   return 'true';
 end if;
 select round(100.0 * count(*) filter(where a=quiz.answer_key->(n::int-1))/count(*)) into grade
 from jsonb_array_elements(choices) with ordinality as t(a,n);
 insert into private.kojac_quiz_results(quiz_id,student_id,answers,score) values(quiz.id,uid_,choices,grade);
 return to_jsonb(grade);
end $$;
create function public.kojac_quiz(op text,cid uuid,payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
 select private.kojac_quiz(op,cid,payload)
$$;
revoke all on function public.kojac_quiz(text,uuid,jsonb), private.kojac_quiz(text,uuid,jsonb) from public,anon;
grant execute on function public.kojac_quiz(text,uuid,jsonb), private.kojac_quiz(text,uuid,jsonb) to authenticated;
