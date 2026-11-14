# Module ownership and access inventory

Evidence: repository head 4ab19d9 plus current read-only catalog, November 14 UTC. Grants are table-level booleans, not effective row access; false SELECT may mean deliberate column-only projection. No denial or write executed. RPC enumeration is by existing naming family, not a newly imposed permission manifest. Full policy expressions are included to support later exact mapping.

## Directory

**Ownership:** businesses.owner_id; business_claims.user_id; leads.business_id + optional user_id; reviews.user_id. Claims/transfer, plan/entitlement and publication guard remain canonical.

**Routes/components:** Directory/BusinessDetail/PostListing; DashboardBusinesses; AdminDirectory and DirectoryReviewImages. /directory, /directory/new, /directory/:slug; /dashboard/businesses; /admin/directory and /admin/claims.

**Storage/notifications:** business-media, claim-evidence and shared media; leads/private evidence; directory_support_tickets and transactional email paths. No team model yet.

### Canonical columns

- `businesses`: `id`, `owner_id` (nullable), `name`, `slug`, `category`, `subcategory` (nullable), `description` (nullable), `address` (nullable), `city` (nullable), `neighborhood` (nullable), `state` (nullable), `zip` (nullable), `phone` (nullable), `website` (nullable), `email` (nullable), `cover_image` (nullable), `logo` (nullable), `gallery`, `hours`, `social_links`, `tags`, `plan`, `featured`, `status`, `rating` (nullable), `reviews_count` (nullable), `price_range` (nullable), `created_at`, `updated_at`, `latitude` (nullable), `longitude` (nullable), `verified`, `plan_expires_at` (nullable), `sales_notes` (nullable), `geocode_status`, `geocode_precision` (nullable), `geocoded_at` (nullable), `formatted_address` (nullable), `primary_category_id` (nullable), `admin_notes` (nullable), `search_vector` (nullable), `featured_starts_at` (nullable), `featured_ends_at` (nullable), `featured_source` (nullable), `plan_started_at` (nullable), `plan_source`
- `business_claims`: `id`, `business_id`, `user_id`, `full_name`, `role_at_business`, `phone`, `email`, `proof_url` (nullable), `message` (nullable), `status`, `admin_notes` (nullable), `reviewed_by` (nullable), `reviewed_at` (nullable), `created_at`, `updated_at`, `relationship`, `verification_method` (nullable), `evidence_paths`, `verification_requested_at` (nullable), `verification_request_reason` (nullable), `verification_responded_at` (nullable), `verification_response` (nullable), `staff_findings` (nullable), `risk_flags`, `decision_reason` (nullable), `is_transfer_request`, `existing_owner_id` (nullable), `review_started_at` (nullable), `expires_at` (nullable)
- `business_ownership_events`: `id`, `business_id`, `claim_id` (nullable), `action`, `previous_owner_id` (nullable), `new_owner_id` (nullable), `reason` (nullable), `actor_id` (nullable), `created_at`
- `business_hours`: `id`, `business_id`, `day_of_week`, `opens_at` (nullable), `closes_at` (nullable), `is_closed`
- `business_media`: `id`, `business_id`, `type`, `url`, `caption` (nullable), `sort_order`, `created_at`
- `leads`: `id`, `business_id`, `user_id` (nullable), `type`, `name`, `email`, `phone` (nullable), `message`, `preferred_date` (nullable), `budget` (nullable), `status`, `created_at`, `updated_at`, `source_surface` (nullable), `search_query` (nullable), `session_id` (nullable), `referrer_kind` (nullable), `utm_source` (nullable), `utm_medium` (nullable), `utm_campaign` (nullable)
- `reviews`: `id`, `business_id`, `user_id`, `rating`, `title` (nullable), `body`, `status`, `created_at`, `updated_at`
- `review_responses`: `id`, `review_id`, `business_id`, `owner_id`, `body`, `created_at`, `updated_at`
- `directory_subscriptions`: `id`, `business_id`, `payer_user_id` (nullable), `billing_customer_id` (nullable), `provider`, `provider_customer_id` (nullable), `provider_subscription_id` (nullable), `provider_price_id` (nullable), `plan_code`, `billing_interval`, `billing_status`, `current_period_start` (nullable), `current_period_end` (nullable), `cancel_at_period_end`, `canceled_at` (nullable), `ended_at` (nullable), `trial_end` (nullable), `grace_until` (nullable), `latest_invoice_id` (nullable), `last_payment_error` (nullable), `environment`, `state_synced_at`, `created_at`, `updated_at`
- `payments`: `id`, `user_id`, `business_id` (nullable), `subscription_id` (nullable), `amount_cents`, `currency`, `status`, `provider` (nullable), `provider_payment_id` (nullable), `created_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| business_claims | anon | false | false | false | false | true |
| business_claims | authenticated | false | false | false | false | true |
| business_hours | anon | true | false | false | false | true |
| business_hours | authenticated | true | false | false | false | true |
| business_media | anon | true | false | false | false | true |
| business_media | authenticated | true | false | false | false | true |
| business_ownership_events | anon | false | false | false | false | true |
| business_ownership_events | authenticated | false | false | false | false | true |
| businesses | anon | false | true | true | true | true |
| businesses | authenticated | false | true | true | true | true |
| directory_subscriptions | anon | true | true | true | true | true |
| directory_subscriptions | authenticated | true | true | true | true | true |
| leads | anon | true | true | true | true | true |
| leads | authenticated | true | true | true | true | true |
| payments | anon | true | true | true | true | true |
| payments | authenticated | true | true | true | true | true |
| review_responses | anon | true | true | true | true | true |
| review_responses | authenticated | true | true | true | true | true |
| reviews | anon | true | true | true | true | true |
| reviews | authenticated | true | true | true | true | true |

- `business_claims` / **claimants view own claims** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `business_claims` / **staff manage claims** / UPDATE / {authenticated}:
  - USING: `has_claim_permission(auth.uid(), 'review_claims'::text)`
  - CHECK: `has_claim_permission(auth.uid(), 'review_claims'::text)`

- `business_claims` / **staff view claims** / SELECT / {authenticated}:
  - USING: `has_claim_permission(auth.uid(), 'view_claims'::text)`
  - CHECK: `not applicable`

- `business_claims` / **users create own claims** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() IS NOT NULL) AND (auth.uid() = user_id))`

- `business_hours` / **hours admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `business_hours` / **hours owner manage** / ALL / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = business_hours.business_id) AND (b.owner_id = auth.uid()))))`
  - CHECK: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = business_hours.business_id) AND (b.owner_id = auth.uid()))))`

- `business_hours` / **hours public read** / SELECT / {public}:
  - USING: `true`
  - CHECK: `not applicable`

- `business_media` / **media admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `business_media` / **media owner manage** / ALL / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = business_media.business_id) AND (b.owner_id = auth.uid()))))`
  - CHECK: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = business_media.business_id) AND (b.owner_id = auth.uid()))))`

- `business_media` / **media public read** / SELECT / {public}:
  - USING: `true`
  - CHECK: `not applicable`

- `business_ownership_events` / **owners read own ownership events** / SELECT / {authenticated}:
  - USING: `((auth.uid() = new_owner_id) OR (auth.uid() = previous_owner_id))`
  - CHECK: `not applicable`

- `business_ownership_events` / **staff read ownership events** / SELECT / {authenticated}:
  - USING: `has_claim_permission(auth.uid(), 'view_claims'::text)`
  - CHECK: `not applicable`

- `businesses` / **admins all** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `businesses` / **owners insert own** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() IS NOT NULL) AND (auth.uid() = owner_id))`

- `businesses` / **owners update own** / UPDATE / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `(auth.uid() = owner_id)`

- `businesses` / **owners view own** / SELECT / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `not applicable`

- `businesses` / **published listings public** / SELECT / {anon,authenticated}:
  - USING: `(status = ANY (ARRAY['approved'::listing_status, 'published'::listing_status]))`
  - CHECK: `not applicable`

- `directory_subscriptions` / **Owner or staff reads business subscription** / SELECT / {authenticated}:
  - USING: `(has_commercial_permission(auth.uid(), 'view_directory_billing'::text) OR (EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = directory_subscriptions.business_id) AND (b.owner_id = auth.uid())))))`
  - CHECK: `not applicable`

- `leads` / **admins manage leads** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `leads` / **anyone can submit leads** / INSERT / {anon,authenticated}:
  - USING: `not applicable`
  - CHECK: `((user_id IS NULL) OR (user_id = auth.uid()))`

- `leads` / **owners update leads on their business** / UPDATE / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = leads.business_id) AND (b.owner_id = auth.uid()))))`
  - CHECK: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = leads.business_id) AND (b.owner_id = auth.uid()))))`

- `leads` / **owners view leads on their business** / SELECT / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = leads.business_id) AND (b.owner_id = auth.uid()))))`
  - CHECK: `not applicable`

- `leads` / **users view own leads** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `payments` / **payments admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `payments` / **payments owner read** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `review_responses` / **admins manage responses** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `review_responses` / **owner creates response** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() = owner_id) AND (EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = review_responses.business_id) AND (b.owner_id = auth.uid())))))`

- `review_responses` / **owner deletes response** / DELETE / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `not applicable`

- `review_responses` / **owner updates response** / UPDATE / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `(auth.uid() = owner_id)`

- `review_responses` / **responses public read approved** / SELECT / {public}:
  - USING: `(EXISTS ( SELECT 1    FROM reviews r   WHERE ((r.id = review_responses.review_id) AND (r.status = 'approved'::moderation_status))))`
  - CHECK: `not applicable`

- `reviews` / **admins manage reviews** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `reviews` / **approved reviews public** / SELECT / {public}:
  - USING: `(status = 'approved'::moderation_status)`
  - CHECK: `not applicable`

- `reviews` / **owners view approved reviews on their business** / SELECT / {authenticated}:
  - USING: `((status = 'approved'::moderation_status) AND (EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = reviews.business_id) AND (b.owner_id = auth.uid())))))`
  - CHECK: `not applicable`

- `reviews` / **users create own reviews** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = user_id)`

