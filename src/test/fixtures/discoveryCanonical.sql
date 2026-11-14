create schema auth; create function auth.uid() returns uuid language sql as $$select null::uuid$$;
create role anon; create role authenticated; create role service_role;
create type job_type as enum ('full_time');
create type job_work_mode as enum ('onsite','remote');
create type job_experience as enum ('entry');
create type event_category as enum ('community','festival');
create type plan_tier as enum ('free');
create type listing_status as enum ('approved','published','draft');
create type classified_status as enum ('active','draft');
create type classified_type as enum ('free','sale');
create type listing_condition as enum ('new');
create type news_geo_scope as enum ('local','city','state','national','international');
create type news_content_class as enum ('editorial','sponsored');
create type news_editorial_state as enum ('published','draft');
create type content_status as enum ('published','draft');
create type reel_category as enum ('Food','Events','Deals','Business','Community');
create type reel_source as enum ('upload','youtube');
create type reel_status as enum ('approved','draft');
create type reel_promotion_kind as enum ('featured_feed','sponsored','spotlight');
create table businesses(id uuid,owner_id uuid,name text,slug text,category text,subcategory text,description text,address text,city text,neighborhood text,state text,zip text,phone text,website text,email text,cover_image text,logo text,gallery jsonb,hours jsonb,social_links jsonb,tags text[],plan plan_tier,featured boolean,status listing_status,rating numeric(2,1),reviews_count integer,price_range text,created_at timestamp with time zone,updated_at timestamp with time zone,latitude double precision,longitude double precision,verified boolean,plan_expires_at timestamp with time zone,sales_notes text,geocode_status text,geocode_precision text,geocoded_at timestamp with time zone,formatted_address text,primary_category_id uuid,admin_notes text,search_vector tsvector,featured_starts_at timestamp with time zone,featured_ends_at timestamp with time zone,featured_source text,plan_started_at timestamp with time zone,plan_source text);
create table cities(id uuid,slug text,name text,state text,latitude double precision,longitude double precision,created_at timestamp with time zone,region_id uuid,metro text,population_rank integer,is_featured boolean,timezone text,is_active boolean,sort_order integer,seo_title text,seo_description text);
create table classifieds_listings(id uuid,seller_id uuid,title text,description text,price_cents integer,currency text,category text,subcategory text,condition listing_condition,listing_type classified_type,state text,city text,neighborhood text,latitude double precision,longitude double precision,images jsonb,tags text[],is_featured boolean,is_urgent boolean,is_negotiable boolean,status classified_status,views_count integer,contact_phone text,contact_whatsapp text,contact_email text,created_at timestamp with time zone,updated_at timestamp with time zone,featured_tier text,business_id uuid,phone_clicks integer,whatsapp_clicks integer,email_clicks integer,inquiry_count integer,saves_count integer,moderation_notes text,expires_at timestamp with time zone,report_count integer,submitted_at timestamp with time zone,published_at timestamp with time zone,moderated_at timestamp with time zone,moderated_by uuid,moderation_reason text,featured_starts_at timestamp with time zone,featured_ends_at timestamp with time zone,featured_source text,category_id uuid,subcategory_id uuid,zip text,location_mode text,search_vector tsvector,expired_at timestamp with time zone,renewed_at timestamp with time zone,renewal_count integer,is_test boolean);
create table deals_public_v(id uuid,business_id uuid,slug text,title text,short_description text,description text,category_slug text,deal_type text,discount_label text,discount_pct integer,price_cents integer,original_price_cents integer,coupon_code text,terms text,fine_print text,image text,images jsonb,city text,state text,neighborhood text,address text,latitude double precision,longitude double precision,starts_at timestamp with time zone,ends_at timestamp with time zone,published_at timestamp with time zone,created_at timestamp with time zone,is_featured boolean,featured_start_at timestamp with time zone,featured_end_at timestamp with time zone,featured_source text,search_vector tsvector,business_name text,business_slug text,business_city text,business_state text,business_address text,business_website text,business_logo text,business_verified boolean,business_latitude double precision,business_longitude double precision,category_name text,image_path text);
create table employers(id uuid,owner_id uuid,business_id uuid,name text,slug text,about text,logo text,website text,email text,phone text,verified boolean,plan text,active_package text,created_at timestamp with time zone,updated_at timestamp with time zone,is_test boolean,founding_pilot boolean,founding_pilot_at timestamp with time zone);
create table event_organizers(id uuid,user_id uuid,slug text,name text,bio text,email text,phone text,website text,social_links jsonb,avatar_url text,verified boolean,created_at timestamp with time zone,updated_at timestamp with time zone,business_id uuid,is_active boolean,verification_state text,verified_by uuid,verified_at timestamp with time zone,verification_note text,invited_by uuid,activated_at timestamp with time zone);
create table events(id uuid,business_id uuid,title text,slug text,description text,cover_image text,starts_at timestamp with time zone,ends_at timestamp with time zone,location text,city text,status content_status,created_at timestamp with time zone,updated_at timestamp with time zone,organizer_id uuid,venue_id uuid,category event_category,tags text[],description_long text,gallery jsonb,is_virtual boolean,is_hybrid boolean,virtual_url text,timezone text,is_featured boolean,is_sponsored boolean,sponsor_label text,is_recurring boolean,recurrence_rule text,series_id uuid,is_free boolean,price_from_cents integer,price_to_cents integer,external_url text,view_count bigint,sort_weight integer,state text,latitude double precision,longitude double precision,capacity integer,registration_required boolean,waiver_text text,custom_questions jsonb,no_commission_badge boolean,submitter_id uuid,rejection_reason text,moderation_status text,publish_at timestamp with time zone,is_test boolean,address text,zip text,submitted_at timestamp with time zone,reviewed_by uuid,reviewed_at timestamp with time zone,correction_notes text,cancelled_at timestamp with time zone,cancellation_reason text,source text,created_by_staff uuid,organizer_confirmed_at timestamp with time zone,featured_from timestamp with time zone,featured_until timestamp with time zone,featured_by uuid,featured_note text,duplicate_of uuid,duplicate_checked_at timestamp with time zone);
create table marketplace_categories(id uuid,slug text,name text,icon text,parent_id uuid,sort_order integer,is_active boolean,seo_title text,seo_description text,created_at timestamp with time zone,updated_at timestamp with time zone,listing_duration_days integer);
create table marketplace_promotions(id uuid,listing_id uuid,seller_id uuid,product_code text,kind text,category_id uuid,city text,state text,status text,source text,starts_at timestamp with time zone,ends_at timestamp with time zone,duration_days integer,price_cents integer,currency text,environment text,provider_session_id text,provider_payment_id text,granted_by uuid,reason text,cancelled_at timestamp with time zone,cancelled_by uuid,created_at timestamp with time zone,updated_at timestamp with time zone);
create table news_article_locations(article_id uuid,city_id uuid,state_code text,is_primary boolean,created_at timestamp with time zone);
create table news_article_topics(article_id uuid,topic_id uuid,created_at timestamp with time zone);
create table news_articles(id uuid,business_id uuid,title text,slug text,excerpt text,body text,cover_image text,author text,tags text[],published_at timestamp with time zone,status content_status,created_at timestamp with time zone,updated_at timestamp with time zone,category text,subcategory text,seo_title text,seo_description text,canonical_url text,source text,source_url text,wordpress_imported boolean,is_sponsored boolean,is_featured boolean,is_breaking boolean,scheduled_at timestamp with time zone,related_event_id uuid,related_deal_id uuid,editorial_state news_editorial_state,subheadline text,author_id uuid,created_by uuid,updated_by uuid,submitted_by uuid,reviewed_by uuid,approved_by uuid,scheduled_by uuid,published_by uuid,archived_by uuid,submitted_at timestamp with time zone,reviewed_at timestamp with time zone,approved_at timestamp with time zone,archived_at timestamp with time zone,first_published_at timestamp with time zone,correction_note text,review_note text,revision_count integer,content_class news_content_class,assigned_editor_id uuid,assigned_at timestamp with time zone,category_id uuid,geo_scope news_geo_scope,primary_city_id uuid,primary_state_code text,primary_country text,search_doc tsvector,source_submission_id uuid);
create table news_authors(id uuid,user_id uuid,display_name text,byline text,bio text,avatar_url text,is_active boolean,created_at timestamp with time zone,updated_at timestamp with time zone);
create table news_categories(slug text,label text,kicker text,tagline text,description text,icon text,sort_order integer,is_active boolean,created_at timestamp with time zone,updated_at timestamp with time zone,id uuid);
create table news_topics(id uuid,slug text,name text,description text,is_active boolean,created_by uuid,created_at timestamp with time zone,updated_at timestamp with time zone);
create table reel_promotions(id uuid,reel_id uuid,creator_id uuid,product_code text,kind reel_promotion_kind,status text,source text,advertiser_name text,sponsor_label text,disclosure_label text,price_cents integer,currency text,category text,city text,state text,starts_at timestamp with time zone,ends_at timestamp with time zone,reason text,created_by uuid,cancelled_at timestamp with time zone,cancelled_by uuid,created_at timestamp with time zone,updated_at timestamp with time zone,environment text,provider_session_id text);
create table reels(id uuid,user_id uuid,video_url text,thumbnail_url text,title text,caption text,category reel_category,hashtags text[],location text,business_id uuid,deal_id uuid,event_id uuid,is_sponsored boolean,status reel_status,likes_count integer,comments_count integer,saves_count integer,views_count integer,reports_count integer,duration_seconds integer,created_at timestamp with time zone,updated_at timestamp with time zone,source_type reel_source,original_url text,embed_url text,youtube_id text,slug text,video_path text,thumbnail_path text,video_mime text,city text,state text,is_featured boolean,featured_start_at timestamp with time zone,featured_end_at timestamp with time zone,sponsor_label text,moderation_notes text,rejection_reason text,reviewed_by uuid,reviewed_at timestamp with time zone,submitted_at timestamp with time zone,approved_at timestamp with time zone,published_at timestamp with time zone,archived_at timestamp with time zone,news_article_id uuid,rights_attested_at timestamp with time zone);
create table states(id uuid,code text,name text,region_id uuid,latitude double precision,longitude double precision,is_featured boolean,sort_order integer,created_at timestamp with time zone,is_active boolean,seo_title text,seo_description text);
create table videos_public_v(id uuid,slug text,title text,description text,category text,tags text[],provider text,source_type text,external_video_id text,canonical_url text,embed_url text,thumbnail text,duration_seconds integer,channel_name text,publisher_name text,location text,city text,state text,business_id uuid,event_id uuid,deal_id uuid,is_featured boolean,is_sponsored boolean,sponsor_label text,sort_weight integer,view_count bigint,published_at timestamp with time zone,news_article_id uuid);

