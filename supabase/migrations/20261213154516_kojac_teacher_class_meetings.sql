create table private.kojac_class_meetings (
 class_id uuid primary key references public.classes(id) on delete cascade,
 slots jsonb not null default '[]'::jsonb,
 zoom_url text,
 revision integer not null default 1
);
alter table private.kojac_class_meetings enable row level security;
revoke all on private.kojac_class_meetings from public, anon, authenticated;

create function private.kojac_class_meeting(p_class_id uuid, p_save boolean, p_slots jsonb, p_zoom_url text, p_revision integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
 can_edit boolean;
 meeting private.kojac_class_meetings%rowtype;
begin
 if auth.uid() is null or not coalesce(private.classroom_can_teach_class(p_class_id,null),false)
 or not exists (select 1 from public.profiles where user_id=auth.uid() and is_approved is true and is_blocked is false)
 then raise exception 'class_access_denied' using errcode='42501'; end if;
 select c.teacher_id=auth.uid() into can_edit from public.classes c where c.id=p_class_id and c.status in ('active','planned');
 if can_edit is null then raise exception 'class_unavailable' using errcode='42501'; end if;
 if p_save then
   if not can_edit then raise exception 'primary_teacher_only' using errcode='42501'; end if;
   if p_slots is null or jsonb_typeof(p_slots)<>'array' or jsonb_array_length(p_slots)>21
     or exists (select 1 from jsonb_array_elements(p_slots) s
       where jsonb_typeof(s)<>'object' or coalesce(s->>'day','') !~ '^[0-6]$'
       or jsonb_typeof(s->'day') <> 'number'
       or coalesce(s->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(s->>'end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or (s->>'start') >= (s->>'end') or s - 'day' - 'start' - 'end' <> '{}'::jsonb)
     or exists (select 1 from jsonb_array_elements(p_slots) with ordinality a(v,i)
       join jsonb_array_elements(p_slots) with ordinality b(v,i) on a.i<b.i
       where a.v->>'day'=b.v->>'day' and a.v->>'start'<b.v->>'end' and b.v->>'start'<a.v->>'end')
   then raise exception 'invalid_slots'; end if;
   if p_zoom_url is not null and (length(p_zoom_url)>2048 or p_zoom_url !~* '^https://([a-z0-9-]+[.])*zoom[.](us|com)/(j/[0-9]+|my/[a-z0-9._-]+|w/[0-9]+)([/?#][^[:space:]]*)?$')
   then raise exception 'invalid_zoom_url'; end if;
   if p_revision=0 then
     insert into private.kojac_class_meetings(class_id,slots,zoom_url)
       values(p_class_id,p_slots,p_zoom_url) on conflict do nothing returning * into meeting;
   else
     update private.kojac_class_meetings set slots=p_slots,zoom_url=p_zoom_url,revision=revision+1
       where class_id=p_class_id and revision=p_revision returning * into meeting;
   end if;
   if meeting.class_id is null then raise exception 'meeting_changed'; end if;
 else
   select * into meeting from private.kojac_class_meetings where class_id=p_class_id;
 end if;
 return jsonb_build_object('slots',coalesce(meeting.slots,'[]'::jsonb),'zoom_url',meeting.zoom_url,
 'revision',coalesce(meeting.revision,0),'can_edit',can_edit);
end $$;
create function public.get_kojac_class_meeting(p_class_id uuid) returns jsonb language sql security invoker
set search_path=pg_catalog as $$ select private.kojac_class_meeting(p_class_id,false,null,null,null) $$;
create function public.save_kojac_class_meeting(p_class_id uuid,p_slots jsonb,p_zoom_url text,p_revision integer)
returns jsonb language sql security invoker set search_path=pg_catalog
as $$ select private.kojac_class_meeting(p_class_id,true,p_slots,p_zoom_url,p_revision) $$;

revoke all on function private.kojac_class_meeting(uuid,boolean,jsonb,text,integer), public.get_kojac_class_meeting(uuid), public.save_kojac_class_meeting(uuid,jsonb,text,integer) from public,anon;
grant execute on function private.kojac_class_meeting(uuid,boolean,jsonb,text,integer), public.get_kojac_class_meeting(uuid), public.save_kojac_class_meeting(uuid,jsonb,text,integer) to authenticated;
notify pgrst, 'reload schema';