- `reviews` / **users delete own reviews** / DELETE / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reviews` / **users update own pending reviews** / UPDATE / {authenticated}:
  - USING: `((auth.uid() = user_id) AND (status = 'pending'::moderation_status))`
  - CHECK: `(auth.uid() = user_id)`

- `reviews` / **users view own reviews** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_business_commercial(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_business_internal_notes(_ids uuid[])` | True | False | True | ['search_path=public'] |
| `admin_claim_approve(_claim_id uuid, _notes text, _allow_transfer boolean)` | True | False | True | ['search_path=public'] |
| `admin_claim_begin_review(_claim_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_claim_cancel(_claim_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_claim_queue(_statuses text[], _search text, _stale_only boolean, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `admin_claim_reject(_claim_id uuid, _reason text, _findings text)` | True | False | True | ['search_path=public'] |
| `admin_claim_request_verification(_claim_id uuid, _reason text, _method claim_verification_method)` | True | False | True | ['search_path=public'] |
| `admin_deals_business_detail(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_deals_invite_business(_business_id uuid, _email text, _name text, _note text, _ttl_days integer)` | True | False | True | ['search_path=public'] |
| `admin_directory_assign_replacement_v1(_listing uuid, _role text, _candidate uuid, _asset_version integer, _expected_revision timestamp with time zone, _expected_status text, _expected_reference text)` | True | False | True | ['search_path=public, pg_temp'] |
| `admin_directory_demand_gaps(_dimension text, _days integer, _limit integer, _environment text)` | True | True | True | ['search_path=public'] |
| `admin_directory_offers_internal()` | True | False | True | ['search_path=public'] |
| `admin_directory_opportunities(_days integer, _limit integer, _tier text, _status text, _city text, _category text, _plan text, _claimed boolean, _assigned_to uuid)` | True | True | True | ['search_path=public'] |
| `admin_directory_overview(_days integer, _environment text)` | True | True | True | ['search_path=public'] |
| `admin_directory_top_businesses(_days integer, _limit integer, _environment text)` | True | True | True | ['search_path=public'] |
| `admin_directory_top_queries(_days integer, _limit integer, _zero_only boolean, _environment text)` | True | True | True | ['search_path=public'] |
| `admin_enroll_founding_business(_business_id uuid, _offer_code text, _reason text, _note text)` | True | True | True | ['search_path=public'] |
| `admin_grant_business_entitlement(_business_id uuid, _feature_key text, _value jsonb, _expires_at timestamp with time zone, _reason text, _starts_at timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `admin_revoke_business_entitlement(_override_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_revoke_business_ownership(_business_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_set_business_featured(_business_id uuid, _featured boolean, _ends_at timestamp with time zone, _reason text, _source text)` | True | False | True | ['search_path=public'] |
| `admin_set_business_plan(_business_id uuid, _plan text, _expires_at timestamp with time zone, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_transfer_business_ownership(_business_id uuid, _new_owner_id uuid, _reason text, _claim_id uuid)` | True | False | True | ['search_path=public'] |
| `billing_claim_webhook_event(_provider_event_id text, _event_type text, _environment billing_environment, _object_id text, _event_created_at timestamp with time zone)` | True | False | False | ['search_path=public'] |
| `billing_provision_business_featured(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `billing_provision_business_plan(_business_id uuid)` | True | False | False | ['search_path=public'] |
| `business_claims_guard()` | True | True | True | ['search_path=public'] |
| `business_completeness(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `business_effective_plan(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `business_entitlement(_business_id uuid, _key text)` | True | False | True | ['search_path=public'] |
| `business_entitlement_bool(_business_id uuid, _key text)` | True | False | True | ['search_path=public'] |
| `business_entitlement_int(_business_id uuid, _key text, _fallback integer)` | True | False | True | ['search_path=public'] |
| `business_featured_effective(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `business_market(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `business_open_now(_hours jsonb, _tz text)` | False | True | True | ['search_path=public'] |
| `businesses_enforce_entitlements()` | True | True | True | ['search_path=public'] |
| `businesses_guard_protected()` | True | True | True | ['search_path=public'] |
| `businesses_refresh_search_vector()` | False | True | True | ['search_path=public'] |
| `can_act_for_business(_user_id uuid, _business_id uuid)` | True | False | True | ['search_path=public'] |
| `can_read_business_metrics(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `cancel_own_claim(_claim_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `compute_claim_risk_flags(_claim_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_business_phone(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_claim(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_owns_business(_business_id uuid, _user_id uuid)` | True | True | True | ['search_path=public'] |
| `directory_analytics_started_at()` | True | True | True | ['search_path=public'] |
| `directory_category_counts(_state text, _city text)` | True | True | True | ['search_path=public'] |
| `directory_checkout_gate(_plan_code text, _environment billing_environment)` | True | True | True | ['search_path=public'] |
| `directory_city_counts(_state text, _limit integer)` | True | True | True | ['search_path=public'] |
| `directory_commercial_snapshot(_days integer)` | True | True | True | ['search_path=public'] |
| `directory_location_suggest(_q text, _limit integer)` | True | True | True | ['search_path=public'] |
| `directory_nearest_city(_lat double precision, _lng double precision)` | True | True | True | ['search_path=public'] |
| `directory_suggest(_q text, _limit integer)` | True | True | True | ['search_path=public'] |
| `directory_upgrade_score(_business_id uuid, _days integer)` | True | True | True | ['search_path=public'] |
| `events_eligible_businesses()` | True | False | True | ['search_path=public'] |
| `get_effective_business_entitlements(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `handle_claim_approval()` | True | False | False | ['search_path=public'] |
| `has_claim_permission(_user_id uuid, _permission text)` | True | False | True | ['search_path=public'] |
| `jobs_admin_directory_opportunities(_limit integer)` | True | True | True | ['search_path=public'] |
| `log_directory_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `news_campaign_claim(_id uuid, _limit integer)` | True | False | False | ['search_path=public'] |
| `owner_business_billing(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `owner_business_commercial(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `owner_directory_daily(_business_id uuid, _days integer, _environment text)` | True | True | True | ['search_path=public'] |
| `owner_directory_metrics(_business_id uuid, _days integer, _environment text)` | True | True | True | ['search_path=public'] |
| `owner_directory_top_queries(_business_id uuid, _days integer, _limit integer, _environment text)` | True | True | True | ['search_path=public'] |
| `recalc_business_rating(_business_id uuid)` | True | False | False | ['search_path=public'] |
| `reels_owns_business(_business_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `rollup_business_metrics(_from date, _to date)` | True | True | True | ['search_path=public'] |
| `search_businesses(_q text, _category text, _state text, _city text, _neighborhood text, _verified_only boolean, _featured_only boolean, _open_now boolean, _min_rating numeric, _price_ranges text[], _lat double precision, _lng double precision, _radius_mi double precision, _sort text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `search_businesses_discovery_v2(_q text, _category text, _state text, _city text, _neighborhood text, _verified_only boolean, _featured_only boolean, _open_now boolean, _min_rating numeric, _price_ranges text[], _lat double precision, _lng double precision, _radius_mi double precision, _sort text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `storage_business_media_readable(_name text)` | True | True | True | ['search_path=public'] |
| `submit_business_claim(_business_id uuid, _full_name text, _relationship claim_relationship, _phone text, _email text, _verification_method claim_verification_method, _message text, _proof_url text, _evidence_paths text[])` | True | False | True | ['search_path=public'] |
| `sync_business_featured_from_campaigns(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `video_owns_business(_business_id uuid, _user_id uuid)` | True | False | True | ['search_path=public'] |
## Marketplace

**Ownership:** classifieds_listings.seller_id; optional business_id does not itself confer org authority. Inquiry seller_user_id/buyer_user_id + listing_id; seller_profiles.user_id.

**Routes/components:** Classifieds/ClassifiedListing/PostClassified; DashboardMarketplace/Inquiries; /marketplace/new, /marketplace/listing/:id/:slug, /dashboard/marketplace and inquiries/performance/:id.

**Storage/notifications:** marketplace-media/shared media; listing eligibility/test/expiry gates; inquiry/listing notifications, private seller/buyer message paths. Promotions separate.

### Canonical columns

- `classifieds_listings`: `id`, `seller_id`, `title`, `description` (nullable), `price_cents` (nullable), `currency`, `category`, `subcategory` (nullable), `condition` (nullable), `listing_type`, `state` (nullable), `city` (nullable), `neighborhood` (nullable), `latitude` (nullable), `longitude` (nullable), `images`, `tags`, `is_featured`, `is_urgent`, `is_negotiable`, `status`, `views_count`, `contact_phone` (nullable), `contact_whatsapp` (nullable), `contact_email` (nullable), `created_at`, `updated_at`, `featured_tier`, `business_id` (nullable), `phone_clicks`, `whatsapp_clicks`, `email_clicks`, `inquiry_count`, `saves_count`, `moderation_notes` (nullable), `expires_at` (nullable), `report_count`, `submitted_at` (nullable), `published_at` (nullable), `moderated_at` (nullable), `moderated_by` (nullable), `moderation_reason` (nullable), `featured_starts_at` (nullable), `featured_ends_at` (nullable), `featured_source` (nullable), `category_id` (nullable), `subcategory_id` (nullable), `zip` (nullable), `location_mode`, `search_vector` (nullable), `expired_at` (nullable), `renewed_at` (nullable), `renewal_count`, `is_test`
- `seller_profiles`: `id`, `user_id`, `display_name` (nullable), `avatar_url` (nullable), `bio` (nullable), `city` (nullable), `state` (nullable), `member_since`, `response_rate`, `rating`, `listings_count`, `email_verified`, `phone_verified`, `identity_verified`, `business_verified`, `badge`, `created_at`, `updated_at`, `cohort`
- `marketplace_inquiries`: `id`, `listing_id`, `seller_user_id`, `business_id` (nullable), `buyer_user_id` (nullable), `buyer_name`, `buyer_email`, `buyer_phone` (nullable), `message`, `inquiry_type`, `status`, `source`, `listing_title_snapshot` (nullable), `seller_read_at` (nullable), `seller_replied_at` (nullable), `closed_at` (nullable), `created_at`, `updated_at`
- `marketplace_inquiry_notifications`: `id`, `inquiry_id`, `recipient_user_id`, `channel`, `status`, `error` (nullable), `read_at` (nullable), `created_at`
- `marketplace_listing_notifications`: `id`, `listing_id`, `recipient_user_id`, `kind`, `cycle_key` (nullable), `title`, `body` (nullable), `channel`, `read_at` (nullable), `created_at`
- `saved_listings`: `id`, `user_id`, `listing_id`, `created_at`
- `marketplace_promotions`: `id`, `listing_id`, `seller_id`, `product_code`, `kind`, `category_id` (nullable), `city` (nullable), `state` (nullable), `status`, `source`, `starts_at` (nullable), `ends_at` (nullable), `duration_days`, `price_cents`, `currency`, `environment`, `provider_session_id` (nullable), `provider_payment_id` (nullable), `granted_by` (nullable), `reason` (nullable), `cancelled_at` (nullable), `cancelled_by` (nullable), `created_at`, `updated_at`
- `marketplace_promotion_checkouts`: `id`, `promotion_id` (nullable), `listing_id`, `user_id`, `product_code`, `environment`, `provider_session_id` (nullable), `provider_customer_id` (nullable), `provider_price_id` (nullable), `status`, `expires_at`, `created_at`, `updated_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| classifieds_listings | anon | false | false | false | false | true |
| classifieds_listings | authenticated | true | true | true | true | true |
| marketplace_inquiries | anon | false | false | false | false | true |
| marketplace_inquiries | authenticated | true | true | true | false | true |
| marketplace_inquiry_notifications | anon | true | false | false | false | true |
| marketplace_inquiry_notifications | authenticated | true | false | true | false | true |
| marketplace_listing_notifications | anon | true | false | false | false | true |
| marketplace_listing_notifications | authenticated | true | false | true | false | true |
| marketplace_promotion_checkouts | anon | true | false | false | false | true |
| marketplace_promotion_checkouts | authenticated | true | false | false | false | true |
| marketplace_promotions | anon | true | false | false | false | true |
| marketplace_promotions | authenticated | true | false | false | false | true |
| saved_listings | anon | true | true | true | true | true |
| saved_listings | authenticated | true | true | true | true | true |
| seller_profiles | anon | false | false | false | false | true |
| seller_profiles | authenticated | false | true | true | true | true |

- `classifieds_listings` / **gated listing reads** / SELECT / {public}:
  - USING: `((auth.uid() = seller_id) OR marketplace_viewer_is_staff() OR (marketplace_public_enabled() AND (is_test = false) AND (status = ANY (ARRAY['active'::classified_status, 'sold'::classified_status])) AND ((expires_at IS NULL) OR (expires_at > now()))))`
  - CHECK: `not applicable`

- `classifieds_listings` / **sellers delete own** / DELETE / {authenticated}:
  - USING: `((auth.uid() = seller_id) OR marketplace_is_staff('suspend'::text))`
  - CHECK: `not applicable`

- `classifieds_listings` / **sellers insert own** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = seller_id)`

- `classifieds_listings` / **sellers update own** / UPDATE / {authenticated}:
  - USING: `((auth.uid() = seller_id) OR marketplace_is_staff('review'::text))`
  - CHECK: `((auth.uid() = seller_id) OR marketplace_is_staff('review'::text))`

- `marketplace_inquiries` / **buyers read their own inquiries** / SELECT / {authenticated}:
  - USING: `((buyer_user_id IS NOT NULL) AND (buyer_user_id = auth.uid()))`
  - CHECK: `not applicable`

- `marketplace_inquiries` / **marketplace staff read inquiries** / SELECT / {authenticated}:
  - USING: `marketplace_is_staff('view'::text)`
  - CHECK: `not applicable`

- `marketplace_inquiries` / **sellers read their listing inquiries** / SELECT / {authenticated}:
  - USING: `((seller_user_id = auth.uid()) OR ((business_id IS NOT NULL) AND can_act_for_business(auth.uid(), business_id)))`
  - CHECK: `not applicable`

- `marketplace_inquiry_notifications` / **recipients read their notifications** / SELECT / {authenticated}:
  - USING: `((recipient_user_id = auth.uid()) OR marketplace_is_staff('view'::text))`
  - CHECK: `not applicable`

- `marketplace_listing_notifications` / **recipients mark their listing notifications read** / UPDATE / {authenticated}:
  - USING: `(recipient_user_id = auth.uid())`
  - CHECK: `(recipient_user_id = auth.uid())`

- `marketplace_listing_notifications` / **recipients read their listing notifications** / SELECT / {authenticated}:
  - USING: `((recipient_user_id = auth.uid()) OR marketplace_is_staff('view'::text))`
  - CHECK: `not applicable`

- `marketplace_promotion_checkouts` / **Payer reads own promotion checkouts** / SELECT / {authenticated}:
  - USING: `((user_id = auth.uid()) OR marketplace_is_staff('view'::text))`
  - CHECK: `not applicable`

- `marketplace_promotions` / **Sellers read own promotions** / SELECT / {authenticated}:
  - USING: `((seller_id = auth.uid()) OR marketplace_is_staff('view'::text))`
  - CHECK: `not applicable`

- `saved_listings` / **users add own saves** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = user_id)`

- `saved_listings` / **users delete own saves** / DELETE / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `saved_listings` / **users view own saves** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `seller_profiles` / **gated seller profile reads** / SELECT / {public}:
  - USING: `((auth.uid() = user_id) OR marketplace_viewer_is_staff() OR marketplace_public_enabled())`
  - CHECK: `not applicable`

- `seller_profiles` / **users insert own seller profile** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = user_id)`

- `seller_profiles` / **users update own seller profile** / UPDATE / {authenticated}:
  - USING: `((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role))`
  - CHECK: `((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role))`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_marketplace_category_performance(_days integer, _environment text, _limit integer)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_commercial_overview()` | True | True | True | ['search_path=public'] |
| `admin_marketplace_grant_promotion(_listing_id uuid, _product_code text, _source text, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_launch_readiness()` | True | True | True | ['search_path=public'] |
| `admin_marketplace_location_performance(_days integer, _environment text, _limit integer)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_overview(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_pilot_readiness()` | True | False | True | ['search_path=public'] |
| `admin_marketplace_placement_inventory()` | True | True | True | ['search_path=public'] |
| `admin_marketplace_promotion_report(_days integer)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_promotions(_status text, _limit integer)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_search_terms(_days integer, _environment text, _zero_only boolean, _limit integer)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_seller_responsiveness(_days integer, _limit integer)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_set_launch_state(_state text, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_set_launch_switch(_key text, _value boolean, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_set_placement_inventory(_category_id uuid, _city text, _state text, _capacity integer, _sellable boolean, _notes text)` | True | True | True | ['search_path=public'] |
| `admin_marketplace_set_seller_cohort(_seller_user_id uuid, _cohort text, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_marketplace_supply_board()` | True | False | True | ['search_path=public'] |
| `classifieds_guard_delete()` | True | True | True | ['search_path=public'] |
| `classifieds_guard_protected()` | True | True | True | ['search_path=public'] |
| `classifieds_guard_taxonomy()` | True | True | True | ['search_path=public'] |
| `log_marketplace_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `marketplace_action_allowed(_action text)` | True | True | True | ['search_path=public'] |
| `marketplace_activate_promotion(_promotion_id uuid, _provider_payment_id text)` | True | False | False | ['search_path=public'] |
| `marketplace_admin_overview()` | True | True | True | ['search_path=public'] |
| `marketplace_apply_publication_expiry(_listing_id uuid)` | True | False | False | ['search_path=public'] |
| `marketplace_authorize_promotion_checkout(_user_id uuid, _listing_id uuid, _product_code text, _environment text)` | True | False | False | ['search_path=public'] |
| `marketplace_cancel_promotion(_promotion_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `marketplace_category_counts()` | True | True | True | ['search_path=public'] |
| `marketplace_city_counts(_limit integer)` | True | True | True | ['search_path=public'] |
| `marketplace_cleanup_orphan_media()` | True | False | False | ['search_path="public, storage"'] |
| `marketplace_create_inquiry(_listing_id uuid, _name text, _email text, _message text, _phone text, _inquiry_type text, _source text)` | True | True | True | ['search_path=public'] |
| `marketplace_event_is_test_listing(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_events_stamp_launch_state()` | True | True | True | ['search_path=public'] |
| `marketplace_expire_listings()` | True | False | False | ['search_path=public'] |
| `marketplace_expire_promotions()` | True | False | True | ['search_path=public'] |
| `marketplace_get_public_listing(_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_get_public_seller(_ref uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_guest_inquiries_allowed()` | True | True | True | ['search_path=public'] |
| `marketplace_in_pilot_scope(_category_slug text, _city text)` | True | True | True | ['search_path=public'] |
| `marketplace_inquiries_touch()` | False | True | True | ['search_path=public'] |
| `marketplace_is_staff(_permission text)` | True | False | True | ['search_path=public'] |
| `marketplace_launch_status()` | True | True | True | ['search_path=public'] |
| `marketplace_launch_transition_allowed(_from text, _to text)` | False | True | True | ['search_path=public'] |
| `marketplace_listing_duration_days(_listing_id uuid)` | True | False | True | ['search_path=public'] |
| `marketplace_listing_insights(_listing_id uuid, _days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `marketplace_listing_promotions(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_market_capacity(_category_id uuid, _city text, _state text)` | True | True | True | ['search_path=public'] |
| `marketplace_media_guard()` | True | True | True | ['search_path=public'] |
| `marketplace_moderate_listing(_listing_id uuid, _action text, _reason text, _expected_status text)` | True | False | True | ['search_path=public'] |
| `marketplace_norm_state(_s text)` | False | True | True | ['search_path=public'] |
| `marketplace_permission(_user_id uuid, _permission text)` | True | False | True | ['search_path=public'] |
| `marketplace_promotion_effective(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_promotion_offers(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_public_enabled()` | True | True | True | ['search_path=public'] |
| `marketplace_public_recent_listings(_limit integer)` | True | True | True | ['search_path=public'] |
| `marketplace_public_sitemap_listings()` | True | True | True | ['search_path=public'] |
| `marketplace_renew_listing(_listing_id uuid)` | True | False | True | ['search_path=public'] |
| `marketplace_report_listing(_listing_id uuid, _reason text, _details text, _reporter_email text)` | True | True | True | ['search_path=public'] |
| `marketplace_reserve_promotion(_listing_id uuid, _product_code text, _environment text)` | True | True | True | ['search_path=public'] |
| `marketplace_reset_report_count(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_resolve_listing_reports(_listing_id uuid, _action text, _note text)` | True | True | True | ['search_path=public'] |
| `marketplace_resolve_report(_report_id uuid, _action text, _note text, _listing_action text)` | True | True | True | ['search_path=public'] |
| `marketplace_search(_q text, _category text, _subcategory text, _city text, _state text, _zip text, _neighborhood text, _listing_type text, _condition text, _seller_type text, _remote_only boolean, _include_remote boolean, _min_price integer, _max_price integer, _free_only boolean, _sort text, _page integer, _page_size integer, _featured_only boolean)` | True | True | True | ['search_path=public'] |
| `marketplace_search_discovery_v2(_q text, _category text, _subcategory text, _city text, _state text, _zip text, _neighborhood text, _listing_type text, _condition text, _seller_type text, _remote_only boolean, _include_remote boolean, _min_price integer, _max_price integer, _free_only boolean, _sort text, _page integer, _page_size integer, _featured_only boolean)` | True | True | True | ['search_path=public'] |
| `marketplace_seller_listing_performance(_days integer, _environment text, _limit integer)` | True | False | True | ['search_path=public'] |
| `marketplace_seller_overview(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `marketplace_set_category_duration(_category_id uuid, _days integer)` | True | False | True | ['search_path=public'] |
| `marketplace_set_featured(_listing_id uuid, _featured boolean, _tier featured_tier, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _source text)` | True | False | True | ['search_path=public'] |
| `marketplace_set_inquiry_status(_inquiry_id uuid, _status text)` | True | True | True | ['search_path=public'] |
| `marketplace_set_seller_trust(_user_id uuid, _badge text, _identity_verified boolean, _business_verified boolean, _note text)` | True | True | True | ['search_path=public'] |
| `marketplace_sync_listing_images()` | True | True | True | ['search_path=public'] |
| `marketplace_sync_listing_promotion(_listing_id uuid)` | True | False | False | ['search_path=public'] |
| `marketplace_touch_updated_at()` | False | True | True | ['search_path=public'] |
| `marketplace_viewer_is_staff()` | True | True | True | ['search_path=public'] |
| `storage_marketplace_media_readable(_name text)` | True | True | True | ['search_path=public'] |
## News

**Ownership:** news_articles.created_by/submitted_by and staff/editorial attribution fields; news_story_submissions.submitter_id. No entity author/grant authority installed.

**Routes/components:** News/NewsArticle/SubmitStory; DashboardNews/Editor/Preview; /news/submit, /news/:category/:slug, /dashboard/news/new/:id and preview; /admin/news*.

**Storage/notifications:** shared media; private staff notes/subscriber contact projections; news-subscribe/news-campaign-worker and transactional email, confirmation/preferences/unsubscribe and contributor invitation paths.

### Canonical columns

- `news_articles`: `id`, `business_id` (nullable), `title`, `slug`, `excerpt` (nullable), `body` (nullable), `cover_image` (nullable), `author` (nullable), `tags`, `published_at` (nullable), `status`, `created_at`, `updated_at`, `category` (nullable), `subcategory` (nullable), `seo_title` (nullable), `seo_description` (nullable), `canonical_url` (nullable), `source` (nullable), `source_url` (nullable), `wordpress_imported`, `is_sponsored`, `is_featured`, `is_breaking`, `scheduled_at` (nullable), `related_event_id` (nullable), `related_deal_id` (nullable), `editorial_state`, `subheadline` (nullable), `author_id` (nullable), `created_by` (nullable), `updated_by` (nullable), `submitted_by` (nullable), `reviewed_by` (nullable), `approved_by` (nullable), `scheduled_by` (nullable), `published_by` (nullable), `archived_by` (nullable), `submitted_at` (nullable), `reviewed_at` (nullable), `approved_at` (nullable), `archived_at` (nullable), `first_published_at` (nullable), `correction_note` (nullable), `review_note` (nullable), `revision_count`, `content_class`, `assigned_editor_id` (nullable), `assigned_at` (nullable), `category_id` (nullable), `geo_scope`, `primary_city_id` (nullable), `primary_state_code` (nullable), `primary_country` (nullable), `search_doc` (nullable), `source_submission_id` (nullable)
- `news_story_submissions`: `id`, `submitter_id`, `submitter_name` (nullable), `submitter_email` (nullable), `submitter_phone` (nullable), `title`, `summary`, `body`, `suggested_category` (nullable), `suggested_topic` (nullable), `city` (nullable), `state_code` (nullable), `source_url` (nullable), `media_paths`, `rights_attested`, `status`, `submitted_at` (nullable), `reviewed_at` (nullable), `reviewed_by` (nullable), `decision_note` (nullable), `staff_notes` (nullable), `converted_article_id` (nullable), `converted_at` (nullable), `converted_by` (nullable), `created_at`, `updated_at`
- `news_contributors`: `id`, `user_id` (nullable), `author_id` (nullable), `display_name`, `contact_email` (nullable), `contact_phone` (nullable), `city_id` (nullable), `state_code` (nullable), `status`, `primary_editor_id` (nullable), `source` (nullable), `coverage_interest` (nullable), `staff_owner_id` (nullable), `onboarded_at` (nullable), `activated_at` (nullable), `deactivated_at` (nullable), `last_contacted_at` (nullable), `first_draft_at` (nullable), `first_published_at` (nullable), `last_activity_at` (nullable), `is_canary`, `created_by` (nullable), `created_at`, `updated_at`
- `news_assignments`: `id`, `working_title`, `brief` (nullable), `contributor_id` (nullable), `editor_id` (nullable), `category_slug` (nullable), `topic_id` (nullable), `city_id` (nullable), `state_code` (nullable), `due_date` (nullable), `status`, `source_kind`, `source_query` (nullable), `article_id` (nullable), `notes` (nullable), `is_canary`, `created_by` (nullable), `created_at`, `updated_at`, `closed_at` (nullable)
- `news_editorial_notes`: `id`, `article_id`, `author_id` (nullable), `body`, `is_internal`, `created_at`, `updated_at`
- `news_subscribers`: `id`, `email`, `email_normalized`, `status`, `source`, `user_id` (nullable), `consent_version`, `consent_at` (nullable), `consent_source` (nullable), `verified_at` (nullable), `unsubscribed_at` (nullable), `unsubscribe_source` (nullable), `suppressed_at` (nullable), `suppression_reason` (nullable), `prefs_updated_at` (nullable), `verify_token_hash` (nullable), `verify_expires_at` (nullable), `verify_sent_at` (nullable), `verify_attempts`, `manage_token_hash` (nullable), `last_signup_at`, `is_canary`, `created_at`, `updated_at`, `manage_token_plain` (nullable)
- `news_subscriber_preferences`: `subscriber_id`, `kind`, `value`, `created_at`
- `news_campaigns`: `id`, `name`, `subject`, `preheader` (nullable), `heading` (nullable), `intro` (nullable), `cta_label` (nullable), `cta_url` (nullable), `from_name`, `from_email` (nullable), `audience`, `status`, `blocked_reason` (nullable), `scheduled_at` (nullable), `sent_at` (nullable), `created_by` (nullable), `approved_by` (nullable), `is_canary`, `created_at`, `updated_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| news_articles | anon | true | true | true | true | true |
| news_articles | authenticated | true | true | true | true | true |
| news_assignments | anon | true | true | true | true | true |
| news_assignments | authenticated | true | true | true | true | true |
| news_campaigns | anon | false | false | false | false | true |
| news_campaigns | authenticated | false | false | false | false | true |
| news_contributors | anon | true | true | true | true | true |
| news_contributors | authenticated | true | true | true | true | true |
| news_editorial_notes | anon | true | true | true | true | true |
| news_editorial_notes | authenticated | true | true | true | true | true |
| news_story_submissions | anon | true | true | true | true | true |
| news_story_submissions | authenticated | true | true | true | true | true |
| news_subscriber_preferences | anon | false | false | false | false | true |
| news_subscriber_preferences | authenticated | false | false | false | false | true |
| news_subscribers | anon | false | false | false | false | true |
| news_subscribers | authenticated | false | false | false | false | true |

- `news_articles` / **news contributor create own** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(news_is_contributor(auth.uid()) AND (created_by = auth.uid()))`

- `news_articles` / **news contributor edit own unpublished** / UPDATE / {authenticated}:
  - USING: `(news_is_contributor(auth.uid()) AND (created_by = auth.uid()) AND (editorial_state = ANY (ARRAY['draft'::news_editorial_state, 'rejected'::news_editorial_state])))`
  - CHECK: `((created_by = auth.uid()) AND (editorial_state = ANY (ARRAY['draft'::news_editorial_state, 'rejected'::news_editorial_state])))`

- `news_articles` / **news contributor read own** / SELECT / {authenticated}:
  - USING: `(news_is_contributor(auth.uid()) AND ((created_by = auth.uid()) OR (author_id IN ( SELECT news_authors.id    FROM news_authors   WHERE (news_authors.user_id = auth.uid())))))`
  - CHECK: `not applicable`

- `news_articles` / **news editor edit** / UPDATE / {authenticated}:
  - USING: `news_is_editor(auth.uid())`
  - CHECK: `news_is_editor(auth.uid())`

- `news_articles` / **news public read published** / SELECT / {public}:
  - USING: `((editorial_state = 'published'::news_editorial_state) AND (status = 'published'::content_status) AND (published_at IS NOT NULL) AND (published_at <= clock_timestamp()))`
  - CHECK: `not applicable`

- `news_articles` / **news staff read all** / SELECT / {authenticated}:
  - USING: `news_is_editor(auth.uid())`
  - CHECK: `not applicable`

- `news_assignments` / **contributor reads own assignments** / SELECT / {authenticated}:
  - USING: `(contributor_id IN ( SELECT news_contributors.id    FROM news_contributors   WHERE (news_contributors.user_id = auth.uid())))`
  - CHECK: `not applicable`

- `news_assignments` / **news ops staff only** / ALL / {authenticated}:
  - USING: `news_is_staff(auth.uid())`
  - CHECK: `news_is_staff(auth.uid())`

- `news_campaigns` / **news_campaigns_staff_read** / SELECT / {authenticated}:
  - USING: `news_is_staff(auth.uid())`
  - CHECK: `not applicable`

- `news_contributors` / **contributor reads own record** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `news_contributors` / **news ops staff manage contributors** / ALL / {authenticated}:
  - USING: `news_is_staff(auth.uid())`
  - CHECK: `news_is_staff(auth.uid())`

- `news_editorial_notes` / **notes readable by staff and article owner** / SELECT / {authenticated}:
  - USING: `(news_is_editor(auth.uid()) OR ((is_internal = false) AND (EXISTS ( SELECT 1    FROM news_articles a   WHERE ((a.id = news_editorial_notes.article_id) AND (a.created_by = auth.uid()))))))`
  - CHECK: `not applicable`

- `news_editorial_notes` / **notes writable by staff and article owner** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((author_id = auth.uid()) AND (news_is_editor(auth.uid()) OR ((is_internal = false) AND (EXISTS ( SELECT 1    FROM news_articles a   WHERE ((a.id = news_editorial_notes.article_id) AND (a.created_by = auth.uid())))))))`

- `news_story_submissions` / **news submissions staff manage** / ALL / {authenticated}:
  - USING: `news_is_editor(auth.uid())`
  - CHECK: `news_is_editor(auth.uid())`

- `news_subscriber_preferences` / **news_sub_prefs_no_client** / SELECT / {authenticated}:
  - USING: `false`
  - CHECK: `not applicable`

- `news_subscribers` / **news_subscribers_no_client** / SELECT / {authenticated}:
  - USING: `false`
  - CHECK: `not applicable`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_news_submission_convert(_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_news_submission_detail(_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_news_submission_review(_id uuid, _action text, _note text)` | True | False | True | ['search_path=public'] |
| `admin_news_submissions(_status news_submission_status, _search text, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `log_news_events(_events jsonb, _session_id text, _environment text, _user_agent text)` | True | True | True | ['search_path=public'] |
| `news_accept_contributor_invitation(_token text)` | True | False | True | ['search_path=public'] |
| `news_add_note(_article_id uuid, _body text, _internal boolean)` | True | False | True | ['search_path=public'] |
| `news_admin_subscriber_action(_id uuid, _action text, _reason text)` | True | True | True | ['search_path=public'] |
| `news_analytics_articles(_from timestamp with time zone, _to timestamp with time zone, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `news_analytics_dimension(_dimension text, _from timestamp with time zone, _to timestamp with time zone, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_analytics_overview(_from timestamp with time zone, _to timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `news_analytics_referrers(_from timestamp with time zone, _to timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `news_analytics_search(_from timestamp with time zone, _to timestamp with time zone, _zero_only boolean, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_approve(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_archive(_article_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `news_article_activity(_article_id uuid, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_article_preview(_article_id uuid)` | True | False | True | ['search_path=public'] |
| `news_article_revisions(_article_id uuid, _limit integer)` | True | True | True | ['search_path=public'] |
| `news_article_taxonomy(_article_id uuid)` | True | True | True | ['search_path=public'] |
| `news_assign_editor(_article_id uuid, _editor_id uuid)` | True | False | True | ['search_path=public'] |
| `news_audience_audit(_action text, _entity uuid, _meta jsonb)` | True | True | True | ['search_path=public'] |
| `news_audience_ids(_audience jsonb, _include_canary boolean)` | True | False | False | ['search_path=public'] |
| `news_audience_overview(_from timestamp with time zone, _to timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `news_audience_preference_distribution()` | True | True | True | ['search_path=public'] |
| `news_audience_preview(_audience jsonb, _include_canary boolean)` | True | True | True | ['search_path=public'] |
| `news_audience_sources(_from timestamp with time zone, _to timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `news_audience_subscribers(_search text, _status text, _source text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `news_audit(_action text, _article_id uuid, _actor uuid, _old text, _new text, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `news_block_delete()` | True | False | False | ['search_path=public'] |
| `news_build_search_doc(_article_id uuid)` | True | True | True | ['search_path=public'] |
| `news_campaign_begin(_id uuid)` | True | False | False | ['search_path=public'] |
| `news_campaign_claim(_id uuid, _limit integer)` | True | False | False | ['search_path=public'] |
| `news_campaign_detail(_id uuid)` | True | True | True | ['search_path=public'] |
| `news_campaign_finalize(_id uuid)` | True | False | False | ['search_path=public'] |
| `news_campaign_list(_status text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `news_campaign_mark(_recipient_id bigint, _status text, _provider_message_id text, _error text)` | True | False | False | ['search_path=public'] |
| `news_campaign_preflight(_id uuid)` | True | False | False | ['search_path=public'] |
| `news_campaign_prepare(_id uuid)` | True | True | True | ['search_path=public'] |
| `news_campaign_render(_id uuid)` | True | False | False | ['search_path=public'] |
| `news_campaign_send(_id uuid)` | True | True | True | ['search_path=public'] |
| `news_campaign_set_articles(_id uuid, _article_ids uuid[])` | True | True | True | ['search_path=public'] |
| `news_campaign_set_status(_id uuid, _status text, _scheduled_at timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `news_campaign_upsert(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `news_campaign_validate(_id uuid)` | True | True | True | ['search_path=public'] |
| `news_campaigns_due()` | True | False | False | ['search_path=public'] |
| `news_can_view_article(_uid uuid, _article_id uuid)` | True | True | True | ['search_path=public'] |
| `news_cancel_schedule(_article_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `news_contributor_invitation_preview(_token text)` | True | False | True | ['search_path=public'] |
| `news_delivery_report()` | True | True | True | ['search_path=public'] |
| `news_delivery_state()` | True | True | True | ['search_path=public'] |
| `news_editorial_queue(_state text, _search text, _assigned text, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `news_editors()` | True | False | True | ['search_path=public'] |
| `news_events_purge()` | True | False | False | ['search_path=public'] |
| `news_guard_privileged()` | True | False | False | ['search_path=public'] |
| `news_hard_delete(_article_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `news_is_admin(_uid uuid)` | True | True | True | ['search_path=public'] |
| `news_is_bot_ua(_ua text)` | False | True | True | ['search_path=public'] |
| `news_is_contributor(_uid uuid)` | True | True | True | ['search_path=public'] |
| `news_is_editor(_uid uuid)` | True | True | True | ['search_path=public'] |
| `news_is_staff(_uid uuid)` | True | True | True | ['search_path=public'] |
| `news_issue_verify_token(_email text)` | True | False | False | ['search_path=public'] |
| `news_lock(_id uuid)` | True | False | False | ['search_path=public'] |
| `news_manage_token(_sid uuid)` | True | False | False | ['search_path=public'] |
| `news_my_article_performance(_from timestamp with time zone, _to timestamp with time zone, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_my_articles(_state text, _search text, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `news_my_assignments()` | True | False | True | ['search_path=public'] |
| `news_my_counts()` | True | False | True | ['search_path=public'] |
| `news_my_submissions()` | True | False | True | ['search_path=public'] |
| `news_new_token()` | False | True | True | ['search_path=public'] |
| `news_norm_email(_email text)` | False | True | True | ['search_path=public'] |
| `news_notes(_article_id uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_activation_funnel()` | True | False | True | ['search_path=public'] |
| `news_ops_add_contributor_note(_id uuid, _body text)` | True | False | True | ['search_path=public'] |
| `news_ops_aging(_bucket text, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_ops_assignments(_status text, _contributor uuid, _section text, _search text, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `news_ops_audit(_action text, _entity_id uuid, _actor uuid, _meta jsonb)` | True | False | True | ['search_path=public'] |
| `news_ops_cadence(_days integer)` | True | False | True | ['search_path=public'] |
| `news_ops_cancel_assignment(_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `news_ops_contributor_detail(_id uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_contributor_write_state(_uid uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_contributors(_status text, _search text, _section text, _state text, _editor uuid, _inactive_only boolean, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `news_ops_convert_assignment(_id uuid, _article_id uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_coverage(_dimension text, _days integer)` | True | False | True | ['search_path=public'] |
| `news_ops_create_assignment(_payload jsonb, _force boolean)` | True | False | True | ['search_path=public'] |
| `news_ops_editor_workload()` | True | False | True | ['search_path=public'] |
| `news_ops_guard_contributor_write()` | True | False | True | ['search_path=public'] |
| `news_ops_invitations(_status text, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_ops_invite_contributor(_contributor_id uuid, _email text, _editor_id uuid, _expires_days integer)` | True | False | True | ['search_path=public'] |
| `news_ops_log_outreach(_id uuid, _channel text, _outcome text, _note text)` | True | False | True | ['search_path=public'] |
| `news_ops_person_name(_uid uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_pipeline()` | True | False | True | ['search_path=public'] |
| `news_ops_require_admin()` | True | False | True | ['search_path=public'] |
| `news_ops_require_staff()` | True | False | True | ['search_path=public'] |
| `news_ops_revoke_invitation(_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `news_ops_search_gaps(_days integer, _limit integer)` | True | False | True | ['search_path=public'] |
| `news_ops_set_contributor_status(_id uuid, _status text, _reason text)` | True | False | True | ['search_path=public'] |
| `news_ops_set_coverage(_id uuid, _sections text[], _topic_slugs text[], _city_ids uuid[], _state_codes text[])` | True | False | True | ['search_path=public'] |
| `news_ops_set_primary_editor(_id uuid, _editor_id uuid)` | True | False | True | ['search_path=public'] |
| `news_ops_settings_get()` | True | False | True | ['search_path=public'] |
| `news_ops_settings_update(_patch jsonb)` | True | False | True | ['search_path=public'] |
| `news_ops_throughput(_days integer)` | True | False | True | ['search_path=public'] |
| `news_ops_touch_activity()` | True | False | True | ['search_path=public'] |
| `news_ops_update_assignment(_id uuid, _payload jsonb)` | True | False | True | ['search_path=public'] |
| `news_ops_upsert_contributor(_payload jsonb)` | True | False | True | ['search_path=public'] |
| `news_prefs_json(_sid uuid)` | True | False | False | ['search_path=public'] |
| `news_public_article(_category text, _slug text)` | True | True | True | ['search_path=public'] |
| `news_public_cards(_category text, _featured boolean, _breaking boolean, _search text, _exclude uuid, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `news_public_categories()` | True | True | True | ['search_path=public'] |
| `news_public_location(_slug text)` | True | True | True | ['search_path=public'] |
| `news_public_locations()` | True | True | True | ['search_path=public'] |
| `news_public_recent_for_news_sitemap(_hours integer)` | True | True | True | ['search_path=public'] |
| `news_public_redirect(_category text, _slug text)` | True | True | True | ['search_path=public'] |
| `news_public_related(_article_id uuid, _limit integer)` | True | True | True | ['search_path=public'] |
| `news_public_search(_q text, _category text, _topic text, _city text, _state text, _scope text, _since text, _sort text, _featured boolean, _breaking boolean, _exclude uuid, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `news_public_search_discovery_v2(_q text, _category text, _topic text, _city text, _state text, _scope text, _since text, _sort text, _featured boolean, _breaking boolean, _exclude uuid, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `news_public_sitemap_articles()` | True | True | True | ['search_path=public'] |
| `news_public_sitemap_taxonomy()` | True | True | True | ['search_path=public'] |
| `news_public_suggest(_q text, _limit integer)` | True | True | True | ['search_path=public'] |
| `news_public_topics()` | True | True | True | ['search_path=public'] |
| `news_publish(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_publish_due()` | True | False | False | ['search_path=public'] |
| `news_queue_counts()` | True | False | True | ['search_path=public'] |
| `news_record_content_save(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_record_revision(_article_id uuid, _action text, _actor uuid, _from news_editorial_state, _to news_editorial_state, _note text)` | True | False | False | ['search_path=public'] |
| `news_refresh_search_doc(_article_id uuid)` | True | True | True | ['search_path=public'] |
| `news_reject(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_report_window(_from timestamp with time zone, _to timestamp with time zone)` | False | True | True | ['search_path=public'] |
| `news_require_publishable(_a news_articles)` | False | True | True | ['search_path=public'] |
| `news_resubscribe(_token text, _consent boolean)` | True | True | True | ['search_path=public'] |
| `news_return_to_draft(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_schedule(_article_id uuid, _publish_at timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `news_search_doc_link_trg()` | True | True | True | ['search_path=public'] |
| `news_search_doc_trg()` | True | True | True | ['search_path=public'] |
| `news_set_article_topics(_article_id uuid, _topic_slugs text[])` | True | True | True | ['search_path=public'] |
| `news_set_author(_article_id uuid, _author_id uuid)` | True | True | True | ['search_path=public'] |
| `news_set_category_active(_slug text, _active boolean)` | True | True | True | ['search_path=public'] |
| `news_set_classification(_article_id uuid, _class news_content_class)` | True | True | True | ['search_path=public'] |
| `news_set_geography(_article_id uuid, _scope text, _city_id uuid, _state_code text, _country text, _extra_city_ids uuid[], _extra_state_codes text[])` | True | True | True | ['search_path=public'] |
| `news_set_prefs(_sid uuid, _sections text[], _topics text[], _states text[], _cities text[])` | True | False | False | ['search_path=public'] |
| `news_since_window(_since text)` | False | True | True | ['search_path=public'] |
| `news_slugify(_s text)` | False | True | True | ['search_path=public'] |
| `news_snapshot(_a news_articles)` | False | True | True | ['search_path=public'] |
| `news_submission_get(_id uuid)` | True | False | True | ['search_path=public'] |
| `news_submission_public_row(s news_story_submissions)` | False | True | True | ['search_path=public'] |
| `news_submission_save(_id uuid, _title text, _summary text, _body text, _category text, _topic text, _city text, _state_code text, _source_url text, _media_paths text[], _rights_attested boolean, _name text, _email text, _phone text)` | True | False | True | ['search_path=public'] |
| `news_submission_submit(_id uuid)` | True | False | True | ['search_path=public'] |
| `news_submissions_touch_updated_at()` | False | True | True | ['search_path=public'] |
| `news_submit_for_review(_article_id uuid, _note text)` | True | True | True | ['search_path=public'] |
| `news_subscribe(_email text, _source text, _sections text[], _topics text[], _states text[], _cities text[], _consent boolean)` | True | True | True | ['search_path=public'] |
| `news_subscriber_by_token(_token text)` | True | True | True | ['search_path=public'] |
| `news_sync_category()` | True | True | True | ['search_path=public'] |
| `news_token_hash(_t text)` | False | True | True | ['search_path=public'] |
| `news_touch_updated()` | False | True | True | ['search_path=public'] |
| `news_track_url_change()` | True | True | True | ['search_path=public'] |
| `news_unsubscribe(_token text, _source text)` | True | True | True | ['search_path=public'] |
| `news_update_preferences(_token text, _sections text[], _topics text[], _states text[], _cities text[])` | True | True | True | ['search_path=public'] |
| `news_update_published(_article_id uuid, _correction_note text)` | True | False | True | ['search_path=public'] |
| `news_upsert_category(_slug text, _label text, _kicker text, _tagline text, _description text, _sort_order integer, _is_active boolean)` | True | True | True | ['search_path=public'] |
| `news_upsert_topic(_slug text, _name text, _description text, _is_active boolean)` | True | True | True | ['search_path=public'] |
| `news_valid_email(_email text)` | False | True | True | ['search_path=public'] |
| `news_verify_subscription(_token text)` | True | True | True | ['search_path=public'] |
| `reels_can_link_news(_news_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
## Reels

**Ownership:** reels.user_id; optional business_id/event_id/deal_id are links, not workspace authorization. Comments/likes/saves.user_id; poster uploaded_by+source record.

**Routes/components:** Reels/ReelDetail/DashboardReels/ReelEditor/ReelPosterPicker/AdminReelReview; /reels/:slug, /dashboard/reels/new/:id, /admin/reels/:id.

**Storage/notifications:** reels private video and shared poster media; existing public feed/cursor/thumbnail selectors, signed video; staff review reels_can_review differs from broader existing media-director permission. Both poster flags OFF; invitation/promotion paths.

### Canonical columns

- `reels`: `id`, `user_id`, `video_url` (nullable), `thumbnail_url` (nullable), `title`, `caption` (nullable), `category`, `hashtags`, `location` (nullable), `business_id` (nullable), `deal_id` (nullable), `event_id` (nullable), `is_sponsored`, `status`, `likes_count`, `comments_count`, `saves_count`, `views_count`, `reports_count`, `duration_seconds` (nullable), `created_at`, `updated_at`, `source_type`, `original_url` (nullable), `embed_url` (nullable), `youtube_id` (nullable), `slug` (nullable), `video_path` (nullable), `thumbnail_path` (nullable), `video_mime` (nullable), `city` (nullable), `state` (nullable), `is_featured`, `featured_start_at` (nullable), `featured_end_at` (nullable), `sponsor_label` (nullable), `moderation_notes` (nullable), `rejection_reason` (nullable), `reviewed_by` (nullable), `reviewed_at` (nullable), `submitted_at` (nullable), `approved_at` (nullable), `published_at` (nullable), `archived_at` (nullable), `news_article_id` (nullable), `rights_attested_at` (nullable)
- `reel_comments`: `id`, `reel_id`, `user_id`, `body`, `created_at`, `updated_at`
- `reel_likes`: `id`, `reel_id`, `user_id`, `created_at`
- `reel_saves`: `id`, `reel_id`, `user_id`, `created_at`
- `reel_reports`: `id`, `reel_id`, `user_id`, `reason`, `details` (nullable), `created_at`, `status`, `reviewed_at` (nullable), `reviewed_by` (nullable), `resolution` (nullable), `resolution_notes` (nullable), `updated_at`
- `reel_creator_invitations`: `id`, `token`, `prospect_id` (nullable), `invited_name`, `invited_email` (nullable), `status`, `expires_at`, `accepted_at` (nullable), `accepted_by` (nullable), `revoked_at` (nullable), `invited_by` (nullable), `note` (nullable), `created_at`, `updated_at`
- `reel_promotions`: `id`, `reel_id`, `creator_id` (nullable), `product_code` (nullable), `kind`, `status`, `source`, `advertiser_name` (nullable), `sponsor_label` (nullable), `disclosure_label` (nullable), `price_cents`, `currency`, `category` (nullable), `city` (nullable), `state` (nullable), `starts_at` (nullable), `ends_at` (nullable), `reason` (nullable), `created_by` (nullable), `cancelled_at` (nullable), `cancelled_by` (nullable), `created_at`, `updated_at`, `environment`, `provider_session_id` (nullable)
- `reel_poster_policy_v1`: `id`, `enforce_on_submit`, `enforce_on_approve`
- `reel_poster_provenance_v1`: `asset_id`, `source`, `selected_seconds` (nullable), `created_by`, `created_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| reel_comments | anon | false | false | false | false | true |
| reel_comments | authenticated | true | true | true | true | true |
| reel_creator_invitations | anon | true | true | true | true | true |
| reel_creator_invitations | authenticated | true | true | true | true | true |
| reel_likes | anon | false | false | false | false | true |
| reel_likes | authenticated | true | true | true | true | true |
| reel_poster_policy_v1 | anon | true | true | true | true | true |
| reel_poster_policy_v1 | authenticated | true | true | true | true | true |
| reel_poster_provenance_v1 | anon | true | true | true | true | true |
| reel_poster_provenance_v1 | authenticated | true | true | true | true | true |
| reel_promotions | anon | true | true | true | true | true |
| reel_promotions | authenticated | true | true | true | true | true |
| reel_reports | anon | false | false | false | false | true |
| reel_reports | authenticated | true | true | true | true | true |
| reel_saves | anon | false | false | false | false | true |
| reel_saves | authenticated | true | true | true | true | true |
| reels | anon | true | true | true | true | true |
| reels | authenticated | true | true | true | true | true |

- `reel_comments` / **admins manage comments** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `reel_comments` / **reel comments delete own** / DELETE / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `reel_comments` / **reel comments insert own** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((user_id = auth.uid()) AND (EXISTS ( SELECT 1    FROM reels r   WHERE ((r.id = reel_comments.reel_id) AND (r.status = 'approved'::reel_status)))))`

- `reel_comments` / **reel comments read approved** / SELECT / {authenticated}:
  - USING: `((user_id = auth.uid()) OR (EXISTS ( SELECT 1    FROM reels r   WHERE ((r.id = reel_comments.reel_id) AND (r.status = 'approved'::reel_status)))))`
  - CHECK: `not applicable`

- `reel_comments` / **reel comments update own** / UPDATE / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `(user_id = auth.uid())`

- `reel_creator_invitations` / **reel invitations staff only** / ALL / {authenticated}:
  - USING: `reels_can_review(auth.uid())`
  - CHECK: `reels_can_review(auth.uid())`

- `reel_likes` / **admins read likes** / SELECT / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `not applicable`

- `reel_likes` / **users like own on approved reels** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() = user_id) AND (EXISTS ( SELECT 1    FROM reels r   WHERE ((r.id = reel_likes.reel_id) AND (r.status = 'approved'::reel_status)))))`

- `reel_likes` / **users unlike** / DELETE / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reel_likes` / **users view own likes** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reel_poster_policy_v1` / **Staff read poster policy** / SELECT / {authenticated}:
  - USING: `COALESCE(reels_can_view(auth.uid()), false)`
  - CHECK: `not applicable`

- `reel_poster_provenance_v1` / **Own poster provenance** / SELECT / {authenticated}:
  - USING: `((created_by = auth.uid()) OR COALESCE(reels_can_view(auth.uid()), false))`
  - CHECK: `not applicable`

- `reel_promotions` / **staff read reel promotions** / SELECT / {authenticated}:
  - USING: `(reels_can_view(auth.uid()) OR (creator_id = auth.uid()))`
  - CHECK: `not applicable`

- `reel_reports` / **staff read reel reports** / SELECT / {authenticated}:
  - USING: `reels_can_view(auth.uid())`
  - CHECK: `not applicable`

- `reel_saves` / **users save own on approved reels** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() = user_id) AND (EXISTS ( SELECT 1    FROM reels r   WHERE ((r.id = reel_saves.reel_id) AND (r.status = 'approved'::reel_status)))))`

- `reel_saves` / **users unsave** / DELETE / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reel_saves` / **users view own saves** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reels` / **reels creators delete unsubmitted** / DELETE / {authenticated}:
  - USING: `((auth.uid() = user_id) AND (status = 'draft'::reel_status) AND (submitted_at IS NULL))`
  - CHECK: `not applicable`

- `reels` / **reels creators insert own draft** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((auth.uid() = user_id) AND (status = 'draft'::reel_status))`

- `reels` / **reels creators read own** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `reels` / **reels creators update own editable** / UPDATE / {authenticated}:
  - USING: `((auth.uid() = user_id) AND (status = ANY (ARRAY['draft'::reel_status, 'rejected'::reel_status])))`
  - CHECK: `((auth.uid() = user_id) AND (status = ANY (ARRAY['draft'::reel_status, 'rejected'::reel_status])))`

- `reels` / **reels public read approved** / SELECT / {anon,authenticated}:
  - USING: `(status = 'approved'::reel_status)`
  - CHECK: `not applicable`

- `reels` / **reels staff manage** / ALL / {authenticated}:
  - USING: `reels_is_staff(auth.uid())`
  - CHECK: `reels_is_staff(auth.uid())`

- `reels` / **reels staff read all** / SELECT / {authenticated}:
  - USING: `reels_is_staff(auth.uid())`
  - CHECK: `not applicable`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_reels_add_note(_reel_id uuid, _note text)` | True | False | True | ['search_path=public'] |
| `admin_reels_analytics(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `admin_reels_approve(_reel_id uuid, _notes text, _expected_status text)` | True | False | True | ['search_path=public'] |
| `admin_reels_archive(_reel_id uuid, _reason text, _expected_status text)` | True | False | True | ['search_path=public'] |
| `admin_reels_commercial_overview()` | True | True | True | ['search_path=public'] |
| `admin_reels_counts()` | True | False | True | ['search_path=public'] |
| `admin_reels_create_invitation(_prospect_id uuid, _invited_name text, _invited_email text, _days integer, _note text)` | True | True | True | ['search_path=public'] |
| `admin_reels_delete_prospect(_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_reels_detail(_reel_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_reels_editorial_update(_reel_id uuid, _payload jsonb)` | True | False | True | ['search_path=public'] |
| `admin_reels_engagement(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `admin_reels_grant_promotion(_reel_id uuid, _product_code text, _source text, _advertiser text, _label text, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_reels_invitations(_status text)` | True | True | True | ['search_path=public'] |
| `admin_reels_link_entities(_reel_id uuid, _business_id uuid, _deal_id uuid, _event_id uuid, _news_article_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_reels_log_outreach(_prospect_id uuid, _channel text, _status text, _notes text, _next_action text, _next_action_at timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `admin_reels_missing_posters_v1(_q text, _category text, _city text, _state text, _limit integer, _offset integer)` | True | False | True | ['search_path=public, pg_temp'] |
| `admin_reels_notes(_reel_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_reels_pilot_settings()` | True | True | True | ['search_path=public'] |
| `admin_reels_placement_inventory()` | True | True | True | ['search_path=public'] |
| `admin_reels_promotion_delivery(_promotion_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_reels_promotion_report(_days integer)` | True | True | True | ['search_path=public'] |
| `admin_reels_promotions(_status text, _limit integer)` | True | True | True | ['search_path=public'] |
| `admin_reels_prospect_outreach(_prospect_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_reels_prospects(_stage text, _q text)` | True | True | True | ['search_path=public'] |
| `admin_reels_queue(_status text, _q text, _category text, _city text, _state text, _creator uuid, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `admin_reels_reject(_reel_id uuid, _reason text, _notes text, _expected_status text)` | True | False | True | ['search_path=public'] |
| `admin_reels_reports(_status text, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `admin_reels_resolve_report(_report_id uuid, _resolution text, _notes text)` | True | False | True | ['search_path=public'] |
| `admin_reels_revoke_invitation(_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_reels_set_featured(_reel_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `admin_reels_set_pilot_settings(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `admin_reels_set_placement_inventory(_category text, _city text, _state text, _capacity integer, _sellable boolean, _notes text)` | True | True | True | ['search_path=public'] |
| `admin_reels_set_sponsored(_reel_id uuid, _sponsored boolean, _label text)` | True | False | True | ['search_path=public'] |
| `admin_reels_supply_gaps(_limit integer)` | True | True | True | ['search_path=public'] |
| `admin_reels_timeline(_reel_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_reels_upsert_prospect(_payload jsonb, _id uuid)` | True | True | True | ['search_path=public'] |
| `increment_reel_view(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reel_poster_cancel_v1(_reel uuid, _asset uuid, _version integer, _moderation text)` | True | False | True | ['search_path=public, pg_temp'] |
| `reel_poster_policy_guard_v1()` | True | False | False | ['search_path=public, pg_temp'] |
| `reel_poster_provenance_set_v1(_reel uuid, _asset uuid, _version integer, _source text, _seconds numeric)` | True | False | True | ['search_path=public, pg_temp'] |
| `reel_poster_ready_v1(_asset uuid)` | True | False | False | ['search_path=public, pg_temp'] |
| `reel_poster_state_v1(_reel uuid)` | True | False | True | ['search_path=public, pg_temp'] |
| `reels_accept_invitation(_token text)` | True | True | True | ['search_path=public'] |
| `reels_activate_promotion(_promotion_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_admin_capabilities()` | True | False | True | ['search_path=public'] |
| `reels_audit(_action text, _reel_id uuid, _actor uuid, _old text, _new text, _reason text, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `reels_authorize_promotion_checkout(_user_id uuid, _reel_id uuid, _product_code text, _environment text)` | True | False | False | ['search_path=public'] |
| `reels_build_slug(_title text, _id uuid)` | False | True | True | ['search_path=public'] |
| `reels_bump_counter()` | True | False | False | ['search_path=public'] |
| `reels_can_commercial(_uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_can_link_deal(_deal_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_can_link_event(_event_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_can_link_news(_news_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_can_review(_uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_can_view(_uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_cancel_promotion(_promotion_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `reels_creator_archive(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_creator_counts()` | True | True | True | ['search_path=public'] |
| `reels_creator_delete_draft(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_creator_engagement(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `reels_creator_list(_status text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `reels_creator_performance(_days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `reels_creator_reel_performance(_reel_id uuid, _days integer, _environment text)` | True | False | True | ['search_path=public'] |
| `reels_expire_promotions()` | True | True | True | ['search_path=public'] |
| `reels_for_entity(_kind text, _entity_id uuid, _limit integer)` | True | True | True | ['search_path=public'] |
| `reels_guard_privileged()` | True | False | False | ['search_path=public'] |
| `reels_interaction_state(_reel_ids uuid[])` | True | False | True | ['search_path=public'] |
| `reels_is_staff(_uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_linkable_entities()` | True | True | True | ['search_path=public'] |
| `reels_market_for(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_market_used(_category text, _city text, _state text)` | True | True | True | ['search_path=public'] |
| `reels_metrics_core(_reel_ids uuid[], _since timestamp with time zone, _env analytics_environment)` | True | False | False | ['search_path=public'] |
| `reels_my_promotions()` | True | True | True | ['search_path=public'] |
| `reels_my_reels()` | True | True | True | ['search_path=public'] |
| `reels_my_saved(_limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `reels_normalize_surface(_surface text)` | False | True | True | ['search_path=public'] |
| `reels_owns_business(_business_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_owns_media(_path text, _uid uuid, _kind text)` | True | True | True | ['search_path=public, storage'] |
| `reels_pilot_readiness()` | True | True | True | ['search_path=public'] |
| `reels_placement_of(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_promotion_effective(_status reel_promotion_status, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _reel_status reel_status)` | False | True | True | ['search_path=public'] |
| `reels_promotion_offers(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_public_detail(_slug text)` | True | True | True | ['search_path=public'] |
| `reels_public_feed(_category text, _city text, _state text, _limit integer, _cursor timestamp with time zone, _cursor_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_public_links(_reel_ids uuid[])` | True | True | True | ['search_path=public'] |
| `reels_public_search(_q text, _limit integer)` | True | True | True | ['search_path=public'] |
| `reels_public_search_discovery_v2(_q text, _limit integer, _city text, _state text, _offset integer)` | True | True | True | ['search_path=public'] |
| `reels_reel_promotions(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_refresh_engagement_counts(_reel_id uuid)` | True | False | False | ['search_path=public'] |
| `reels_report_submit(_reel_id uuid, _reason text, _details text)` | True | False | True | ['search_path=public'] |
| `reels_require_commercial()` | True | True | True | ['search_path=public'] |
| `reels_require_review()` | True | True | True | ['search_path=public'] |
| `reels_require_staff()` | True | False | True | ['search_path=public'] |
| `reels_require_view()` | True | True | True | ['search_path=public'] |
| `reels_reserve_promotion(_reel_id uuid, _product_code text, _source reel_promotion_source, _advertiser text, _label text, _reason text)` | True | True | True | ['search_path=public'] |
| `reels_revise(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_save_draft(_reel_id uuid, _payload jsonb)` | True | True | True | ['search_path=public'] |
| `reels_set_like(_reel_id uuid, _liked boolean)` | True | False | True | ['search_path=public'] |
| `reels_set_media(_reel_id uuid, _video_path text, _thumbnail_path text, _duration_seconds integer, _video_mime text)` | True | True | True | ['search_path=public'] |
| `reels_set_save(_reel_id uuid, _saved boolean)` | True | False | True | ['search_path=public'] |
| `reels_slugify(_t text)` | False | True | True | ['search_path=public'] |
| `reels_submit(_reel_id uuid, _rights_attested boolean)` | True | True | True | ['search_path=public'] |
| `reels_surface_is_preview(_surface text)` | False | True | True | ['search_path=public'] |
| `reels_sync_placement(_reel_id uuid)` | True | True | True | ['search_path=public'] |
| `reels_sync_prospect_publishing()` | True | True | True | ['search_path=public'] |
| `reels_sync_report_count()` | True | True | True | ['search_path=public'] |
| `reels_touch_updated_at()` | False | True | True | ['search_path=public'] |
| `reels_track_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `storage_reels_object_is_public(_name text)` | True | True | True | ['search_path=public'] |
## Videos / TV

**Ownership:** videos.submitter_id; business_id and editor_id have native specific semantics, not new facet authority. Reports reporter/user identity per canonical policy.

**Routes/components:** Videos/WatchVideo/SubmitVideo/DashboardVideos/AdminVideos; /videos/submit, /videos/c/:category, /videos/:id, /dashboard/videos.

**Storage/notifications:** shared poster/cover media and provider metadata; video-provider-sync, native submission/moderation; no central notification inbox demonstrated.

### Canonical columns

- `videos`: `id`, `business_id` (nullable), `title`, `youtube_id` (nullable), `url` (nullable), `thumbnail` (nullable), `description` (nullable), `published_at` (nullable), `status`, `created_at`, `updated_at`, `channel_name` (nullable), `channel_id` (nullable), `duration_seconds` (nullable), `category`, `tags`, `location` (nullable), `is_sponsored`, `is_featured`, `source`, `original_url` (nullable), `embed_url` (nullable), `view_count`, `event_id` (nullable), `deal_id` (nullable), `sort_weight`, `sponsor_label` (nullable), `last_synced_at` (nullable), `slug` (nullable), `submitter_id` (nullable), `source_type`, `provider`, `external_video_id` (nullable), `canonical_url` (nullable), `publisher_name` (nullable), `editor_id` (nullable), `city` (nullable), `state` (nullable), `submitted_at` (nullable), `reviewed_at` (nullable), `reviewed_by` (nullable), `rejection_reason` (nullable), `archived_at` (nullable), `featured_start_at` (nullable), `featured_end_at` (nullable), `submitter_name` (nullable), `submitter_email` (nullable), `submitter_phone` (nullable), `provider_title` (nullable), `provider_description` (nullable), `provider_thumbnail` (nullable), `provider_channel_name` (nullable), `provider_published_at` (nullable), `provider_duration_seconds` (nullable), `provider_synced_at` (nullable), `provider_sync_status`, `provider_sync_error` (nullable), `news_article_id` (nullable)
- `video_reports`: `id`, `video_id`, `user_id`, `reason`, `details` (nullable), `created_at`
- `video_moderation_logs`: `id`, `video_id`, `actor_id`, `action`, `notes` (nullable), `created_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| video_moderation_logs | anon | true | true | true | true | true |
| video_moderation_logs | authenticated | true | true | true | true | true |
| video_reports | anon | true | true | true | true | true |
| video_reports | authenticated | true | true | true | true | true |
| videos | anon | false | false | false | false | true |
| videos | authenticated | false | true | true | true | true |

- `video_moderation_logs` / **admins insert video logs** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(has_role(auth.uid(), 'admin'::app_role) AND (actor_id = auth.uid()))`

- `video_moderation_logs` / **admins manage video logs** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `video_reports` / **admins manage video reports** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `video_reports` / **users report videos** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = user_id)`

- `video_reports` / **users view own video reports** / SELECT / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `not applicable`

- `videos` / **videos owner delete draft** / DELETE / {authenticated}:
  - USING: `(((submitter_id = auth.uid()) OR video_owns_business(business_id, auth.uid())) AND (status = 'draft'::video_status))`
  - CHECK: `not applicable`

- `videos` / **videos owner insert draft** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(submitter_id = auth.uid())`

- `videos` / **videos owner read own** / SELECT / {authenticated}:
  - USING: `((submitter_id = auth.uid()) OR video_owns_business(business_id, auth.uid()))`
  - CHECK: `not applicable`

- `videos` / **videos owner update editable** / UPDATE / {authenticated}:
  - USING: `(((submitter_id = auth.uid()) OR video_owns_business(business_id, auth.uid())) AND (status = ANY (ARRAY['draft'::video_status, 'rejected'::video_status])))`
  - CHECK: `((submitter_id = auth.uid()) OR video_owns_business(business_id, auth.uid()))`

- `videos` / **videos public read published** / SELECT / {anon,authenticated}:
  - USING: `((status = 'published'::video_status) AND (archived_at IS NULL) AND (published_at IS NOT NULL) AND (published_at <= now()))`
  - CHECK: `not applicable`

- `videos` / **videos staff all** / ALL / {authenticated}:
  - USING: `video_is_staff(auth.uid())`
  - CHECK: `video_is_staff(auth.uid())`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_video_apply_provider_metadata(_video_id uuid, _meta jsonb)` | True | False | True | ['search_path=public'] |
| `admin_video_approve(_video_id uuid, _publish_at timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `admin_video_editorial_update(_video_id uuid, _payload jsonb)` | True | False | True | ['search_path=public'] |
| `admin_video_mark_provider_sync_failed(_video_id uuid, _error text, _status text)` | True | False | True | ['search_path=public'] |
| `admin_video_reject(_video_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_video_set_featured(_video_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `admin_video_set_sponsored(_video_id uuid, _sponsored boolean, _label text)` | True | False | True | ['search_path=public'] |
| `video_archive(_video_id uuid)` | True | False | True | ['search_path=public'] |
| `video_audit(_action text, _video_id uuid, _actor uuid, _old text, _new text, _reason text, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `video_is_staff(_user_id uuid)` | True | False | True | ['search_path=public'] |
| `video_owns_business(_business_id uuid, _user_id uuid)` | True | False | True | ['search_path=public'] |
| `video_parse_source(_url text)` | False | True | True | ['search_path=public'] |
| `video_public_detail(_ref text)` | False | True | True | ['search_path=public'] |
| `video_save_draft(_video_id uuid, _payload jsonb)` | True | False | True | ['search_path=public'] |
| `video_slugify(_t text)` | False | True | True | ['search_path=public'] |
| `video_submit(_video_id uuid)` | True | False | True | ['search_path=public'] |
| `video_unique_slug(_title text, _id uuid)` | False | False | True | ['search_path=public'] |
| `videos_guard_privileged()` | True | True | True | ['search_path=public'] |
| `videos_public_discovery_v2(_q text, _limit integer, _offset integer)` | False | True | True | ['search_path=public'] |
| `videos_public_related(_video_id uuid, _limit integer)` | False | True | True | ['search_path=public'] |
| `videos_workspace(_scope text, _status text, _limit integer)` | True | False | True | ['search_path=public'] |
## Events

**Ownership:** event_organizers.user_id + optional business_id; events.organizer_id/business_id/submitter_id. Legacy submitter authority persists; event_venues.owner_id. Orders.buyer_user_id; tickets/order/event links not yet integrity-complete.

**Routes/components:** Events/EventDetail/EventSubmit/EventTickets; DashboardEvents/OrganizerSetup/useOrganizer; OrganizerCheckin/Attendees/Reports; /events/submit/invite/:token, /dashboard/events/organizer, /organizer/events/:id/{checkin,attendees,reports}.

**Storage/notifications:** shared cover/organizer/avatar media, native external registration, notifications/email/invitations. Dormant ticket direct-write gap and broad scanner projection are current findings, not executed exploit evidence.

### Canonical columns

- `event_organizers`: `id`, `user_id` (nullable), `slug`, `name`, `bio` (nullable), `email` (nullable), `phone` (nullable), `website` (nullable), `social_links`, `avatar_url` (nullable), `verified`, `created_at`, `updated_at`, `business_id` (nullable), `is_active`, `verification_state`, `verified_by` (nullable), `verified_at` (nullable), `verification_note` (nullable), `invited_by` (nullable), `activated_at` (nullable)
- `events`: `id`, `business_id` (nullable), `title`, `slug`, `description` (nullable), `cover_image` (nullable), `starts_at`, `ends_at` (nullable), `location` (nullable), `city` (nullable), `status`, `created_at`, `updated_at`, `organizer_id` (nullable), `venue_id` (nullable), `category`, `tags`, `description_long` (nullable), `gallery`, `is_virtual`, `is_hybrid`, `virtual_url` (nullable), `timezone`, `is_featured`, `is_sponsored`, `sponsor_label` (nullable), `is_recurring`, `recurrence_rule` (nullable), `series_id` (nullable), `is_free`, `price_from_cents` (nullable), `price_to_cents` (nullable), `external_url` (nullable), `view_count`, `sort_weight`, `state` (nullable), `latitude` (nullable), `longitude` (nullable), `capacity` (nullable), `registration_required`, `waiver_text` (nullable), `custom_questions`, `no_commission_badge`, `submitter_id` (nullable), `rejection_reason` (nullable), `moderation_status`, `publish_at` (nullable), `is_test`, `address` (nullable), `zip` (nullable), `submitted_at` (nullable), `reviewed_by` (nullable), `reviewed_at` (nullable), `correction_notes` (nullable), `cancelled_at` (nullable), `cancellation_reason` (nullable), `source`, `created_by_staff` (nullable), `organizer_confirmed_at` (nullable), `featured_from` (nullable), `featured_until` (nullable), `featured_by` (nullable), `featured_note` (nullable), `duplicate_of` (nullable), `duplicate_checked_at` (nullable)
- `event_venues`: `id`, `owner_id` (nullable), `slug`, `name`, `description` (nullable), `address` (nullable), `city` (nullable), `state` (nullable), `zip` (nullable), `latitude` (nullable), `longitude` (nullable), `phone` (nullable), `website` (nullable), `email` (nullable), `cover_image` (nullable), `gallery`, `capacity` (nullable), `created_at`, `updated_at`
- `event_orders`: `id`, `event_id`, `buyer_user_id` (nullable), `buyer_name`, `buyer_email`, `buyer_phone` (nullable), `subtotal_cents`, `discount_cents`, `fees_cents`, `total_cents`, `currency`, `promo_code_id` (nullable), `payment_provider`, `payment_status`, `provider_session_id` (nullable), `provider_payment_id` (nullable), `notes` (nullable), `created_at`, `updated_at`
- `event_ticket_tiers`: `id`, `event_id`, `name`, `description` (nullable), `kind`, `price_cents`, `currency`, `quantity_total` (nullable), `quantity_sold`, `per_order_min`, `per_order_max`, `sales_start_at` (nullable), `sales_end_at` (nullable), `sort_order`, `is_active`, `created_at`, `updated_at`
- `event_tickets`: `id`, `order_id`, `event_id`, `tier_id`, `ticket_code`, `attendee_name` (nullable), `attendee_email` (nullable), `check_in_status`, `checked_in_at` (nullable), `checked_in_by` (nullable), `created_at`
- `event_attendee_responses`: `id`, `ticket_id`, `question_key`, `answer` (nullable), `created_at`
- `event_notifications`: `id`, `kind`, `recipient`, `subject`, `payload`, `event_id` (nullable), `organizer_id` (nullable), `invitation_id` (nullable), `status`, `attempts`, `last_error` (nullable), `last_attempt_at` (nullable), `sent_at` (nullable), `created_at`
- `event_organizer_invitations`: `id`, `token`, `email`, `organizer_name`, `city` (nullable), `state` (nullable), `category` (nullable), `note` (nullable), `status`, `invited_by`, `accepted_by` (nullable), `organizer_id` (nullable), `expires_at`, `opened_at` (nullable), `accepted_at` (nullable), `created_at`, `updated_at`
- `event_promotion_interest`: `id`, `event_id` (nullable), `organizer_id` (nullable), `requested_by`, `contact_email` (nullable), `package_interest` (nullable), `notes` (nullable), `status`, `handled_by` (nullable), `handled_at` (nullable), `created_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| event_attendee_responses | anon | true | true | true | true | true |
| event_attendee_responses | authenticated | true | true | true | true | true |
| event_notifications | anon | true | true | true | true | true |
| event_notifications | authenticated | true | true | true | true | true |
| event_orders | anon | true | true | true | true | true |
| event_orders | authenticated | true | true | true | true | true |
| event_organizer_invitations | anon | true | true | true | true | true |
| event_organizer_invitations | authenticated | true | true | true | true | true |
| event_organizers | anon | false | false | false | false | true |
| event_organizers | authenticated | false | true | true | false | true |
| event_promotion_interest | anon | true | true | true | true | true |
| event_promotion_interest | authenticated | true | true | true | true | true |
| event_ticket_tiers | anon | true | true | true | true | true |
| event_ticket_tiers | authenticated | true | true | true | true | true |
| event_tickets | anon | true | true | true | true | true |
| event_tickets | authenticated | true | true | true | true | true |
| event_venues | anon | false | false | false | false | true |
| event_venues | authenticated | false | true | true | false | true |
| events | anon | false | false | false | false | true |
| events | authenticated | true | true | true | true | true |

- `event_attendee_responses` / **responses admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_attendee_responses` / **responses insert authenticated** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(EXISTS ( SELECT 1    FROM (event_tickets t      JOIN event_orders o ON ((o.id = t.order_id)))   WHERE ((t.id = event_attendee_responses.ticket_id) AND (o.buyer_user_id = auth.uid()))))`

- `event_attendee_responses` / **responses insert guest** / INSERT / {anon}:
  - USING: `not applicable`
  - CHECK: `(EXISTS ( SELECT 1    FROM (event_tickets t      JOIN event_orders o ON ((o.id = t.order_id)))   WHERE ((t.id = event_attendee_responses.ticket_id) AND (o.buyer_user_id IS NULL))))`

- `event_attendee_responses` / **responses organizer read** / SELECT / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM event_tickets t   WHERE ((t.id = event_attendee_responses.ticket_id) AND is_event_organizer(t.event_id, auth.uid()))))`
  - CHECK: `not applicable`

- `event_notifications` / **event notifications staff read** / SELECT / {authenticated}:
  - USING: `is_events_staff(auth.uid())`
  - CHECK: `not applicable`

- `event_orders` / **orders admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_orders` / **orders buyer read** / SELECT / {authenticated}:
  - USING: `(buyer_user_id = auth.uid())`
  - CHECK: `not applicable`

- `event_orders` / **orders insert authenticated** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((event_id IS NOT NULL) AND (buyer_user_id = auth.uid()) AND (EXISTS ( SELECT 1    FROM events e   WHERE (e.id = event_orders.event_id))))`

- `event_orders` / **orders insert guest** / INSERT / {anon}:
  - USING: `not applicable`
  - CHECK: `((buyer_user_id IS NULL) AND (event_id IS NOT NULL) AND (EXISTS ( SELECT 1    FROM events e   WHERE (e.id = event_orders.event_id))))`

- `event_orders` / **orders organizer read** / SELECT / {authenticated}:
  - USING: `is_event_organizer(event_id, auth.uid())`
  - CHECK: `not applicable`

- `event_orders` / **orders organizer update** / UPDATE / {authenticated}:
  - USING: `is_event_organizer(event_id, auth.uid())`
  - CHECK: `is_event_organizer(event_id, auth.uid())`

- `event_organizer_invitations` / **invitations invitee read** / SELECT / {authenticated}:
  - USING: `(accepted_by = auth.uid())`
  - CHECK: `not applicable`

- `event_organizer_invitations` / **invitations staff read** / SELECT / {authenticated}:
  - USING: `is_events_staff(auth.uid())`
  - CHECK: `not applicable`

- `event_organizers` / **organizers admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_organizers` / **organizers owner manage** / ALL / {authenticated}:
  - USING: `(auth.uid() = user_id)`
  - CHECK: `(auth.uid() = user_id)`

- `event_organizers` / **organizers public read** / SELECT / {public}:
  - USING: `(is_active = true)`
  - CHECK: `not applicable`

- `event_promotion_interest` / **promo interest own read** / SELECT / {authenticated}:
  - USING: `(requested_by = auth.uid())`
  - CHECK: `not applicable`

- `event_promotion_interest` / **promo interest staff read** / SELECT / {authenticated}:
  - USING: `is_events_staff(auth.uid())`
  - CHECK: `not applicable`

- `event_ticket_tiers` / **tiers admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_ticket_tiers` / **tiers organizer manage** / ALL / {authenticated}:
  - USING: `is_event_organizer(event_id, auth.uid())`
  - CHECK: `is_event_organizer(event_id, auth.uid())`

- `event_ticket_tiers` / **tiers public read** / SELECT / {public}:
  - USING: `((is_active = true) AND (EXISTS ( SELECT 1    FROM events e   WHERE ((e.id = event_ticket_tiers.event_id) AND ((e.status)::text = ANY (ARRAY['published'::text, 'featured'::text, 'sponsored'::text]))))))`
  - CHECK: `not applicable`

- `event_tickets` / **tickets admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_tickets` / **tickets buyer read** / SELECT / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM event_orders o   WHERE ((o.id = event_tickets.order_id) AND (o.buyer_user_id = auth.uid()))))`
  - CHECK: `not applicable`

- `event_tickets` / **tickets insert authenticated** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(EXISTS ( SELECT 1    FROM event_orders o   WHERE ((o.id = event_tickets.order_id) AND (o.event_id = event_tickets.event_id) AND (o.buyer_user_id = auth.uid()))))`

- `event_tickets` / **tickets insert guest** / INSERT / {anon}:
  - USING: `not applicable`
  - CHECK: `(EXISTS ( SELECT 1    FROM event_orders o   WHERE ((o.id = event_tickets.order_id) AND (o.event_id = event_tickets.event_id) AND (o.buyer_user_id IS NULL))))`

- `event_tickets` / **tickets organizer read** / SELECT / {authenticated}:
  - USING: `is_event_organizer(event_id, auth.uid())`
  - CHECK: `not applicable`

- `event_tickets` / **tickets organizer update** / UPDATE / {authenticated}:
  - USING: `is_event_organizer(event_id, auth.uid())`
  - CHECK: `is_event_organizer(event_id, auth.uid())`

- `event_venues` / **venues admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `event_venues` / **venues authenticated create** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(auth.uid() = owner_id)`

- `event_venues` / **venues owner manage** / ALL / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `(auth.uid() = owner_id)`

- `event_venues` / **venues public read** / SELECT / {public}:
  - USING: `true`
  - CHECK: `not applicable`

- `events` / **events admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `events` / **events owner delete drafts** / DELETE / {authenticated}:
  - USING: `(((submitter_id = auth.uid()) OR can_manage_event(id, auth.uid())) AND (status <> 'published'::content_status))`
  - CHECK: `not applicable`

- `events` / **events owner insert** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(submitter_id = auth.uid())`

- `events` / **events owner read** / SELECT / {authenticated}:
  - USING: `((submitter_id = auth.uid()) OR can_manage_event(id, auth.uid()))`
  - CHECK: `not applicable`

- `events` / **events owner update** / UPDATE / {authenticated}:
  - USING: `((submitter_id = auth.uid()) OR can_manage_event(id, auth.uid()))`
  - CHECK: `((submitter_id = auth.uid()) OR can_manage_event(id, auth.uid()))`

- `events` / **events public read published** / SELECT / {anon,authenticated}:
  - USING: `((status = 'published'::content_status) AND (moderation_status = 'approved'::text) AND (COALESCE(is_test, false) = false) AND ((publish_at IS NULL) OR (publish_at <= now())))`
  - CHECK: `not applicable`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_event_clear_featured(_event_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_event_set_featured(_event_id uuid, _from timestamp with time zone, _until timestamp with time zone, _note text)` | True | True | True | ['search_path=public'] |
| `admin_events_activation_overview()` | True | True | True | ['search_path=public'] |
| `admin_events_create_event(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `admin_events_featured_inventory()` | True | True | True | ['search_path=public'] |
| `admin_events_import_stage(_rows jsonb, _source text)` | True | True | True | ['search_path=public'] |
| `admin_events_invitations()` | True | True | True | ['search_path=public'] |
| `admin_events_invite_organizer(_email text, _organizer_name text, _city text, _state text, _category event_category, _note text)` | True | True | True | ['search_path=public'] |
| `admin_events_notifications(_status text)` | True | True | True | ['search_path=public'] |
| `admin_events_organizer_contacts()` | True | False | True | ['search_path=public'] |
| `admin_events_organizer_pipeline()` | True | True | True | ['search_path=public'] |
| `admin_events_performance(_days integer)` | True | True | True | ['search_path=public'] |
| `admin_events_promotion_interest()` | True | True | True | ['search_path=public'] |
| `admin_events_queue(_moderation_status text)` | True | False | True | ['search_path=public'] |
| `admin_events_retry_notification(_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_events_revoke_invitation(_id uuid)` | True | True | True | ['search_path=public'] |
| `admin_events_set_organizer_verification(_organizer_id uuid, _state organizer_verification_state, _note text)` | True | True | True | ['search_path=public'] |
| `admin_events_set_promotion_status(_id uuid, _status text)` | True | True | True | ['search_path=public'] |
| `admin_events_supply_gaps()` | True | True | True | ['search_path=public'] |
| `admin_events_venue_contacts()` | True | False | True | ['search_path=public'] |
| `billing_claim_webhook_event(_provider_event_id text, _event_type text, _environment billing_environment, _object_id text, _event_created_at timestamp with time zone)` | True | False | False | ['search_path=public'] |
| `billing_finish_webhook_event(_provider_event_id text, _status text, _error text)` | True | False | False | ['search_path=public'] |
| `can_manage_event(_event_id uuid, _user_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_log_event(_type deal_event_type, _deal_id uuid, _business_id uuid, _user_id uuid, _surface text, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `discovery_event_valid_v1(e jsonb)` | False | False | False | ['search_path=public, pg_temp'] |
| `discovery_events_retention_v1()` | True | False | False | ['search_path=public, pg_temp'] |
| `event_admin_review(_event_id uuid, _decision text, _notes text)` | True | False | True | ['search_path=public'] |
| `event_cancel(_event_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `event_featured_active(_is_featured boolean, _from timestamp with time zone, _until timestamp with time zone)` | False | True | True | ['search_path=public'] |
| `event_organizer_contact(_organizer_id uuid)` | True | False | True | ['search_path=public'] |
| `event_submit_for_review(_event_id uuid)` | True | False | True | ['search_path=public'] |
| `event_venue_contact(_venue_id uuid)` | True | False | True | ['search_path=public'] |
| `events_accept_invitation(_token text)` | True | True | True | ['search_path=public'] |
| `events_confirm_organizer_event(_event_id uuid)` | True | True | True | ['search_path=public'] |
| `events_duplicate_candidates(_title text, _starts_at timestamp with time zone, _city text, _exclude_id uuid)` | True | True | True | ['search_path=public'] |
| `events_eligible_businesses()` | True | False | True | ['search_path=public'] |
| `events_email_delivery_enabled()` | False | True | True | ['search_path=public'] |
| `events_enqueue_notification(_kind text, _recipient text, _subject text, _payload jsonb, _event_id uuid, _organizer_id uuid, _invitation_id uuid)` | True | False | False | ['search_path=public'] |
| `events_facets(_city text, _state text)` | True | True | True | ['search_path=public'] |
| `events_guard_privileged()` | True | True | True | ['search_path=public'] |
| `events_invitation_lookup(_token text)` | True | True | True | ['search_path=public'] |
| `events_location_suggest(_q text, _limit integer)` | True | True | True | ['search_path=public'] |
| `events_log(_event_id uuid, _action text, _notes text)` | True | False | False | ['search_path=public'] |
| `events_my_events()` | True | False | True | ['search_path=public'] |
| `events_my_organizers()` | True | False | True | ['search_path=public'] |
| `events_notify_workflow()` | True | True | True | ['search_path=public'] |
| `events_organizer_performance(_organizer_id uuid, _days integer)` | True | True | True | ['search_path=public'] |
| `events_public_organizer(_slug text)` | True | True | True | ['search_path=public'] |
| `events_search(_q text, _category text, _city text, _state text, _zip text, _lat double precision, _lng double precision, _radius_km double precision, _when text, _date_from timestamp with time zone, _date_to timestamp with time zone, _free_only boolean, _virtual_only boolean, _include_virtual boolean, _featured_only boolean, _sort text, _page integer, _page_size integer)` | True | True | True | ['search_path=public'] |
| `events_search_discovery_v2(_q text, _category text, _city text, _state text, _zip text, _lat double precision, _lng double precision, _radius_km double precision, _when text, _date_from timestamp with time zone, _date_to timestamp with time zone, _free_only boolean, _virtual_only boolean, _include_virtual boolean, _featured_only boolean, _sort text, _page integer, _page_size integer)` | True | True | True | ['search_path=public'] |
| `events_set_slug()` | False | True | True | ['search_path=public'] |
| `events_slugify(_text text)` | False | True | True | ['search_path=public'] |
| `events_submit_promotion_interest(_event_id uuid, _package text, _notes text, _contact_email text)` | True | True | True | ['search_path=public'] |
| `events_ticketing_dormant_guard()` | True | True | True | ['search_path=public'] |
| `events_upsert_organizer(_organizer_id uuid, _business_id uuid, _name text, _bio text, _email text, _phone text, _website text, _avatar_url text, _social_links jsonb)` | True | False | True | ['search_path=public'] |
| `events_validate_for_review(_event events)` | False | True | True | ['search_path=public'] |
| `increment_event_view(_event_id uuid)` | True | True | True | ['search_path=public'] |
| `is_event_organizer(_event_id uuid, _user_id uuid)` | True | False | True | ['search_path=public'] |
| `is_events_staff(_user_id uuid)` | True | True | True | ['search_path=public'] |
| `log_deal_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `log_directory_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `log_event_discovery_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `log_job_discovery_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `log_marketplace_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `log_news_events(_events jsonb, _session_id text, _environment text, _user_agent text)` | True | True | True | ['search_path=public'] |
| `marketplace_event_is_test_listing(_listing_id uuid)` | True | True | True | ['search_path=public'] |
| `marketplace_events_stamp_launch_state()` | True | True | True | ['search_path=public'] |
| `news_events_purge()` | True | False | False | ['search_path=public'] |
| `reels_can_link_event(_event_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `reels_track_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
## Jobs

**Ownership:** employers.owner_id; jobs.employer_id/business_id/submitter_id; is_job_employer still accepts historical submitter. Applications.candidate_user_id; messages.application_id/sender_id. Own applicants distinct from own applications.

**Routes/components:** Jobs/PostJob/EmployerDashboard/EmployerApplicants/CandidateProfile/Applications/JobAlerts/DashboardJobs; /jobs/post/profile/saved/applications/alerts; /employer/jobs/:id/applicants.

**Storage/notifications:** resumes private with own/recruitment boundaries, shared logos/media; job notifications/invitations/alerts; job_payments.user_id and employer/job scope. Both connected Jobs tests excluded from future isolated runs.

### Canonical columns

- `employers`: `id`, `owner_id` (nullable), `business_id` (nullable), `name`, `slug`, `about` (nullable), `logo` (nullable), `website` (nullable), `email` (nullable), `phone` (nullable), `verified`, `plan`, `active_package` (nullable), `created_at`, `updated_at`, `is_test`, `founding_pilot`, `founding_pilot_at` (nullable)
- `jobs`: `id`, `slug`, `title`, `employer_id` (nullable), `business_id` (nullable), `submitter_id` (nullable), `category_slug`, `type`, `work_mode`, `experience_level`, `schedule` (nullable), `salary_min_cents` (nullable), `salary_max_cents` (nullable), `salary_period` (nullable), `currency`, `description` (nullable), `responsibilities` (nullable), `qualifications` (nullable), `benefits` (nullable), `languages`, `visa_friendly`, `halal_employer`, `urgent`, `is_featured`, `is_sponsored`, `sponsor_label` (nullable), `location` (nullable), `city` (nullable), `state` (nullable), `zip` (nullable), `latitude` (nullable), `longitude` (nullable), `application_method`, `application_target` (nullable), `status`, `moderation_status`, `rejection_reason` (nullable), `tags`, `view_count`, `application_count`, `posted_at` (nullable), `expires_at` (nullable), `created_at`, `updated_at`, `featured_start_at` (nullable), `featured_end_at` (nullable), `renewed_at` (nullable), `renew_count`, `reposted_from` (nullable), `created_by_staff`, `is_test`
- `candidate_profiles`: `id`, `user_id`, `headline` (nullable), `summary` (nullable), `city` (nullable), `state` (nullable), `skills`, `languages`, `experience_years` (nullable), `open_to_work`, `work_authorization` (nullable), `visa_status` (nullable), `links`, `phone` (nullable), `email` (nullable), `created_at`, `updated_at`
- `resumes`: `id`, `user_id`, `file_url`, `file_name`, `is_primary`, `created_at`
- `job_applications`: `id`, `job_id`, `candidate_user_id`, `resume_id` (nullable), `cover_letter` (nullable), `status`, `screener_answers`, `applicant_name` (nullable), `applicant_email` (nullable), `applicant_phone` (nullable), `applied_at`, `updated_at`
- `employer_messages`: `id`, `application_id`, `sender_id`, `body`, `created_at`
- `saved_jobs`: `id`, `user_id`, `job_id`, `created_at`
- `job_alerts`: `id`, `user_id`, `keyword` (nullable), `category_slug` (nullable), `city` (nullable), `frequency`, `is_active`, `created_at`
- `job_notifications`: `id`, `kind`, `recipient` (nullable), `recipient_user_id` (nullable), `subject` (nullable), `payload`, `job_id` (nullable), `employer_id` (nullable), `invitation_id` (nullable), `status`, `delivery_channel`, `delivery_state`, `last_error` (nullable), `read_at` (nullable), `sent_at` (nullable), `created_at`
- `job_payments`: `id`, `user_id`, `job_id` (nullable), `employer_id` (nullable), `package_id`, `amount_cents`, `currency`, `provider` (nullable), `provider_payment_id` (nullable), `status`, `created_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| candidate_profiles | anon | true | true | true | true | true |
| candidate_profiles | authenticated | true | true | true | true | true |
| employer_messages | anon | true | true | true | true | true |
| employer_messages | authenticated | true | true | true | true | true |
| employers | anon | false | true | true | true | true |
| employers | authenticated | true | true | true | true | true |
| job_alerts | anon | true | true | true | true | true |
| job_alerts | authenticated | true | true | true | true | true |
| job_applications | anon | true | true | true | true | true |
| job_applications | authenticated | true | true | true | true | true |
| job_notifications | anon | true | true | true | true | true |
| job_notifications | authenticated | true | true | true | true | true |
| job_payments | anon | true | true | true | true | true |
| job_payments | authenticated | true | true | true | true | true |
| jobs | anon | true | true | true | true | true |
| jobs | authenticated | true | true | true | true | true |
| resumes | anon | true | true | true | true | true |
| resumes | authenticated | true | true | true | true | true |
| saved_jobs | anon | true | true | true | true | true |
| saved_jobs | authenticated | true | true | true | true | true |

- `candidate_profiles` / **candidate admin** / ALL / {authenticated}:
  - USING: `can_view_candidate_pii(auth.uid())`
  - CHECK: `can_view_candidate_pii(auth.uid())`

- `candidate_profiles` / **candidate own** / ALL / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `(user_id = auth.uid())`

- `employer_messages` / **messages admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `employer_messages` / **messages participants insert** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((sender_id = auth.uid()) AND (EXISTS ( SELECT 1    FROM job_applications a   WHERE ((a.id = employer_messages.application_id) AND ((a.candidate_user_id = auth.uid()) OR is_job_employer(a.job_id, auth.uid()))))))`

- `employer_messages` / **messages participants read** / SELECT / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM job_applications a   WHERE ((a.id = employer_messages.application_id) AND ((a.candidate_user_id = auth.uid()) OR is_job_employer(a.job_id, auth.uid())))))`
  - CHECK: `not applicable`

- `employers` / **employers admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `employers` / **employers owner manage** / ALL / {authenticated}:
  - USING: `(auth.uid() = owner_id)`
  - CHECK: `(auth.uid() = owner_id)`

- `employers` / **employers owner read** / SELECT / {authenticated}:
  - USING: `((owner_id = auth.uid()) OR jobs_is_staff(auth.uid()))`
  - CHECK: `not applicable`

- `job_alerts` / **alerts own** / ALL / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `(user_id = auth.uid())`

- `job_applications` / **apps admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `job_applications` / **apps candidate read own** / SELECT / {authenticated}:
  - USING: `(candidate_user_id = auth.uid())`
  - CHECK: `not applicable`

- `job_applications` / **apps candidate update own** / UPDATE / {authenticated}:
  - USING: `(candidate_user_id = auth.uid())`
  - CHECK: `(candidate_user_id = auth.uid())`

- `job_applications` / **apps employer read** / SELECT / {authenticated}:
  - USING: `is_job_employer(job_id, auth.uid())`
  - CHECK: `not applicable`

- `job_applications` / **apps employer update** / UPDATE / {authenticated}:
  - USING: `is_job_employer(job_id, auth.uid())`
  - CHECK: `is_job_employer(job_id, auth.uid())`

- `job_notifications` / **job notifications own or staff** / SELECT / {authenticated}:
  - USING: `((recipient_user_id = auth.uid()) OR jobs_is_staff(auth.uid()))`
  - CHECK: `not applicable`

- `job_payments` / **job_payments admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `job_payments` / **job_payments insert own** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(user_id = auth.uid())`

- `job_payments` / **job_payments own** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `jobs` / **jobs admin manage** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `jobs` / **jobs owner read own** / SELECT / {authenticated}:
  - USING: `((submitter_id = auth.uid()) OR jobs_owns_employer(employer_id, auth.uid()))`
  - CHECK: `not applicable`

- `jobs` / **jobs public read approved** / SELECT / {anon,authenticated}:
  - USING: `((status = 'approved'::job_status) AND ((expires_at IS NULL) OR (expires_at > now())))`
  - CHECK: `not applicable`

- `resumes` / **resumes admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `resumes` / **resumes own** / ALL / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `(user_id = auth.uid())`

- `saved_jobs` / **saved_jobs own** / ALL / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `(user_id = auth.uid())`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_jobs_activation_overview()` | True | True | True | ['search_path=public'] |
| `admin_jobs_engagement()` | True | True | True | ['search_path=public'] |
| `admin_jobs_funnel()` | True | True | True | ['search_path=public'] |
| `admin_jobs_set_targets(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `admin_jobs_supply_gaps()` | True | True | True | ['search_path=public'] |
| `can_view_candidate_pii(_user_id uuid)` | True | True | True | ['search_path=public'] |
| `events_duplicate_candidates(_title text, _starts_at timestamp with time zone, _city text, _exclude_id uuid)` | True | True | True | ['search_path=public'] |
| `increment_job_view(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `is_job_employer(_job_id uuid, _user_id uuid)` | True | False | True | ['search_path=public'] |
| `jobs_accept_invitation(_token text, _payload jsonb)` | True | True | True | ['search_path=public'] |
| `jobs_activation_snapshot()` | True | False | True | ['search_path=public'] |
| `jobs_admin_clear_featured(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_admin_create_draft_for_employer(_employer_id uuid, _payload jsonb)` | True | False | True | ['search_path=public'] |
| `jobs_admin_directory_opportunities(_limit integer)` | True | True | True | ['search_path=public'] |
| `jobs_admin_invitations(_status text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_invite_employer(_payload jsonb)` | True | True | True | ['search_path=public, extensions'] |
| `jobs_admin_prospect_board(_signal text, _city text, _category text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_prospect_duplicates(_payload jsonb)` | True | False | True | ['search_path=public'] |
| `jobs_admin_prospects(_stage text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_queue(_status text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_record_outreach(_id uuid, _stage text, _channel text, _note text, _contacted boolean, _link_shared boolean)` | True | False | True | ['search_path=public'] |
| `jobs_admin_reports(_status text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_resolve_report(_report_id uuid, _resolution text, _action text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_review(_job_id uuid, _action text, _notes text)` | True | True | True | ['search_path=public'] |
| `jobs_admin_revoke_invitation(_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_admin_set_featured(_job_id uuid, _start timestamp with time zone, _end timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `jobs_admin_set_founding_pilot(_employer_id uuid, _on boolean)` | True | False | True | ['search_path=public'] |
| `jobs_admin_set_pilot_state(_state text)` | True | False | True | ['search_path=public'] |
| `jobs_admin_upsert_prospect(_payload jsonb, _id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_apply(_job_id uuid, _payload jsonb)` | True | True | True | ['search_path=public'] |
| `jobs_close(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_delete_alert(_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_duplicate_check(_employer_id uuid, _title text, _city text, _exclude uuid)` | True | True | True | ['search_path=public'] |
| `jobs_employer_applications(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_employer_performance()` | True | True | True | ['search_path=public'] |
| `jobs_expire_due()` | True | True | True | ['search_path=public'] |
| `jobs_featured_active(_is_featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | False | True | True | ['search_path=public'] |
| `jobs_get_draft(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_guard_is_test()` | True | True | True | ['search_path=public'] |
| `jobs_guard_privileged()` | True | True | True | ['search_path=public'] |
| `jobs_invitation_preview(_token text)` | True | True | True | ['search_path=public'] |
| `jobs_is_qualifying_supply(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_is_staff(_uid uuid)` | True | True | True | ['search_path=public'] |
| `jobs_log_activation_action()` | True | True | True | ['search_path=public'] |
| `jobs_moderation_log(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_my_alerts()` | True | True | True | ['search_path=public'] |
| `jobs_my_applications()` | True | True | True | ['search_path=public'] |
| `jobs_my_employer()` | True | True | True | ['search_path=public'] |
| `jobs_my_jobs()` | True | True | True | ['search_path=public'] |
| `jobs_notify(_kind text, _recipient text, _recipient_user uuid, _subject text, _payload jsonb, _job uuid, _employer uuid, _invitation uuid)` | True | True | True | ['search_path=public'] |
| `jobs_notify_expiring(_days integer)` | True | False | False | ['search_path=public'] |
| `jobs_owns_employer(_employer_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |
| `jobs_pilot_readiness()` | True | False | True | ['search_path=public'] |
| `jobs_process_lifecycle()` | True | False | False | ['search_path=public'] |
| `jobs_public_detail(_slug text)` | True | True | True | ['search_path=public'] |
| `jobs_readiness_demand()` | True | False | False | ['search_path=public'] |
| `jobs_register_view(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_renew(_job_id uuid, _days integer)` | True | True | True | ['search_path=public'] |
| `jobs_report(_job_id uuid, _reason text, _details text)` | True | True | True | ['search_path=public'] |
| `jobs_repost(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_save_alert(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `jobs_save_draft(_job_id uuid, _payload jsonb)` | True | True | True | ['search_path=public'] |
| `jobs_saved_ids()` | True | True | True | ['search_path=public'] |
| `jobs_saved_list()` | True | True | True | ['search_path=public'] |
| `jobs_search(_q text, _location text, _category text, _type text, _work_mode text, _experience text, _urgent boolean, _visa boolean, _halal boolean, _min_salary_cents integer, _language text, _limit integer, _offset integer)` | True | True | True | ['search_path=public'] |
| `jobs_search_geo(_q text, _location text, _category text, _type text, _work_mode text, _experience text, _urgent boolean, _visa boolean, _halal boolean, _min_salary_cents integer, _language text, _limit integer, _offset integer, _city text, _state text)` | True | True | True | ['search_path=public'] |
| `jobs_search_geo_discovery_v2(_q text, _location text, _category text, _type text, _work_mode text, _experience text, _urgent boolean, _visa boolean, _halal boolean, _min_salary_cents integer, _language text, _limit integer, _offset integer, _city text, _state text)` | True | True | True | ['search_path=public'] |
| `jobs_slugify(_t text)` | False | True | True | ['search_path=public'] |
| `jobs_submit_for_review(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_toggle_save(_job_id uuid)` | True | True | True | ['search_path=public'] |
| `jobs_update_application_status(_application_id uuid, _status text)` | True | False | True | ['search_path=public'] |
| `jobs_upsert_employer(_payload jsonb)` | True | True | True | ['search_path=public'] |
| `log_job_discovery_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `media_cleanup_candidates_v1()` | True | False | False | ['search_path=public, pg_temp'] |
## Deals

**Ownership:** deals.business_id + submitter_id; editing checks deals_owns_business; claims/vouchers/saves.user_id; redemption business/staff scope. Personal unsupported org operations not invented.

**Routes/components:** Deals/DealDetail/SubmitDeal/DashboardDeals/MerchantDeals/MerchantRedeem; /deals/submit, /account/vouchers/deal-alerts/rewards, /merchant/deals/redeem/analytics/calendar.

**Storage/notifications:** deal-media/shared media; business/lifecycle/time eligibility; owner submission/review, claims/voucher redemption; invitation/outreach and native launch gates retained.

### Canonical columns

- `deals`: `id`, `business_id`, `title`, `slug`, `description` (nullable), `image` (nullable), `discount_label` (nullable), `starts_at` (nullable), `ends_at` (nullable), `status`, `created_at`, `updated_at`, `submitter_id` (nullable), `short_description` (nullable), `category_slug` (nullable), `subcategory` (nullable), `city` (nullable), `neighborhood` (nullable), `state` (nullable), `address` (nullable), `latitude` (nullable), `longitude` (nullable), `deal_type`, `price_cents` (nullable), `original_price_cents` (nullable), `discount_pct` (nullable), `coupon_code` (nullable), `terms` (nullable), `fine_print` (nullable), `images`, `video_url` (nullable), `reel_id` (nullable), `event_id` (nullable), `quantity_total` (nullable), `quantity_claimed`, `is_sponsored`, `is_featured`, `view_count`, `click_count`, `claim_count`, `save_count`, `tags`, `rejection_reason` (nullable), `revenue_share_pct` (nullable), `submitted_at` (nullable), `reviewed_at` (nullable), `reviewed_by` (nullable), `published_at` (nullable), `expired_at` (nullable), `archived_at` (nullable), `featured_start_at` (nullable), `featured_end_at` (nullable), `featured_source` (nullable), `search_vector` (nullable), `image_path` (nullable)
- `deal_claims`: `id`, `deal_id`, `user_id`, `claim_code`, `status`, `redeemed_at` (nullable), `created_at`, `business_id` (nullable), `expires_at` (nullable), `voucher_id` (nullable)
- `deal_vouchers`: `id`, `deal_id`, `user_id`, `code`, `status`, `issued_at`, `expires_at` (nullable), `redeemed_at` (nullable), `redeemed_by` (nullable), `redemption_location` (nullable), `notes` (nullable), `created_at`, `updated_at`
- `deal_saves`: `id`, `deal_id`, `user_id`, `created_at`
- `deal_redemption_logs`: `id`, `voucher_id`, `actor_id`, `action`, `location` (nullable), `notes` (nullable), `created_at`
- `deal_reports`: `id`, `deal_id`, `user_id`, `reason`, `details` (nullable), `created_at`
- `deals_business_invitations`: `id`, `business_id`, `activation_id` (nullable), `token`, `recipient_email` (nullable), `recipient_name` (nullable), `note` (nullable), `status`, `invited_by`, `accepted_by` (nullable), `accepted_at` (nullable), `revoked_at` (nullable), `revoked_by` (nullable), `expires_at`, `delivery_state`, `created_at`, `updated_at`
- `deals_launch_settings`: `id`, `launch_stage`, `target_active_deals`, `target_active_businesses`, `target_categories`, `target_cities`, `max_single_business_share`, `target_image_coverage`, `pilot_cities`, `pilot_categories`, `invitation_ttl_days`, `email_delivery_enabled`, `follow_up_stale_days`, `updated_by` (nullable), `created_at`, `updated_at`

### Grants and policies

| Table | Role | SELECT | INSERT | UPDATE | DELETE | RLS |
| --- | --- | --- | --- | --- | --- | --- |
| deal_claims | anon | false | false | false | false | true |
| deal_claims | authenticated | true | true | true | true | true |
| deal_redemption_logs | anon | false | false | false | false | true |
| deal_redemption_logs | authenticated | true | true | true | true | true |
| deal_reports | anon | true | true | true | true | true |
| deal_reports | authenticated | true | true | true | true | true |
| deal_saves | anon | false | false | false | false | true |
| deal_saves | authenticated | true | true | true | true | true |
| deal_vouchers | anon | false | false | false | false | true |
| deal_vouchers | authenticated | true | true | true | true | true |
| deals | anon | true | true | true | true | true |
| deals | authenticated | true | true | true | true | true |
| deals_business_invitations | anon | true | true | true | true | true |
| deals_business_invitations | authenticated | true | true | true | true | true |
| deals_launch_settings | anon | true | true | true | true | true |
| deals_launch_settings | authenticated | true | true | true | true | true |

- `deal_claims` / **deal_claims admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `deal_claims` / **deal_claims merchant read** / SELECT / {authenticated}:
  - USING: `is_deal_owner(deal_id, auth.uid())`
  - CHECK: `not applicable`

- `deal_claims` / **deal_claims select own** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `deal_redemption_logs` / **redemption_logs admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `deal_redemption_logs` / **redemption_logs merchant read** / SELECT / {authenticated}:
  - USING: `(EXISTS ( SELECT 1    FROM deal_vouchers v   WHERE ((v.id = deal_redemption_logs.voucher_id) AND is_deal_owner(v.deal_id, auth.uid()))))`
  - CHECK: `not applicable`

- `deal_reports` / **deal_reports admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `deal_reports` / **deal_reports user insert** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `(user_id = auth.uid())`

- `deal_reports` / **deal_reports user read own** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `deal_saves` / **deal_saves delete own** / DELETE / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `deal_saves` / **deal_saves select own** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `deal_vouchers` / **vouchers admin** / ALL / {authenticated}:
  - USING: `has_role(auth.uid(), 'admin'::app_role)`
  - CHECK: `has_role(auth.uid(), 'admin'::app_role)`

- `deal_vouchers` / **vouchers merchant read** / SELECT / {authenticated}:
  - USING: `is_deal_owner(deal_id, auth.uid())`
  - CHECK: `not applicable`

- `deal_vouchers` / **vouchers owner read** / SELECT / {authenticated}:
  - USING: `(user_id = auth.uid())`
  - CHECK: `not applicable`

- `deals` / **deals owner delete draft** / DELETE / {authenticated}:
  - USING: `(deals_owns_business(business_id, auth.uid()) AND (status = 'draft'::deal_status))`
  - CHECK: `not applicable`

- `deals` / **deals owner insert draft** / INSERT / {authenticated}:
  - USING: `not applicable`
  - CHECK: `((submitter_id = auth.uid()) AND deals_owns_business(business_id, auth.uid()))`

- `deals` / **deals owner read own** / SELECT / {authenticated}:
  - USING: `((submitter_id = auth.uid()) OR deals_owns_business(business_id, auth.uid()))`
  - CHECK: `not applicable`

- `deals` / **deals owner update editable** / UPDATE / {authenticated}:
  - USING: `(deals_owns_business(business_id, auth.uid()) AND (status = ANY (ARRAY['draft'::deal_status, 'rejected'::deal_status])))`
  - CHECK: `deals_owns_business(business_id, auth.uid())`

- `deals` / **deals public read live** / SELECT / {anon,authenticated}:
  - USING: `((status = 'active'::deal_status) AND ((starts_at IS NULL) OR (starts_at <= now())) AND ((ends_at IS NULL) OR (ends_at > now())) AND (EXISTS ( SELECT 1    FROM businesses b   WHERE ((b.id = deals.business_id) AND (b.status = ANY (ARRAY['approved'::listing_status, 'published'::listing_status]))))))`
  - CHECK: `not applicable`

- `deals` / **deals staff all** / ALL / {authenticated}:
  - USING: `deals_is_staff(auth.uid())`
  - CHECK: `deals_is_staff(auth.uid())`

- `deals_business_invitations` / **deals_invitations_staff_all** / ALL / {authenticated}:
  - USING: `deals_is_staff(auth.uid())`
  - CHECK: `deals_is_staff(auth.uid())`

- `deals_launch_settings` / **deals_launch_staff_all** / ALL / {authenticated}:
  - USING: `deals_is_staff(auth.uid())`
  - CHECK: `deals_is_staff(auth.uid())`

### Existing RPC/function family

| Function (arguments) | Definer | anon EXECUTE | authenticated EXECUTE | Search path/config |
| --- | --- | --- | --- | --- |
| `admin_deals_activation_overview(_days integer)` | True | False | True | ['search_path=public'] |
| `admin_deals_approve(_deal_id uuid, _note text)` | True | False | True | ['search_path=public, pg_temp'] |
| `admin_deals_archive(_deal_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_deals_assign_prospect(_business_id uuid, _assignee uuid)` | True | False | True | ['search_path=public'] |
| `admin_deals_business_detail(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `admin_deals_expire(_deal_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_deals_followups()` | True | False | True | ['search_path=public'] |
| `admin_deals_invite_business(_business_id uuid, _email text, _name text, _note text, _ttl_days integer)` | True | False | True | ['search_path=public'] |
| `admin_deals_log_outreach(_business_id uuid, _channel text, _outcome text, _note text, _next_follow_up timestamp with time zone)` | True | False | True | ['search_path=public'] |
| `admin_deals_performance(_days integer)` | True | False | True | ['search_path=public'] |
| `admin_deals_pilot_readiness()` | True | False | True | ['search_path=public'] |
| `admin_deals_prospects(_q text, _city text, _state text, _category text, _stage text, _assigned uuid, _only_qualified boolean, _exclude_active boolean, _limit integer, _offset integer)` | True | False | True | ['search_path=public'] |
| `admin_deals_reject(_deal_id uuid, _reason text)` | True | True | True | ['search_path=public'] |
| `admin_deals_revoke_invitation(_invitation_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `admin_deals_set_featured(_deal_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | True | True | True | ['search_path=public'] |
| `admin_deals_set_launch_settings(_payload jsonb)` | True | False | True | ['search_path=public'] |
| `admin_deals_supply_gaps()` | True | False | True | ['search_path=public'] |
| `admin_deals_upsert_prospect(_business_id uuid, _stage text, _priority integer, _note text, _source text)` | True | False | True | ['search_path=public'] |
| `deals_accept_invitation(_token text)` | True | False | True | ['search_path=public'] |
| `deals_activation_audit(_action text, _business_id uuid, _actor uuid, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `deals_activation_sync_trg()` | True | True | True | ['search_path=public'] |
| `deals_archive_own(_deal_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_audit(_action text, _deal_id uuid, _business_id uuid, _actor uuid, _old text, _new text, _reason text, _meta jsonb)` | True | True | True | ['search_path=public'] |
| `deals_business_phone(_business_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_can_manage_media(_business_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_claim(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_clear_image(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_expire_due()` | True | True | True | ['search_path=public'] |
| `deals_guard_privileged()` | True | True | True | ['search_path=public'] |
| `deals_has_review_photo_v1(_deal uuid, _owner uuid, _approved boolean)` | True | False | False | ['search_path=public, pg_temp'] |
| `deals_invitation_preview(_token text)` | True | True | True | ['search_path=public'] |
| `deals_is_publicly_live(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_is_staff(_user_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_is_test_record(_title text, _business_name text)` | False | False | True | ['search_path=public'] |
| `deals_log_event(_type deal_event_type, _deal_id uuid, _business_id uuid, _user_id uuid, _surface text, _meta jsonb)` | True | False | False | ['search_path=public'] |
| `deals_lookup_voucher(_code text)` | True | False | True | ['search_path=public'] |
| `deals_my_saves()` | True | False | True | ['search_path=public'] |
| `deals_owner_performance(_business_id uuid, _days integer)` | True | False | True | ['search_path=public'] |
| `deals_owns_business(_business_id uuid, _user_id uuid)` | True | True | True | ['search_path=public'] |
| `deals_public_detail(_slug text)` | False | True | True | ['search_path=public'] |
| `deals_require_staff()` | True | False | True | ['search_path=public'] |
| `deals_save_draft(_deal_id uuid, _payload jsonb)` | True | True | True | ['search_path=public'] |
| `deals_search(_q text, _category text, _city text, _state text, _zip text, _neighborhood text, _deal_type text, _ending_soon boolean, _lat double precision, _lng double precision, _radius_mi double precision, _sort text, _page integer, _page_size integer)` | False | True | True | ['search_path=public'] |
| `deals_search_discovery_v2(_q text, _category text, _city text, _state text, _zip text, _neighborhood text, _deal_type text, _ending_soon boolean, _lat double precision, _lng double precision, _radius_mi double precision, _sort text, _page integer, _page_size integer)` | False | True | True | ['search_path=public'] |
| `deals_set_image(_deal_id uuid, _path text, _url text)` | True | True | True | ['search_path=public'] |
| `deals_slugify(_t text)` | False | True | True | ['search_path=public'] |
| `deals_stage_rank(_s deals_activation_stage)` | False | False | True | ['search_path=public'] |
| `deals_submit(_deal_id uuid)` | True | False | True | ['search_path=public, pg_temp'] |
| `deals_sync_activation(_business_id uuid)` | True | False | False | ['search_path=public'] |
| `deals_toggle_save(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `deals_void_voucher(_voucher_id uuid, _reason text)` | True | False | True | ['search_path=public'] |
| `deals_withdraw(_deal_id uuid)` | True | True | True | ['search_path=public'] |
| `increment_deal_click(_deal_id uuid)` | True | True | True | ['search_path=public'] |
| `increment_deal_view(_deal_id uuid)` | True | True | True | ['search_path=public'] |
| `is_deal_owner(_deal_id uuid, _user_id uuid)` | True | False | True | ['search_path=public'] |
| `issue_deal_voucher(_deal_id uuid)` | True | False | True | ['search_path=public'] |
| `log_deal_events(_events jsonb, _session_id text, _environment text)` | True | True | True | ['search_path=public'] |
| `reels_can_link_deal(_deal_id uuid, _uid uuid)` | True | True | True | ['search_path=public'] |

## Personal cross-module/account surfaces

- `/dashboard/profile` MyProfile reads/upserts profiles by user_id; actual schema only display_name/avatar/timestamps, no handle/city/onboarding access hint yet. Keep independent profile PK.
- `/dashboard/post`, `/post-your-need`: PostYourNeed uses native classified need submission; not a new generic posts table. `/dashboard/my-posts` MyPosts retains native owned-record adapters/status. No V3 posts/actors installed.
- `/dashboard/saved`: SavedItems uses native saved_jobs/saved_listings/reel_saves/deal_saves; only Directory/News/TV/Events use content_saves_v1. Saves remain private, no duplicate social counts.
- `/dashboard/messages`: existing hub hands off to marketplace inquiries; employer_messages remains application-participant scoped. No shared organization inbox or central notification system. `/dashboard/notifications` explicitly unavailable with native links.
- `/jobs/applications`: candidate_user_id only; `/employer/jobs/:id/applicants` uses job employer authority, separate sensitive recruitment scope to build later.
- `/dashboard/billing`: inspect existing native promotion/subscription/payment handoffs rather than treating labels as unified receipt support. payments.user_id, job_payments.user_id, billing_customers.user_id; directory_subscriptions.business_id; marketplace/reel promotion checkouts have native user/record relationships. Event_orders.buyer_user_id exists but native checkout is dormant. No invented personal/organization invoices.
- `/dashboard/settings` DashboardSettings currently sample account fields/sessions, local toggle “MFA”, no real save/security/closure/provider calls. `/dashboard/support` native support surface, not evidence of account export/deletion. V3 must replace unsupported placeholders in a later authorized stage.
- `/dashboard` uses account_hub_module_summary_v1 auth.uid-scoped independent module envelopes; do not resurrect older account_hub_summary_v1 (browser EXECUTE revoked). Workspace and actor switchers absent. All eight module/sidebar account links currently unconditional.

## Complete source route declarations (nested paths are relative to parent)

```text
/
/search
/locations
/locations/state/:slug
/locations/:slug
/directory
/directory/category/:categorySlug
/directory/city/:citySlug
/directory/near-me
/directory/new
/directory/:slug
/marketplace
/marketplace/new
/marketplace/dashboard
/marketplace/saved
/marketplace/guidelines
/marketplace/seller/:userId
/marketplace/listing/:id
/marketplace/listing/:id/:slug
/marketplace/c/:category
/marketplace/c/:category/in/:city
/marketplace/c/:category/:subcategory
/news
/news/submit
/news/confirm
/news/preferences
/news/unsubscribe
/news/invite/:token
/news/search
/news/topic/:slug
/news/place/:slug
/news/:category
/news/:category/:slug
/videos
/videos/submit
/videos/c/:category
/videos/:id
/events
/events/promote
/events/submit
/events/invite/:token
/events/category/:category
/events/in/:citySlug
/events/:slug
/events/:slug/tickets
/events/:slug/confirmation/:orderId
/organizer/events/:id/checkin
/organizer/events/:id/attendees
/organizer/events/:id/reports
/admin/events/imports
/venues/:slug
/jobs
/jobs/search
/jobs/post
/jobs/packages
/jobs/profile
/jobs/saved
/jobs/applications
/jobs/alerts
/jobs/invite/:token
/jobs/:slug
/employer
/employer/company
/employer/jobs/:id/applicants
/deals
/deals/search
/deals/submit
/deals/category/:slug
/deals/location/:city
/deals/invite/:token
/deals/:slug
/account/vouchers
/account/deal-alerts
/account/rewards
/deals/promote
/merchant/deals
/merchant/redeem
/merchant/analytics
/merchant/calendar
/reels
/reels/guidelines
/reels/invite/:token
/reels/:slug
/auth
/post-your-need
/dashboard
profile
post
my-posts
saved
notifications
businesses
marketplace
marketplace/inquiries
marketplace/performance
marketplace/:id
events
events/organizer
jobs
deals
news
news/new
news/:id
news/:id/preview
reels
reels/new
reels/:id
videos
messages
billing
settings
support
/admin
moderation
my-work
news
news-analytics
news-operations
news-submissions
news-audience
events
events/moderation
events/activation
directory
directory-analytics
directory-billing
commercial
launch
claims
deals
deals/activation
jobs
jobs/activation
marketplace
classifieds
reels
reels/:id
videos
uploads
revenue
crm
taxonomy
users
audit
content
activity
notifications
authors
media
sponsors
packages
reports
locations
settings
quality
discovery-measurement
/classifieds/*
/classifieds
/directory/location/:state
/marketplace/location/:state
/news/location/:state
/events/location/:state
/jobs/location/:state
/deals/state/:state
/videos/location/:state
/reels/location/:state
*
```

Source has 169 Route declarations including index routes; listing above preserves source path values, not claims about authorization of every path. Proposed V3 workspaces/Studio/security/RSVP routes are not presumed installed.

## Shared storage and Edge source entry inventory

Storage buckets are all private; object policies retain distinct ownership/canonical eligibility. Shared media RPC family:
- `media_asset_guard_v1()`; anon=True, authenticated=True
- `media_attach_v1(_asset uuid, _record uuid)`; anon=False, authenticated=True
- `media_can_manage_record_v1(_module text, _id uuid)`; anon=False, authenticated=True
- `media_cleanup_candidates_v1()`; anon=False, authenticated=False
- `media_cleanup_orphans_v1(_dry_run boolean)`; anon=False, authenticated=False
- `media_contract_direct_read_v1(_asset uuid)`; anon=True, authenticated=True
- `media_manual_v1(_asset uuid, _version integer, _choice jsonb)`; anon=False, authenticated=True
- `media_png_jpeg_guard_v1()`; anon=True, authenticated=True
- `media_public_asset_v1(_module text, _record uuid, _role text)`; anon=True, authenticated=True
- `media_public_eligible_v1(_module text, _record uuid, _role text)`; anon=True, authenticated=True
- `media_public_variant_v1(_module text, _record uuid, _role text, _variant text)`; anon=True, authenticated=True
- `media_recommendation_decide_v1(_asset uuid, _version integer, _decision text, _choice jsonb)`; anon=False, authenticated=True
- `media_reference_guard_v1()`; anon=True, authenticated=True
- `media_remove_v1(_asset uuid, _version integer)`; anon=False, authenticated=True

Repository Edge folders (not certified deployed inventory):
- `auth-email-hook`
- `billing-reconcile-provider`
- `create-checkout`
- `create-portal-session`
- `create-promotion-checkout`
- `create-reel-promotion-checkout`
- `deal-image-urls`
- `geocode-businesses`
- `handle-email-suppression`
- `handle-email-unsubscribe`
- `ingest-discovery-events`
- `ingest-search-events`
- `media-delivery`
- `media-director`
- `news-campaign-worker`
- `news-subscribe`
- `payments-webhook`
- `preview-transactional-email`
- `process-email-queue`
- `qa-admin-reset`
- `qa-deal-media-cleanup`
- `qa-featured-concurrency`
- `qa-stripe-cleanup`
- `send-transactional-email`
- `video-provider-sync`

No function calls or QA endpoints executed. Email hook/queue/transactional templates and suppression/unsubscribe exist; provider sending configuration/delivery remains unverified. Inspect recipient derivation and scope before adding organization notifications; never send real invitations as tests.

## Supplied sequence and missing historical references

- `LOVABLE_IMPLEMENTATION_PROMPTS.md`: supplied intact during Prompt 1 documentation closeout and tracked at the referenced relative path; planning only, with no authorization to execute later prompts.
- `MASTER_PLAN_V2.md`: missing at referenced relative path
- `README.md`: missing at referenced relative path
- `evidence/proposal-v2-review.json`: missing at referenced relative path
- `evidence/v2-preflight-counts.json`: missing at referenced relative path
- `sql/000_v2_preflight_readonly.sql`: missing at referenced relative path
- `desiherald-access-dashboards.html` and screenshot: unavailable in supplied repository; names/activity in plan are illustrative, not seeds. Root README exists but is not the referenced docs/identity/README prototype.
- Historical source/catalog JSON and SQL links are not evidence of current installed state. No missing prototype is recreated.