create function similarity(text,text) returns real language sql as 'select 0::real';
create function business_open_now(jsonb,text) returns bool language sql as 'select false';
create function event_featured_active(bool,timestamptz,timestamptz) returns bool language sql as 'select false';
create function marketplace_norm_state(text) returns text language sql as 'select upper($1)';
create function marketplace_viewer_is_staff() returns bool language sql as 'select true';
create function marketplace_public_enabled() returns bool language sql as 'select false';
create function marketplace_in_pilot_scope(text,text) returns bool language sql as 'select true';
create function news_since_window(text) returns timestamptz language sql as 'select null::timestamptz';
create function jobs_featured_active(bool,timestamptz,timestamptz) returns bool language sql as 'select false';
create table jobs(id uuid default gen_random_uuid(),slug text,title text,employer_id uuid,category_slug text,type job_type,work_mode job_work_mode,experience_level job_experience,salary_min_cents int,salary_max_cents int,salary_period text,currency text,location text,city text,state text,zip text,languages text[],visa_friendly bool,halal_employer bool,urgent bool,is_featured bool,is_sponsored bool,description text,posted_at timestamptz,created_at timestamptz default now(),expires_at timestamptz,status text,is_test bool,featured_start_at timestamptz,featured_end_at timestamptz);
create table search_events(id uuid);

