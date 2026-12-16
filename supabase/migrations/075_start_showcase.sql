-- Social proof for the /start intro: real counts and a few public cards with photos.
CREATE OR REPLACE FUNCTION public.get_start_showcase()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'cards', (select count(*) from public.cards where review_status = 'approved' and visibility in ('public','public_organization')),
    'specialists', (select count(*) from public.cards where review_status = 'approved' and visibility = 'public'
                     and profession_category_id is not null and not coalesce(directory_hidden, false)),
    'views', (select coalesce(sum(views), 0) from public.cards where review_status = 'approved'),
    'examples', coalesce((
      select jsonb_agg(x) from (
        select c.slug, c.full_name as "name",
               coalesce(nullif(c.specialist_title, ''), nullif(c.position, ''), '') as "title",
               c.photo_path as "photo"
          from public.cards c
         where c.review_status = 'approved' and c.visibility = 'public'
           and not coalesce(c.directory_hidden, false) and c.directory_removed_at is null
           and coalesce(c.photo_path, '') like 'http%'
           and coalesce(nullif(c.specialist_title, ''), nullif(c.position, '')) is not null
         order by c.published_at desc nulls last
         limit 12
      ) x), '[]'::jsonb)
  );
$function$;

revoke all on function public.get_start_showcase() from public;
grant execute on function public.get_start_showcase() to anon, authenticated;