CREATE OR REPLACE FUNCTION public.search_businesses(_q text DEFAULT NULL::text, _category text DEFAULT NULL::text, _state text DEFAULT NULL::text, _city text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _verified_only boolean DEFAULT false, _featured_only boolean DEFAULT false, _open_now boolean DEFAULT false, _min_rating numeric DEFAULT NULL::numeric, _price_ranges text[] DEFAULT NULL::text[], _lat double precision DEFAULT NULL::double precision, _lng double precision DEFAULT NULL::double precision, _radius_mi double precision DEFAULT NULL::double precision, _sort text DEFAULT 'relevance'::text, _limit integer DEFAULT 24, _offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, name text, slug text, category text, subcategory text, description text, address text, city text, state text, neighborhood text, website text, cover_image text, logo text, latitude numeric, longitude numeric, rating numeric, reviews_count integer, featured boolean, verified boolean, plan text, price_range text, tags text[], has_phone boolean, open_now boolean, distance_mi double precision, relevance real, total_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  q text := nullif(trim(coalesce(_q, '')), '');
  tsq tsquery;
  lim int := greatest(1, least(coalesce(_limit, 24), 96));
  off int := greatest(0, coalesce(_offset, 0));
BEGIN
  IF q IS NOT NULL THEN
    tsq := websearch_to_tsquery('english', q);
    IF tsq IS NULL OR tsq::text = '' THEN tsq := NULL; END IF;
  END IF;

  RETURN QUERY
  WITH base AS (
    SELECT b.*,
      (b.featured
        AND (b.featured_starts_at IS NULL OR b.featured_starts_at <= now())
        AND (b.featured_ends_at IS NULL OR b.featured_ends_at > now())) AS featured_eff,
      CASE WHEN _lat IS NOT NULL AND _lng IS NOT NULL AND b.latitude IS NOT NULL AND b.longitude IS NOT NULL
        THEN 3958.7613 * 2 * asin(sqrt(
             power(sin(radians(b.latitude::double precision - _lat) / 2), 2) +
             cos(radians(_lat)) * cos(radians(b.latitude::double precision)) *
             power(sin(radians(b.longitude::double precision - _lng) / 2), 2)))
        ELSE NULL END AS dist_mi,
      CASE
        WHEN tsq IS NOT NULL THEN ts_rank(b.search_vector, tsq)
        WHEN q IS NOT NULL THEN public.similarity(b.name, q)
        ELSE 0::real
      END AS rel,
      public.business_open_now(b.hours, coalesce(ct.timezone, 'America/New_York')) AS is_open
    FROM public.businesses b
    LEFT JOIN public.cities ct ON ct.name = b.city AND ct.state = b.state
    WHERE b.status IN ('approved', 'published')
      AND (_category IS NULL OR _category = '' OR _category = 'All'
           OR b.category = _category
           OR b.category ILIKE _category
           OR b.subcategory ILIKE _category)
      AND (_state IS NULL OR _state IN ('', 'all') OR b.state = _state)
      AND (_city IS NULL OR _city IN ('', 'all') OR b.city = _city)
      AND (_neighborhood IS NULL OR _neighborhood IN ('', 'all') OR b.neighborhood = _neighborhood)
      AND (_verified_only IS NOT TRUE OR b.verified IS TRUE)
      AND (_featured_only IS NOT TRUE OR (b.featured IS TRUE
             AND (b.featured_starts_at IS NULL OR b.featured_starts_at <= now())
             AND (b.featured_ends_at IS NULL OR b.featured_ends_at > now())))
      AND (_min_rating IS NULL OR coalesce(b.rating, 0) >= _min_rating)
      AND (_price_ranges IS NULL OR array_length(_price_ranges, 1) IS NULL OR b.price_range = ANY(_price_ranges))
      AND (
        q IS NULL
        OR (tsq IS NOT NULL AND b.search_vector @@ tsq)
        OR b.name ILIKE '%' || q || '%'
        OR public.similarity(b.name, q) > 0.25
        OR coalesce(b.city, '') ILIKE '%' || q || '%'
        OR coalesce(b.category, '') ILIKE '%' || q || '%'
      )
  ), filtered AS (
    SELECT * FROM base
    WHERE (_radius_mi IS NULL OR _lat IS NULL OR (dist_mi IS NOT NULL AND dist_mi <= _radius_mi))
      AND (_open_now IS NOT TRUE OR is_open IS TRUE)
  ), counted AS (
    SELECT f.*, count(*) OVER () AS total FROM filtered f
  )
  SELECT c.id, c.name, c.slug, c.category, c.subcategory, c.description,
         c.address, c.city, c.state, c.neighborhood, c.website,
         c.cover_image, c.logo, c.latitude::numeric, c.longitude::numeric,
         c.rating::numeric, c.reviews_count::integer, c.featured_eff, c.verified,
         c.plan::text, c.price_range, c.tags, (c.phone IS NOT NULL AND c.phone <> ''),
         c.is_open, c.dist_mi::double precision, c.rel::real, c.total
  FROM counted c
  ORDER BY
    CASE WHEN _sort = 'distance' THEN c.dist_mi END ASC NULLS LAST,
    CASE WHEN _sort = 'rating' THEN coalesce(c.rating, 0) END DESC,
    CASE WHEN _sort = 'reviews' THEN coalesce(c.reviews_count, 0) END DESC,
    CASE WHEN _sort = 'newest' THEN c.created_at END DESC,
    CASE WHEN _sort = 'name' THEN lower(c.name) END ASC,
    -- Organic relevance only: no plan or paid-placement boost.
    CASE WHEN _sort NOT IN ('distance', 'rating', 'reviews', 'newest', 'name') THEN
      (c.rel * 10)
      + (CASE WHEN c.verified THEN 1.5 ELSE 0 END)
      + (coalesce(c.rating, 0) * 0.4)
      + (least(coalesce(c.reviews_count, 0), 50) * 0.01)
      + (CASE WHEN c.is_open THEN 0.5 ELSE 0 END)
      + (CASE WHEN c.cover_image IS NOT NULL THEN 0.25 ELSE 0 END)
    END DESC,
    c.id ASC
  LIMIT lim OFFSET off;
END $function$;
CREATE OR REPLACE FUNCTION public.events_search(_q text DEFAULT NULL::text, _category text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _zip text DEFAULT NULL::text, _lat double precision DEFAULT NULL::double precision, _lng double precision DEFAULT NULL::double precision, _radius_km double precision DEFAULT NULL::double precision, _when text DEFAULT NULL::text, _date_from timestamp with time zone DEFAULT NULL::timestamp with time zone, _date_to timestamp with time zone DEFAULT NULL::timestamp with time zone, _free_only boolean DEFAULT false, _virtual_only boolean DEFAULT false, _include_virtual boolean DEFAULT true, _featured_only boolean DEFAULT false, _sort text DEFAULT 'date'::text, _page integer DEFAULT 1, _page_size integer DEFAULT 24)
 RETURNS TABLE(id uuid, slug text, title text, description text, cover_image text, starts_at timestamp with time zone, ends_at timestamp with time zone, timezone text, location text, city text, state text, zip text, latitude double precision, longitude double precision, category event_category, tags text[], is_virtual boolean, is_hybrid boolean, is_featured boolean, is_sponsored boolean, sponsor_label text, is_free boolean, price_from_cents integer, price_to_cents integer, registration_required boolean, external_url text, view_count bigint, organizer_id uuid, organizer_name text, organizer_slug text, organizer_verified boolean, business_id uuid, distance_km double precision, relevance double precision, total_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  q text := nullif(btrim(coalesce(_q, '')), '');
  cat public.event_category;
  city_f text := nullif(btrim(coalesce(_city, '')), '');
  state_f text := nullif(btrim(coalesce(_state, '')), '');
  zip_f text := nullif(btrim(coalesce(_zip, '')), '');
  win text := lower(coalesce(nullif(btrim(coalesce(_when, '')), ''), 'upcoming'));
  from_ts timestamptz;
  to_ts timestamptz;
  page_n integer := greatest(1, coalesce(_page, 1));
  size_n integer := least(60, greatest(1, coalesce(_page_size, 24)));
  sort_k text := lower(coalesce(nullif(_sort, ''), 'date'));
  radius double precision := CASE
    WHEN _lat IS NULL OR _lng IS NULL THEN NULL
    ELSE least(500, greatest(1, coalesce(_radius_km, 50)))
  END;
  now_ts timestamptz := now();
BEGIN
  IF _category IS NOT NULL AND btrim(_category) <> '' AND lower(_category) <> 'all' THEN
    BEGIN
      cat := lower(btrim(_category))::public.event_category;
    EXCEPTION WHEN others THEN
      cat := NULL;
    END;
  END IF;

  -- Date window resolution (all windows are computed server-side so the
  -- meaning of "this weekend" can never drift between clients).
  IF win = 'custom' THEN
    from_ts := coalesce(_date_from, now_ts);
    to_ts := _date_to;
  ELSIF win = 'today' THEN
    from_ts := now_ts;
    to_ts := date_trunc('day', now_ts) + interval '1 day';
  ELSIF win = 'tomorrow' THEN
    from_ts := date_trunc('day', now_ts) + interval '1 day';
    to_ts := date_trunc('day', now_ts) + interval '2 day';
  ELSIF win = 'weekend' THEN
    -- Friday 00:00 through Monday 00:00 of the current/next weekend.
    from_ts := greatest(
      now_ts,
      date_trunc('week', now_ts) + interval '4 day'
    );
    to_ts := date_trunc('week', now_ts) + interval '7 day';
  ELSIF win = 'week' THEN
    from_ts := now_ts;
    to_ts := now_ts + interval '7 day';
  ELSIF win = 'month' THEN
    from_ts := now_ts;
    to_ts := now_ts + interval '30 day';
  ELSIF win = 'past' THEN
    from_ts := NULL;
    to_ts := now_ts;
  ELSE
    from_ts := now_ts;
    to_ts := NULL;
  END IF;

  RETURN QUERY
  WITH base AS (
    SELECT
      e.*,
      public.event_featured_active(e.is_featured, e.featured_from, e.featured_until) AS feat_active,
      o.name AS o_name,
      o.slug AS o_slug,
      o.verified AS o_verified,
      CASE
        WHEN radius IS NULL OR e.latitude IS NULL OR e.longitude IS NULL THEN NULL
        ELSE 6371 * 2 * asin(sqrt(
          power(sin(radians(e.latitude - _lat) / 2), 2)
          + cos(radians(_lat)) * cos(radians(e.latitude))
            * power(sin(radians(e.longitude - _lng) / 2), 2)
        ))
      END AS dist_km,
      CASE
        WHEN q IS NULL THEN 0::double precision
        ELSE
          (CASE WHEN e.title ILIKE '%' || q || '%' THEN 3 ELSE 0 END)
          + (CASE WHEN coalesce(e.description, '') ILIKE '%' || q || '%' THEN 1 ELSE 0 END)
          + (CASE WHEN EXISTS (
                SELECT 1 FROM unnest(e.tags) t WHERE t ILIKE '%' || q || '%'
             ) THEN 2 ELSE 0 END)
          + (CASE WHEN coalesce(e.city, '') ILIKE '%' || q || '%' THEN 1 ELSE 0 END)
          + similarity(e.title, q)
      END::double precision AS rel
    FROM public.events e
    LEFT JOIN public.event_organizers o ON o.id = e.organizer_id
    WHERE e.status = 'published'
      AND e.moderation_status = 'approved'
      AND coalesce(e.is_test, false) = false
      AND (e.publish_at IS NULL OR e.publish_at <= now_ts)
      AND e.cancelled_at IS NULL
      -- lifecycle window
      AND (from_ts IS NULL OR coalesce(e.ends_at, e.starts_at + interval '3 hour') >= from_ts)
      AND (to_ts IS NULL OR e.starts_at <= to_ts)
      -- keyword
      AND (
        q IS NULL
        OR e.title ILIKE '%' || q || '%'
        OR coalesce(e.description, '') ILIKE '%' || q || '%'
        OR coalesce(e.description_long, '') ILIKE '%' || q || '%'
        OR coalesce(e.location, '') ILIKE '%' || q || '%'
        OR coalesce(e.city, '') ILIKE '%' || q || '%'
        OR EXISTS (SELECT 1 FROM unnest(e.tags) t WHERE t ILIKE '%' || q || '%')
      )
      AND (cat IS NULL OR e.category = cat)
      -- location: virtual events stay discoverable unless excluded
      AND (
        (city_f IS NULL AND state_f IS NULL AND zip_f IS NULL AND radius IS NULL)
        OR (_include_virtual AND (e.is_virtual OR e.is_hybrid))
        OR (
          (city_f IS NULL OR lower(coalesce(e.city, '')) = lower(city_f))
          AND (state_f IS NULL OR upper(coalesce(e.state, '')) = upper(state_f))
          AND (zip_f IS NULL OR coalesce(e.zip, '') = zip_f)
          AND (
            radius IS NULL
            OR (
              e.latitude IS NOT NULL AND e.longitude IS NOT NULL
              AND 6371 * 2 * asin(sqrt(
                    power(sin(radians(e.latitude - _lat) / 2), 2)
                    + cos(radians(_lat)) * cos(radians(e.latitude))
                      * power(sin(radians(e.longitude - _lng) / 2), 2)
                  )) <= radius
            )
          )
        )
      )
      AND (NOT coalesce(_free_only, false) OR e.is_free)
      AND (NOT coalesce(_virtual_only, false) OR e.is_virtual OR e.is_hybrid)
      AND (coalesce(_include_virtual, true) OR NOT (e.is_virtual OR e.is_hybrid))
      AND (NOT coalesce(_featured_only, false) OR public.event_featured_active(e.is_featured, e.featured_from, e.featured_until) OR e.is_sponsored)
  ), counted AS (
    SELECT base.*, count(*) OVER () AS total
    FROM base
  )
  SELECT
    c.id, c.slug, c.title, c.description, c.cover_image,
    c.starts_at, c.ends_at, c.timezone,
    c.location, c.city, c.state, c.zip, c.latitude, c.longitude,
    c.category, c.tags,
    c.is_virtual, c.is_hybrid, c.feat_active, c.is_sponsored, c.sponsor_label,
    c.is_free, c.price_from_cents, c.price_to_cents, c.registration_required,
    c.external_url, c.view_count,
    c.organizer_id, c.o_name, c.o_slug, coalesce(c.o_verified, false),
    c.business_id,
    c.dist_km, c.rel, c.total
  FROM counted c
  ORDER BY
    CASE WHEN sort_k = 'relevance' THEN 0 ELSE 1 END,
    CASE WHEN sort_k = 'relevance' THEN c.rel END DESC NULLS LAST,
    CASE WHEN sort_k = 'distance' THEN c.dist_km END ASC NULLS LAST,
    CASE WHEN sort_k = 'newest' THEN c.created_at END DESC NULLS LAST,
    -- promoted inventory surfaces above organic within the same sort bucket
    c.is_sponsored DESC,
    c.feat_active DESC,
    c.sort_weight DESC,
    CASE WHEN win = 'past' THEN NULL ELSE c.starts_at END ASC NULLS LAST,
    CASE WHEN win = 'past' THEN c.starts_at END DESC NULLS LAST,
    c.id
  OFFSET (page_n - 1) * size_n
  LIMIT size_n;
END;
$function$;
CREATE OR REPLACE FUNCTION public.marketplace_search(_q text DEFAULT NULL::text, _category text DEFAULT NULL::text, _subcategory text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _zip text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _listing_type text DEFAULT NULL::text, _condition text DEFAULT NULL::text, _seller_type text DEFAULT NULL::text, _remote_only boolean DEFAULT false, _include_remote boolean DEFAULT true, _min_price integer DEFAULT NULL::integer, _max_price integer DEFAULT NULL::integer, _free_only boolean DEFAULT false, _sort text DEFAULT 'relevance'::text, _page integer DEFAULT 1, _page_size integer DEFAULT 24, _featured_only boolean DEFAULT false)
 RETURNS TABLE(id uuid, title text, description text, price_cents integer, currency text, listing_type text, condition text, category_slug text, category_name text, subcategory_slug text, subcategory_name text, city text, state text, neighborhood text, zip text, location_mode text, images jsonb, tags text[], is_featured boolean, is_urgent boolean, is_negotiable boolean, seller_id uuid, business_id uuid, business_name text, views_count integer, created_at timestamp with time zone, published_at timestamp with time zone, relevance real, is_promoted boolean, placement text, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
WITH params AS (
  SELECT
    NULLIF(btrim(coalesce(_q,'')), '')                   AS q,
    NULLIF(btrim(coalesce(_category,'')), '')            AS cat,
    NULLIF(btrim(coalesce(_subcategory,'')), '')         AS sub,
    NULLIF(btrim(coalesce(_city,'')), '')                AS city,
    public.marketplace_norm_state(_state)                AS st,
    NULLIF(btrim(coalesce(_zip,'')), '')                 AS zip,
    NULLIF(btrim(coalesce(_neighborhood,'')), '')        AS hood,
    NULLIF(btrim(coalesce(_listing_type,'')), '')        AS ltype,
    NULLIF(btrim(coalesce(_condition,'')), '')           AS cond,
    NULLIF(btrim(coalesce(_seller_type,'')), '')         AS stype,
    public.marketplace_viewer_is_staff()                 AS staff
),
base AS (
  SELECT
    l.*,
    c.slug AS c_slug, c.name AS c_name,
    s.slug AS s_slug, s.name AS s_name,
    b.name AS b_name,
    EXISTS (
      SELECT 1 FROM public.marketplace_promotions mp
       WHERE mp.listing_id = l.id AND mp.status = 'active'
         AND mp.starts_at <= now() AND mp.ends_at > now()
    ) AS promoted,
    CASE
      WHEN p.q IS NULL THEN 0::real
      ELSE ts_rank(l.search_vector, websearch_to_tsquery('english', p.q))
           + CASE WHEN lower(l.title) = lower(p.q) THEN 1.0
                  WHEN lower(l.title) LIKE lower(p.q) || '%' THEN 0.5
                  ELSE 0 END
           + (0.25 * similarity(l.title, p.q))
    END::real AS rel
  FROM public.classifieds_listings l
  CROSS JOIN params p
  LEFT JOIN public.marketplace_categories c ON c.id = l.category_id
  LEFT JOIN public.marketplace_categories s ON s.id = l.subcategory_id
  LEFT JOIN public.businesses b ON b.id = l.business_id
  WHERE l.status = 'active'::classified_status
    AND (public.marketplace_public_enabled() OR p.staff)
    AND (l.expires_at IS NULL OR l.expires_at > now())
    -- Seed/QA fixtures are invisible to everyone except staff.
    AND (p.staff OR l.is_test = false)
    -- Controlled pilot: only the approved categories/markets are discoverable.
    AND (p.staff OR public.marketplace_in_pilot_scope(c.slug, l.city))
    AND (NOT coalesce(_featured_only,false) OR l.is_featured)
    AND (c.id IS NULL OR c.is_active)
    AND (p.q IS NULL
         OR l.search_vector @@ websearch_to_tsquery('english', p.q)
         OR l.title ILIKE '%' || p.q || '%'
         OR similarity(l.title, p.q) > 0.25)
    AND (p.cat IS NULL OR c.slug = p.cat)
    AND (p.sub IS NULL OR s.slug = p.sub)
    AND (p.ltype IS NULL OR l.listing_type::text = p.ltype)
    AND (p.cond IS NULL OR l.condition::text = p.cond)
    AND (p.stype IS NULL
         OR (p.stype = 'individual' AND l.business_id IS NULL)
         OR (p.stype = 'business' AND l.business_id IS NOT NULL))
    AND (_min_price IS NULL OR coalesce(l.price_cents, 0) >= _min_price)
    AND (_max_price IS NULL OR coalesce(l.price_cents, 0) <= _max_price)
    AND (NOT coalesce(_free_only,false) OR coalesce(l.price_cents,0) = 0 OR l.listing_type::text = 'free')
    AND (NOT coalesce(_remote_only,false) OR l.location_mode = 'remote')
    AND (
      coalesce(_remote_only,false)
      OR (
        (coalesce(_include_remote,true) AND l.location_mode = 'remote')
        OR (
          (p.city IS NULL OR lower(l.city) = lower(p.city))
          AND (p.st IS NULL OR l.state = p.st)
          AND (p.zip IS NULL OR l.zip = p.zip)
          AND (p.hood IS NULL OR lower(l.neighborhood) = lower(p.hood))
        )
      )
    )
),
ranked AS (
  SELECT base.*,
    CASE WHEN base.promoted
      THEN row_number() OVER (PARTITION BY base.promoted ORDER BY base.rel DESC, base.created_at DESC, base.id)
    END AS prank
  FROM base
),
slotted AS (
  SELECT ranked.*,
    (ranked.promoted
     AND ranked.prank <= 3
     AND greatest(coalesce(_page,1),1) = 1
     AND coalesce(_sort,'relevance') IN ('relevance','newest')) AS promoted_slot
  FROM ranked
),
counted AS (SELECT count(*) AS n FROM base)
SELECT
  slotted.id, slotted.title, slotted.description, slotted.price_cents, slotted.currency,
  slotted.listing_type::text, slotted.condition::text,
  slotted.c_slug, slotted.c_name, slotted.s_slug, slotted.s_name,
  slotted.city, slotted.state, slotted.neighborhood, slotted.zip, slotted.location_mode,
  slotted.images, slotted.tags, slotted.is_featured, slotted.is_urgent, slotted.is_negotiable,
  -- Account identifiers stay server-side for everyone but staff and the owner.
  CASE WHEN public.marketplace_viewer_is_staff() OR slotted.seller_id = auth.uid()
       THEN slotted.seller_id END,
  slotted.business_id, slotted.b_name, slotted.views_count,
  slotted.created_at, slotted.published_at, slotted.rel,
  slotted.promoted_slot,
  CASE WHEN slotted.promoted_slot THEN 'promoted' ELSE 'organic' END,
  counted.n
FROM slotted, counted
ORDER BY
  slotted.promoted_slot DESC,
  CASE WHEN slotted.promoted_slot THEN slotted.prank END ASC,
  CASE WHEN _sort = 'price_asc'  THEN coalesce(slotted.price_cents, 2147483647) END ASC,
  CASE WHEN _sort = 'price_desc' THEN coalesce(slotted.price_cents, -1) END DESC,
  CASE WHEN _sort = 'oldest'     THEN slotted.created_at END ASC,
  CASE WHEN _sort = 'newest'     THEN slotted.created_at END DESC,
  CASE WHEN _sort NOT IN ('price_asc','price_desc','oldest','newest') THEN slotted.rel END DESC,
  CASE WHEN _sort NOT IN ('price_asc','price_desc','oldest','newest') THEN slotted.created_at END DESC,
  slotted.id
OFFSET (greatest(coalesce(_page,1),1) - 1) * least(greatest(coalesce(_page_size,24),1),60)
LIMIT least(greatest(coalesce(_page_size,24),1),60)
$function$;
CREATE OR REPLACE FUNCTION public.news_public_search(_q text DEFAULT NULL::text, _category text DEFAULT NULL::text, _topic text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _scope text DEFAULT NULL::text, _since text DEFAULT NULL::text, _sort text DEFAULT 'relevance'::text, _featured boolean DEFAULT NULL::boolean, _breaking boolean DEFAULT NULL::boolean, _exclude uuid DEFAULT NULL::uuid, _limit integer DEFAULT 12, _offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, title text, slug text, subheadline text, excerpt text, cover_image text, category text, category_label text, content_class text, is_featured boolean, is_breaking boolean, author_name text, published_at timestamp with time zone, updated_at timestamp with time zone, tags text[], topics jsonb, geo_scope text, city_name text, city_slug text, state_code text, state_name text, place_label text, relevance real, total_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH q AS (
    SELECT
      NULLIF(btrim(coalesce(_q,'')),'') AS raw,
      CASE WHEN NULLIF(btrim(coalesce(_q,'')),'') IS NULL THEN NULL
           ELSE websearch_to_tsquery('english', btrim(_q)) END AS tsq,
      public.news_since_window(_since) AS since_ts,
      lower(NULLIF(btrim(coalesce(_city,'')),'')) AS city_slug,
      upper(NULLIF(btrim(coalesce(_state,'')),'')) AS state_code
  ),
  base AS (
    SELECT a.id, a.title, a.slug, a.subheadline, a.excerpt, a.cover_image,
           a.category, c.label AS category_label, a.content_class::text AS content_class,
           a.is_featured, a.is_breaking,
           COALESCE(NULLIF(btrim(au.byline),''), NULLIF(btrim(au.display_name),''),
                    NULLIF(btrim(a.author),''), 'DesiHerald Staff') AS author_name,
           a.published_at, a.updated_at, a.tags,
           (SELECT jsonb_agg(jsonb_build_object('slug', t.slug, 'name', t.name) ORDER BY t.name)
              FROM news_article_topics at JOIN news_topics t ON t.id = at.topic_id
             WHERE at.article_id = a.id AND t.is_active) AS topics,
           a.geo_scope::text AS geo_scope,
           ci.name AS city_name, ci.slug AS city_slug,
           st.code AS state_code, st.name AS state_name,
           COALESCE(
             CASE WHEN ci.name IS NOT NULL THEN ci.name || COALESCE(', ' || st.code, '') END,
             st.name,
             a.primary_country,
             CASE a.geo_scope WHEN 'national' THEN 'United States'
                              WHEN 'international' THEN 'International' ELSE NULL END
           ) AS place_label,
           CASE
             WHEN (SELECT tsq FROM q) IS NULL THEN 0::real
             ELSE ts_rank_cd(a.search_doc, (SELECT tsq FROM q))
                  + CASE WHEN lower(a.title) = lower((SELECT raw FROM q)) THEN 1.0
                         WHEN lower(a.title) LIKE lower((SELECT raw FROM q)) || '%' THEN 0.5
                         WHEN lower(a.title) LIKE '%' || lower((SELECT raw FROM q)) || '%' THEN 0.25
                         ELSE 0 END
           END::real AS relevance
    FROM news_articles a
    LEFT JOIN news_categories c ON c.slug = a.category
    LEFT JOIN news_authors au ON au.id = a.author_id
    LEFT JOIN cities ci ON ci.id = a.primary_city_id
    LEFT JOIN states st ON st.code = COALESCE(a.primary_state_code, ci.state)
    CROSS JOIN q
    WHERE a.editorial_state = 'published' AND a.status = 'published'
      AND a.published_at IS NOT NULL AND a.published_at <= now()
      AND (_category IS NULL OR a.category = lower(btrim(_category)))
      AND (_featured IS NULL OR a.is_featured = _featured)
      AND (_breaking IS NULL OR a.is_breaking = _breaking)
      AND (_exclude IS NULL OR a.id <> _exclude)
      AND (_scope IS NULL OR a.geo_scope::text = lower(btrim(_scope)))
      AND (q.since_ts IS NULL OR a.published_at >= q.since_ts)
      AND (q.tsq IS NULL OR a.search_doc @@ q.tsq OR lower(a.title) LIKE '%' || lower(q.raw) || '%')
      AND (_topic IS NULL OR EXISTS (
            SELECT 1 FROM news_article_topics at JOIN news_topics t ON t.id = at.topic_id
             WHERE at.article_id = a.id AND t.slug = lower(btrim(_topic))))
      AND (q.city_slug IS NULL OR
           EXISTS (SELECT 1 FROM cities c2 WHERE c2.slug = q.city_slug AND c2.id = a.primary_city_id)
           OR EXISTS (SELECT 1 FROM news_article_locations al JOIN cities c3 ON c3.id = al.city_id
                       WHERE al.article_id = a.id AND c3.slug = q.city_slug))
      AND (q.state_code IS NULL OR
           a.primary_state_code = q.state_code
           OR EXISTS (SELECT 1 FROM cities c4 WHERE c4.id = a.primary_city_id AND c4.state = q.state_code)
           OR EXISTS (SELECT 1 FROM news_article_locations al2
                       LEFT JOIN cities c5 ON c5.id = al2.city_id
                      WHERE al2.article_id = a.id
                        AND (al2.state_code = q.state_code OR c5.state = q.state_code)))
  )
  SELECT b.id, b.title, b.slug, b.subheadline, b.excerpt, b.cover_image,
         b.category, b.category_label, b.content_class,
         b.is_featured, b.is_breaking, b.author_name,
         b.published_at, b.updated_at, b.tags,
         b.topics, b.geo_scope, b.city_name, b.city_slug,
         b.state_code, b.state_name, b.place_label,
         b.relevance, (SELECT count(*) FROM base) AS total_count
  FROM base b
  ORDER BY
    CASE WHEN lower(coalesce(_sort,'relevance')) = 'latest' THEN 0 ELSE b.relevance END DESC,
    b.published_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit,12), 50))
  OFFSET GREATEST(0, COALESCE(_offset,0));
$function$;
CREATE OR REPLACE FUNCTION public.deals_search(_q text DEFAULT NULL::text, _category text DEFAULT NULL::text, _city text DEFAULT NULL::text, _state text DEFAULT NULL::text, _zip text DEFAULT NULL::text, _neighborhood text DEFAULT NULL::text, _deal_type text DEFAULT NULL::text, _ending_soon boolean DEFAULT false, _lat double precision DEFAULT NULL::double precision, _lng double precision DEFAULT NULL::double precision, _radius_mi double precision DEFAULT NULL::double precision, _sort text DEFAULT 'relevance'::text, _page integer DEFAULT 1, _page_size integer DEFAULT 24)
 RETURNS TABLE(id uuid, slug text, title text, summary text, category_slug text, category_name text, deal_type text, discount_label text, discount_pct integer, price_cents integer, original_price_cents integer, savings_cents integer, savings_pct integer, has_coupon boolean, image text, image_path text, city text, state text, neighborhood text, starts_at timestamp with time zone, ends_at timestamp with time zone, published_at timestamp with time zone, business_id uuid, business_name text, business_slug text, business_verified boolean, distance_mi double precision, editorial_pick boolean, relevance real, total_count bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  q     text := nullif(btrim(coalesce(_q, '')), '');
  cat   text := nullif(btrim(coalesce(_category, '')), '');
  cty   text := nullif(btrim(coalesce(_city, '')), '');
  st    text := nullif(btrim(coalesce(_state, '')), '');
  zp    text := nullif(btrim(coalesce(_zip, '')), '');
  hood  text := nullif(btrim(coalesce(_neighborhood, '')), '');
  dtype text := nullif(btrim(coalesce(_deal_type, '')), '');
  srt   text := lower(coalesce(nullif(btrim(coalesce(_sort, '')), ''), 'relevance'));
  lim   int  := least(greatest(coalesce(_page_size, 24), 1), 60);
  off   int  := (greatest(coalesce(_page, 1), 1) - 1) * least(greatest(coalesce(_page_size, 24), 1), 60);
  tsq   tsquery;
BEGIN
  IF cat IS NOT NULL AND lower(cat) IN ('all', 'any') THEN cat := NULL; END IF;
  IF cty IS NOT NULL AND lower(cty) = 'all' THEN cty := NULL; END IF;
  IF st  IS NOT NULL AND lower(st)  = 'all' THEN st  := NULL; END IF;
  IF srt NOT IN ('relevance', 'newest', 'ending_soon', 'distance') THEN srt := 'relevance'; END IF;
  IF q IS NOT NULL THEN
    tsq := websearch_to_tsquery('english', q);
    IF tsq IS NULL OR tsq::text = '' THEN tsq := NULL; END IF;
  END IF;

  RETURN QUERY
  WITH base AS (
    SELECT
      v.*,
      coalesce(nullif(btrim(v.city), ''),  v.business_city)  AS eff_city,
      coalesce(nullif(btrim(v.state), ''), v.business_state) AS eff_state,
      coalesce(v.latitude,  v.business_latitude)  AS eff_lat,
      coalesce(v.longitude, v.business_longitude) AS eff_lng,
      (v.is_featured
        AND coalesce(v.featured_source, '') IN ('staff_manual', 'editorial')
        AND (v.featured_start_at IS NULL OR v.featured_start_at <= now())
        AND (v.featured_end_at   IS NULL OR v.featured_end_at   >  now())) AS is_editorial
    FROM public.deals_public_v v
  ),
  scoped AS (
    SELECT
      base.*,
      CASE
        WHEN _lat IS NOT NULL AND _lng IS NOT NULL AND base.eff_lat IS NOT NULL AND base.eff_lng IS NOT NULL
        THEN 3958.7613 * 2 * asin(sqrt(
               power(sin(radians(base.eff_lat - _lat) / 2), 2) +
               cos(radians(_lat)) * cos(radians(base.eff_lat)) *
               power(sin(radians(base.eff_lng - _lng) / 2), 2)))
        ELSE NULL
      END AS dist_mi,
      CASE
        WHEN tsq IS NOT NULL THEN ts_rank(base.search_vector, tsq)
                                   + CASE WHEN lower(base.title) = lower(q) THEN 1.0
                                          WHEN lower(base.title) LIKE lower(q) || '%' THEN 0.5
                                          ELSE 0 END
                                   + (0.25 * public.similarity(base.title, q))
        WHEN q IS NOT NULL THEN public.similarity(base.title, q)
        ELSE 0::real
      END::real AS rel
    FROM base
    WHERE (cat IS NULL OR base.category_slug = cat)
      AND (dtype IS NULL OR base.deal_type::text = dtype)
      AND (cty IS NULL OR lower(base.eff_city) = lower(cty))
      AND (st  IS NULL OR upper(base.eff_state) = upper(st))
      AND (hood IS NULL OR lower(coalesce(base.neighborhood, '')) = lower(hood))
      AND (zp IS NULL OR EXISTS (
            SELECT 1 FROM public.businesses zb
             WHERE zb.id = base.business_id AND zb.zip = zp))
      AND (NOT coalesce(_ending_soon, false)
           OR (base.ends_at IS NOT NULL AND base.ends_at <= now() + interval '3 days'))
      AND (q IS NULL
           OR (tsq IS NOT NULL AND base.search_vector @@ tsq)
           OR base.title ILIKE '%' || q || '%'
           OR base.business_name ILIKE '%' || q || '%'
           OR coalesce(base.category_name, '') ILIKE '%' || q || '%'
           OR public.similarity(base.title, q) > 0.25)
  ),
  radius AS (
    SELECT * FROM scoped
     WHERE _radius_mi IS NULL OR _lat IS NULL OR _lng IS NULL
        OR (dist_mi IS NOT NULL AND dist_mi <= _radius_mi)
  ),
  counted AS (SELECT count(*) AS n FROM radius)
  SELECT
    r.id, r.slug, r.title,
    coalesce(nullif(btrim(r.short_description), ''), left(coalesce(r.description, ''), 180)) AS summary,
    r.category_slug, r.category_name, r.deal_type::text, r.discount_label,
    CASE WHEN r.original_price_cents > 0 AND r.price_cents IS NOT NULL AND r.price_cents < r.original_price_cents
         THEN round(((r.original_price_cents - r.price_cents)::numeric / r.original_price_cents) * 100)::int
         WHEN r.deal_type::text = 'percent' THEN r.discount_pct
         ELSE NULL END AS discount_pct,
    r.price_cents, r.original_price_cents,
    CASE WHEN r.original_price_cents > 0 AND r.price_cents IS NOT NULL AND r.price_cents < r.original_price_cents
         THEN r.original_price_cents - r.price_cents ELSE NULL END AS savings_cents,
    CASE WHEN r.original_price_cents > 0 AND r.price_cents IS NOT NULL AND r.price_cents < r.original_price_cents
         THEN round(((r.original_price_cents - r.price_cents)::numeric / r.original_price_cents) * 100)::int
         ELSE NULL END AS savings_pct,
    (coalesce(btrim(r.coupon_code), '') <> '') AS has_coupon,
    r.image, r.image_path, r.eff_city, r.eff_state, r.neighborhood,
    r.starts_at, r.ends_at, coalesce(r.published_at, r.created_at),
    r.business_id, r.business_name, r.business_slug, r.business_verified,
    r.dist_mi, r.is_editorial, r.rel, counted.n
  FROM radius r, counted
  ORDER BY
    CASE WHEN srt = 'relevance' AND r.is_editorial THEN 0 ELSE 1 END,
    CASE WHEN srt = 'distance'    THEN coalesce(r.dist_mi, 1e9) END ASC,
    CASE WHEN srt = 'ending_soon' THEN coalesce(r.ends_at, 'infinity'::timestamptz) END ASC,
    CASE WHEN srt = 'newest'      THEN coalesce(r.published_at, r.created_at) END DESC,
    CASE WHEN srt = 'relevance'   THEN r.rel END DESC,
    CASE WHEN srt = 'relevance'   THEN coalesce(r.ends_at, 'infinity'::timestamptz) END ASC,
    r.id
  OFFSET off
  LIMIT lim;
END;
$function$;