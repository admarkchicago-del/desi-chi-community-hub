# Prompt 3 applied coverage and unsupported adapters

Historical review inventory, superseded for current implementation by `m3-integration-coverage-2026-11-15.md`; preserve these prior hashes/statuses as audit evidence.

**NOT operationally complete.** 79 wrappers / 171 guarded tables. Only 1/79 has an explicit approval adapter; 78/79 lack reviewed adapters. Literal-reference inventory is not runtime/external caller certification. No supported higher-assurance success is certified.

## Implementation gaps (not provider blockers)
- Replace global staff-membership inference with reviewed exact-action/resource classifications. Staff personal writes outside the three account exemptions are blocked; do not remove guards to make screens work.
- Implement/review each sensitive caller approval object, canonical permission/resource recheck, failure/retry and no-effect handling. Dynamic RPC helpers and service entry points require manual review; no absent reference proves a function unused.
- Same-transaction guard proves a consumed approval exists, not that each row change maps to its exact action. Retain fail-closed gates; map action/table/resource effects before readiness.
- Provider credential/factor endpoints need independently enforced policy, and privacy requests still need a governed fulfillment/retention workflow.

## Exact wrapped signatures / current applied definition MD5 / references
| RPC signature | Applied MD5 | Literal code references | Adapter status |
| --- | --- | --- | --- |
| `admin_billing_simulate_payment_failure(_business_id uuid, _mode text, _grace_days integer)` | `84ab9b80892806f8109e364b5b2e44fa` | src/components/admin/BillingFailureSimulator.tsx:67 | UNSUPPORTED: no reviewed approval adapter |
| `admin_claim_approve(_claim_id uuid, _notes text, _allow_transfer boolean)` | `5f2c93be74fd52c47c4bf105664c381b` | src/pages/AdminModeration.tsx:62; src/pages/admin/AdminClaims.tsx:267 | UNSUPPORTED: no reviewed approval adapter |
| `admin_claim_begin_review(_claim_id uuid)` | `6aec851a6ad1a735aa889339daddbf8e` | src/pages/admin/AdminClaims.tsx:257 | UNSUPPORTED: no reviewed approval adapter |
| `admin_claim_cancel(_claim_id uuid, _reason text)` | `aab636c105d105c0d45c707ad2c30f43` | No literal reference found; dynamic/external callers unverified | UNSUPPORTED: no reviewed approval adapter |
| `admin_claim_reject(_claim_id uuid, _reason text, _findings text)` | `01cac194508d6a2e53834530aeb9c1dd` | src/pages/AdminModeration.tsx:63; src/pages/admin/AdminClaims.tsx:277 | UNSUPPORTED: no reviewed approval adapter |
| `admin_claim_request_verification(_claim_id uuid, _reason text, _method claim_verification_method)` | `e0a43aee1ac6d7b000350418357f3048` | src/pages/admin/AdminClaims.tsx:287 | UNSUPPORTED: no reviewed approval adapter |
| `admin_create_support_ticket(_business_id uuid, _kind text, _subject text, _detail text, _priority text, _requester uuid)` | `c4a2bf16e1260a8f4adc53182c6c0ea5` | src/components/admin/launch/SupportQueuePanel.tsx:42 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_approve(_deal_id uuid, _note text)` | `2cfa7391fbbc61de7a15a737453ce248` | src/test/mediaCompletionSql.test.ts:22; src/test/mediaCompletionSql.test.ts:39; src/lib/deals/api.ts:89 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_archive(_deal_id uuid, _reason text)` | `015f8525910d52e668ddb6abe03df631` | src/lib/deals/api.ts:95 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_assign_prospect(_business_id uuid, _assignee uuid)` | `91fec538f183ad9ee8cc3d8287d3fb17` | src/lib/deals/activation.ts:121 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_expire(_deal_id uuid, _reason text)` | `a84e37923b6645537b9d513893b7f029` | src/lib/deals/api.ts:93 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_invite_business(_business_id uuid, _email text, _name text, _note text, _ttl_days integer)` | `987da1a6adf406bbd6690d3ee78a4868` | src/lib/deals/activation.ts:157 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_log_outreach(_business_id uuid, _channel text, _outcome text, _note text, _next_follow_up timestamp with time zone)` | `457b9f3fb510293ba9c1a9e1384d0460` | src/lib/deals/activation.ts:130 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_reject(_deal_id uuid, _reason text)` | `3339630d4c30ab844bcabffb6ad4b806` | src/lib/deals/api.ts:91 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_revoke_invitation(_invitation_id uuid, _reason text)` | `aa12b57630be7d02dbd3f4f92968e792` | src/lib/deals/activation.ts:166 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_set_featured(_deal_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | `4ef645237456fa3a87dcf03c23f5c9eb` | src/lib/deals/api.ts:102 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_set_launch_settings(_payload jsonb)` | `7e45e717bd8fd68fe39048c42d5da710` | src/lib/deals/activation.ts:242 | UNSUPPORTED: no reviewed approval adapter |
| `admin_deals_upsert_prospect(_business_id uuid, _stage text, _priority integer, _note text, _source text)` | `d1dbc102d28a9a7288b8445de4193318` | src/lib/deals/activation.ts:112 | UNSUPPORTED: no reviewed approval adapter |
| `admin_directory_assign_replacement_v1(_listing uuid, _role text, _candidate uuid, _asset_version integer, _expected_revision timestamp with time zone, _expected_status text, _expected_reference text)` | `04661bc62299087c4a37aaa3ccb8be4b` | src/test/directoryReplacementSql.test.ts:27; src/test/directoryReplacementSql.test.ts:51; src/lib/media/directoryImages.ts:26 | UNSUPPORTED: no reviewed approval adapter |
| `admin_enroll_founding_business(_business_id uuid, _offer_code text, _reason text, _note text)` | `62eb7ae0e57b3922af62d6fd86ecb497` | src/components/admin/commercial/OpportunityQueue.tsx:291 | UNSUPPORTED: no reviewed approval adapter |
| `admin_event_clear_featured(_event_id uuid)` | `ae0093e8fb3a93b53e933e3394a42c67` | src/lib/events/activation.ts:235 | UNSUPPORTED: no reviewed approval adapter |
| `admin_event_set_featured(_event_id uuid, _from timestamp with time zone, _until timestamp with time zone, _note text)` | `f2c303eeebad29c7b5cf15c486352682` | src/lib/events/activation.ts:231 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_create_event(_payload jsonb)` | `dd867192fcbb6889464f6ca52a3c4ea6` | src/lib/events/activation.ts:217 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_import_stage(_rows jsonb, _source text)` | `3d7b69682d582b9ab5ece2b3e6259b0c` | src/lib/events/activation.ts:221 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_invite_organizer(_email text, _organizer_name text, _city text, _state text, _category event_category, _note text)` | `ded72d4456fd299f674badf93e1861aa` | src/lib/events/activation.ts:182 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_retry_notification(_id uuid)` | `fff82c04239af13b2826fb0cfc24e583` | src/lib/events/activation.ts:241 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_revoke_invitation(_id uuid)` | `9be1bde1975bf98b7fb5bd1daa0e141c` | src/lib/events/activation.ts:192 | UNSUPPORTED: no reviewed approval adapter |
| `admin_events_set_organizer_verification(_organizer_id uuid, _state organizer_verification_state, _note text)` | `8432efa841c3aa521aa57a35e5b2492a` | src/lib/events/activation.ts:212; src/lib/events/activation.ts:213 | Implemented exact-argument adapter; genuine success unverified |
| `admin_events_set_promotion_status(_id uuid, _status text)` | `f044a15cbde0a5f0705659df773e197e` | src/lib/events/activation.ts:257 | UNSUPPORTED: no reviewed approval adapter |
| `admin_grant_business_entitlement(_business_id uuid, _feature_key text, _value jsonb, _expires_at timestamp with time zone, _reason text, _starts_at timestamp with time zone)` | `cf9e246d77eb8caa046100e13473d32f` | src/components/admin/directory/BusinessCommercialPanel.tsx:266 | UNSUPPORTED: no reviewed approval adapter |
| `admin_grant_complimentary_access(_business_id uuid, _kind text, _days integer, _reason text, _note text)` | `bb07305e62320aff7edc0c800d9b4613` | src/components/admin/commercial/OpportunityQueue.tsx:324 | UNSUPPORTED: no reviewed approval adapter |
| `admin_grant_service_recovery(_business_id uuid, _days integer, _reason text)` | `e082a24d4ccec3aa1f3b01e942d8879a` | src/components/admin/commercial/RetentionQueue.tsx:40 | UNSUPPORTED: no reviewed approval adapter |
| `admin_jobs_set_targets(_payload jsonb)` | `91324f57bac3c12243c5b296ad827a5b` | src/lib/jobs/api.ts:663 | UNSUPPORTED: no reviewed approval adapter |
| `admin_log_opportunity_activity(_business_id uuid, _kind text, _note text, _outcome text, _contacted_at timestamp with time zone, _follow_up_at timestamp with time zone)` | `f0ed709abfbb96a490ddb503fffb6a4d` | src/components/admin/commercial/OpportunityQueue.tsx:259 | UNSUPPORTED: no reviewed approval adapter |
| `admin_marketplace_grant_promotion(_listing_id uuid, _product_code text, _source text, _reason text)` | `1c78652697c2d048dcdc24f494305a5b` | src/lib/marketplace/commercial.ts:215 | UNSUPPORTED: no reviewed approval adapter |
| `admin_marketplace_set_launch_state(_state text, _reason text)` | `21d2bb57ab8b5a27b8c1d0de09e3d8a8` | src/lib/marketplace/launch.ts:132 | UNSUPPORTED: no reviewed approval adapter |
| `admin_marketplace_set_launch_switch(_key text, _value boolean, _reason text)` | `862e6efc10e4f5050eb470314a27a634` | src/lib/marketplace/launch.ts:145 | UNSUPPORTED: no reviewed approval adapter |
| `admin_marketplace_set_placement_inventory(_category_id uuid, _city text, _state text, _capacity integer, _sellable boolean, _notes text)` | `3e8a57afabcb97633e1660c78f4b3094` | src/lib/marketplace/commercial.ts:198 | UNSUPPORTED: no reviewed approval adapter |
| `admin_marketplace_set_seller_cohort(_seller_user_id uuid, _cohort text, _reason text)` | `40680a71ae356e1f620c276aea04a4fb` | No literal reference found; dynamic/external callers unverified | UNSUPPORTED: no reviewed approval adapter |
| `admin_news_submission_convert(_id uuid)` | `9acfba402989e48bfb3fa92aae6b6cfb` | src/lib/news/submissions.ts:10; src/lib/news/submissions.ts:125 | UNSUPPORTED: no reviewed approval adapter |
| `admin_news_submission_review(_id uuid, _action text, _note text)` | `7221af610d8df0d00c3e18b31e11f971` | src/lib/news/submissions.ts:122 | UNSUPPORTED: no reviewed approval adapter |
| `admin_record_launch_baseline(_label text, _days integer)` | `83ab27d64fcdf46c5fa19ee25c2cc9c9` | src/components/admin/launch/LaunchTargetsPanel.tsx:53 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_add_note(_reel_id uuid, _note text)` | `1c2ba70dd3ef2e786b2decc848e8248a` | src/lib/reels/admin.ts:194 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_approve(_reel_id uuid, _notes text, _expected_status text)` | `d2239e4cd11ee94b05d060543995889c` | src/test/mediaNativePredicatesSql.test.ts:95; src/test/mediaNativePredicatesSql.test.ts:176; src/test/mediaNativePredicatesSql.test.ts:177; src/test/mediaNativePredicatesSql.test.ts:178; src/lib/reels/admin.ts:200 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_archive(_reel_id uuid, _reason text, _expected_status text)` | `c9d2daa47e5013a8afa19156b0c8ce88` | src/lib/reels/admin.ts:214 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_create_invitation(_prospect_id uuid, _invited_name text, _invited_email text, _days integer, _note text)` | `8ab63b78c5d7058c4c212ef72c1ca6ef` | src/lib/reels/activation.ts:173 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_delete_prospect(_id uuid)` | `ae708b6d2a38f4bdd29efe7cbe9aff01` | src/lib/reels/activation.ts:162 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_editorial_update(_reel_id uuid, _payload jsonb)` | `b912c02e1d2c8b08320a3e4e20207c10` | src/lib/reels/admin.ts:253 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_grant_promotion(_reel_id uuid, _product_code text, _source text, _advertiser text, _label text, _reason text)` | `1c209daaa96c161cdaf5ab126a549484` | src/lib/reels/commercial.ts:10; src/lib/reels/commercial.ts:254 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_link_entities(_reel_id uuid, _business_id uuid, _deal_id uuid, _event_id uuid, _news_article_id uuid)` | `86904ff2830bb02417d609d3fe633ea2` | src/lib/reels/admin.ts:228 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_log_outreach(_prospect_id uuid, _channel text, _status text, _notes text, _next_action text, _next_action_at timestamp with time zone)` | `e0aa40258bf3fe9e7eb8b2db5525142b` | src/lib/reels/activation.ts:166 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_reject(_reel_id uuid, _reason text, _notes text, _expected_status text)` | `6bff01d629fc8bb51a7b1287a1262ac5` | src/lib/reels/admin.ts:207 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_resolve_report(_report_id uuid, _resolution text, _notes text)` | `3d3a4d97299a55c47fefe65812633e8f` | src/lib/reels/admin.ts:269 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_revoke_invitation(_id uuid)` | `e657b7fa3b7450d92308c59203736de6` | src/lib/reels/activation.ts:177 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_set_featured(_reel_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | `f005a3791e634aff2641c181e7f25750` | src/lib/reels/admin.ts:239 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_set_pilot_settings(_payload jsonb)` | `06657087ea7185cb4c1730d90187eb55` | src/lib/reels/activation.ts:180 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_set_placement_inventory(_category text, _city text, _state text, _capacity integer, _sellable boolean, _notes text)` | `42a9b31f7d4511ecf949c40c19f151e9` | src/lib/reels/commercial.ts:234 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_set_sponsored(_reel_id uuid, _sponsored boolean, _label text)` | `1e1def79f98d38f54f88c64a4dd13cf2` | src/lib/reels/admin.ts:246 | UNSUPPORTED: no reviewed approval adapter |
| `admin_reels_upsert_prospect(_payload jsonb, _id uuid)` | `2972bfeec3cb0e4f5757276ec4d42655` | src/lib/reels/activation.ts:161 | UNSUPPORTED: no reviewed approval adapter |
| `admin_revoke_business_entitlement(_override_id uuid, _reason text)` | `cf0367d02f99925dffacb7f17632dac3` | src/components/admin/directory/BusinessCommercialPanel.tsx:162 | UNSUPPORTED: no reviewed approval adapter |
| `admin_revoke_business_ownership(_business_id uuid, _reason text)` | `f3e09aab15021dede9e9bc8a50fc35c7` | src/pages/admin/AdminClaims.tsx:297 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_business_featured(_business_id uuid, _featured boolean, _ends_at timestamp with time zone, _reason text, _source text)` | `3def2957277c7889d966b0090b29e14b` | src/pages/admin/AdminDirectory.tsx:145; src/components/admin/directory/BusinessCommercialPanel.tsx:127; src/components/admin/directory/BusinessCommercialPanel.tsx:299 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_business_plan(_business_id uuid, _plan text, _expires_at timestamp with time zone, _reason text)` | `8fbcbc770434bd40a6e101eeba9d2346` | src/pages/admin/AdminDirectory.tsx:130; src/components/admin/directory/BusinessCommercialPanel.tsx:224 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_commercial_market(_city_id uuid, _active boolean, _notes text)` | `5f356d5eee4d8d7c15f667a3e2357729` | src/components/admin/launch/MarketReadinessPanel.tsx:38 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_featured_market(_city_id uuid, _category_id uuid, _capacity integer, _sellable boolean, _notes text)` | `5f7f79b29d35afb01f98a032736eac09` | src/components/admin/commercial/FeaturedInventoryPanel.tsx:41 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_founding_program(_enabled boolean, _target_slots integer, _min_completeness integer, _require_claimed boolean, _closes_at timestamp with time zone)` | `d45cdaf6c1d6e54f59913c82aff431ab` | src/components/admin/commercial/FoundingProgramPanel.tsx:66 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_launch_checklist_item(_key text, _status text, _notes text)` | `43fa240ec319b905bafd6b4dba5e8f3e` | src/components/admin/launch/LaunchReadinessPanel.tsx:40 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_launch_switch(_key text, _value boolean, _reason text)` | `e6f6e59c08c8c98cbb7477403310b598` | src/components/admin/launch/LaunchReadinessPanel.tsx:49 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_launch_target(_key text, _target numeric, _notes text)` | `320567f4f8ac19ff66d56db8e5c07570` | src/components/admin/launch/LaunchTargetsPanel.tsx:43 | UNSUPPORTED: no reviewed approval adapter |
| `admin_set_opportunity_status(_business_id uuid, _status text, _assigned_to uuid, _next_follow_up_at timestamp with time zone)` | `ee30580c21b2340d249b2312010b08ff` | src/components/admin/commercial/OpportunityQueue.tsx:83 | UNSUPPORTED: no reviewed approval adapter |
| `admin_transfer_business_ownership(_business_id uuid, _new_owner_id uuid, _reason text, _claim_id uuid)` | `17a4c2730818ca995cf243ad62bb1277` | No literal reference found; dynamic/external callers unverified | UNSUPPORTED: no reviewed approval adapter |
| `admin_update_support_ticket(_id uuid, _status text, _priority text, _assigned_to uuid, _resolution text)` | `63a866f2980bd3bae6c44fda4e9ceaf5` | src/components/admin/launch/SupportQueuePanel.tsx:55 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_apply_provider_metadata(_video_id uuid, _meta jsonb)` | `08d0f57f8a166f0de14f13df0d3d6f84` | supabase/functions/video-provider-sync/index.ts:14; supabase/functions/video-provider-sync/index.ts:152 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_approve(_video_id uuid, _publish_at timestamp with time zone)` | `0aed2980f5bc7a895abf8fad4308189e` | src/test/mediaNativePredicatesSql.test.ts:95; src/test/mediaNativePredicatesSql.test.ts:191; src/test/mediaNativePredicatesSql.test.ts:192; src/test/mediaNativePredicatesSql.test.ts:193; src/lib/videos/api.ts:211 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_editorial_update(_video_id uuid, _payload jsonb)` | `383db40c5018fd55a14d8c598b6cf656` | src/lib/videos/api.ts:234 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_mark_provider_sync_failed(_video_id uuid, _error text, _status text)` | `e8cc5a0b737a43329213152f665a5c89` | supabase/functions/video-provider-sync/index.ts:140; supabase/functions/video-provider-sync/index.ts:162 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_reject(_video_id uuid, _reason text)` | `9fa7b0a136295f753d211102f91bfab2` | src/lib/videos/api.ts:219 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_set_featured(_video_id uuid, _featured boolean, _start timestamp with time zone, _end timestamp with time zone)` | `e8d90fe3c4fecde76bf03b6caf851ed2` | src/lib/videos/api.ts:243 | UNSUPPORTED: no reviewed approval adapter |
| `admin_video_set_sponsored(_video_id uuid, _sponsored boolean, _label text)` | `fb3a5b0bfb4225450fa5be352c857d90` | src/lib/videos/api.ts:253 | UNSUPPORTED: no reviewed approval adapter |

## Exact guarded tables / applied trigger MD5
All use `public.account_security_write_guard_v1()`; trigger definition and enabled state are in the companion JSON.
| Table | Trigger MD5 | Enabled |
| --- | --- | --- |
| `account_preferences_v1` | `94e7bc0bc8c3786c8af676c0727692af` | `O` |
| `admin_assignments` | `d42f4b63c68d7082d4f753a9ba99647a` | `O` |
| `admin_audit_log` | `46d375a516ef70767b1f4410b8985fae` | `O` |
| `admin_notes` | `00d06816b3ed5d8a5769263307d6ceab` | `O` |
| `billing_customers` | `60b3aab997e8a96ae0d92b340f903f76` | `O` |
| `billing_webhook_events` | `48c9d083995760c329a5455244700381` | `O` |
| `business_categories` | `d912ce47f6eb09f11ce2080a214d4810` | `O` |
| `business_entitlement_overrides` | `3375cdf8e7d2ecfea347c589fdaace90` | `O` |
| `business_hours` | `60da01226a0e817800c2bddf2ffbab91` | `O` |
| `business_media` | `7c4295e1f521d603756adf9f59f72a92` | `O` |
| `business_metrics_daily` | `d5455c41ad58c13ae79878b0f0c18c3a` | `O` |
| `business_plan_history` | `59e184be0328792b46afec9d4615c34c` | `O` |
| `businesses` | `b88cf3f72785454db93f74b4c1643a68` | `O` |
| `candidate_profiles` | `481fc81e8e9063d497eac937ddb66e67` | `O` |
| `categories` | `4b9f89cc6c44705f53ea9404c5d0ef22` | `O` |
| `cities` | `88921d99756a06d2c86fa361ba5feec3` | `O` |
| `classified_categories` | `918768afb278a111f8f49e061d73e3ae` | `O` |
| `classified_reports` | `11a95312d4cc555cbf005f64eb7058d2` | `O` |
| `classifieds_listings` | `3ba399f02175182824334bf1f67074cc` | `O` |
| `community_types` | `f6d54966c71c85afe0a89de6452aea0d` | `O` |
| `content_saves_v1` | `5805ee9e491746358dd5ac2e46420760` | `O` |
| `crm_contacts` | `94932a1363bb003156751f8b3d8c5775` | `O` |
| `cuisine_types` | `c303f2663496898b35955cd732c15d0c` | `O` |
| `deal_business_settings` | `96a6c7c2da42b5beeb813a3164559243` | `O` |
| `deal_categories` | `95158d91ab2eb6e24ff5c7bd176af472` | `O` |
| `deal_claims` | `6b96f758d7e223aaba830fba7bc79912` | `O` |
| `deal_events` | `ccc65d7d681ee6ac2a0a79f88ceffb9f` | `O` |
| `deal_moderation_logs` | `1a82cde78a52fdd2f0cca6d37ce87736` | `O` |
| `deal_redemption_logs` | `b4864eea3afd66044089fbd8c6d31208` | `O` |
| `deal_reports` | `cd5004351626356e649d10d85d5f0857` | `O` |
| `deal_saves` | `5511c376ab0d070a8610905d6910a981` | `O` |
| `deal_vouchers` | `de9796396bc84d37f47983b090623a9a` | `O` |
| `deals` | `81e1869ff6fd64e58144a803a008b8f2` | `O` |
| `deals_business_activation` | `9935b2dea20e91cb55488b52b7a6ade5` | `O` |
| `deals_business_invitations` | `ba4028b4559916037c7c09fe47394e72` | `O` |
| `deals_launch_settings` | `f27d01a706fde33b0196486f6667fc80` | `O` |
| `deals_outreach_log` | `f56eb26be98be6d00d93d1ea7122ac6b` | `O` |
| `directory_billing_prices` | `404dabf07894ac36c993a528ddd45124` | `O` |
| `directory_checkout_sessions` | `ba2828fbe5b0504e1f3d8bbcbb079b7e` | `O` |
| `directory_commercial_markets` | `a9e85b636c59460e11d8c4d1539c19f7` | `O` |
| `directory_events` | `2398dc34ef433a87a8b1557e5ec4ed65` | `O` |
| `directory_features` | `429c464543bf10023fc92ef2f9322791` | `O` |
| `directory_launch_baseline` | `0440ed11a7e3f13f6d682b602416e756` | `O` |
| `directory_launch_checklist` | `870b03c9bd6b2f97eac75d904e8c91fe` | `O` |
| `directory_launch_settings` | `11716009da6b6b4aa9070b9f6e03ec73` | `O` |
| `directory_launch_targets` | `0238f1cba299912d4b5750bba9ea4666` | `O` |
| `directory_offers` | `dfd6ea43a86265808821932391e1579c` | `O` |
| `directory_opportunities` | `9bb7fedd70ce904caa0e99694676504e` | `O` |
| `directory_opportunity_activities` | `7d9b2acf5a25df8c4cba8f5117571d1f` | `O` |
| `directory_plan_features` | `199c60d44a025cd1cb5f750da972a997` | `O` |
| `directory_plans` | `0526fdf2777e191538d94188a0aae6f0` | `O` |
| `directory_subscriptions` | `dbd521d76141dcf978ccf131e8765aa5` | `O` |
| `directory_support_tickets` | `d81fab020ac772f0a3c4cadc751c723d` | `O` |
| `email_send_log` | `002d7816ec974543d67b36be9910836b` | `O` |
| `email_send_state` | `8c33e49642f8aa7b1f6c8164e5cf499a` | `O` |
| `email_unsubscribe_tokens` | `a18923adf7172b85d15ef56f357a74a1` | `O` |
| `employer_messages` | `89109c652f8cb1621025b75eb380bea4` | `O` |
| `employers` | `0a33f6c3d5e33562c7d3f1b8150dbc6d` | `O` |
| `event_attendee_responses` | `59ed5c0761e0ead32123227d1d720a5c` | `O` |
| `event_categories` | `5e40780c6b538d4e3dc846ac10e4c07e` | `O` |
| `event_discovery_events` | `32f3d0a36ec6654a8f2771f3bbd9bda8` | `O` |
| `event_email_log` | `84c7436ca3dc80f0730a4f2532d05584` | `O` |
| `event_imports` | `647ee3229732acbc272b881e934a6f6a` | `O` |
| `event_moderation_logs` | `67b1b478330ab22d361a95579c8db854` | `O` |
| `event_notifications` | `b69250ec54cc37466e38fd8ceb96df6f` | `O` |
| `event_orders` | `47ac868f0f95e81f7dfc82196497bceb` | `O` |
| `event_organizer_invitations` | `fc31a8e9f4482b326b0c5728a3e3fa04` | `O` |
| `event_organizers` | `24157dfe89fe970f55d8ac263d24a411` | `O` |
| `event_promo_codes` | `1e8d814b577fa18e92a868bf70cd12bd` | `O` |
| `event_promotion_interest` | `cbae751b2ed6f4cae493e5e05c78f99e` | `O` |
| `event_reports` | `721705a2adb129b42b2ee78a58abecfd` | `O` |
| `event_revenue_splits` | `bdf8c5bce0e4e4564753dc67e37d154c` | `O` |
| `event_series` | `3cce30ae029049ace8abc9b71d685ffb` | `O` |
| `event_ticket_tiers` | `a02d645ac076ebf729486043a9694fa3` | `O` |
| `event_tickets` | `02baa29f1ef95fb5dfbf3066ac4c2060` | `O` |
| `event_venues` | `5d567dea8659461c3241ce44b08ca3de` | `O` |
| `events` | `862ace0a6fd4451cc8be8ec876963409` | `O` |
| `featured_campaigns` | `7c5b29fa59200bae41f89251e900d4d7` | `O` |
| `featured_markets` | `b435694fbb2b4a34a0f3dd923f81f7e9` | `O` |
| `founding_members` | `1cc31f278f0fe1c54370de0b57939d87` | `O` |
| `founding_program` | `7eddd89ea3f8be0e6407e48bcb4fe3c6` | `O` |
| `import_jobs` | `156207e012be3e2b8f5ca218c455a1a2` | `O` |
| `job_alerts` | `4909b996d13ce8fc0383ea9f1e1fe4c6` | `O` |
| `job_analytics` | `8ef56bd1db4fbf6680ea3dfcf80a7414` | `O` |
| `job_applications` | `be555cf5fdb204546440d65b99b0bac7` | `O` |
| `job_categories` | `236a31c3eaed778ecac5c44f86e431f1` | `O` |
| `job_discovery_events` | `e624e1270b032f04de53f601ff086bba` | `O` |
| `job_employer_invitations` | `6df624dcc3d2db886a4f0a38144dc662` | `O` |
| `job_employer_prospects` | `7307cfa0d7d39d721cd8b671c934874c` | `O` |
| `job_moderation_logs` | `7b6470e39517537ed4b5cb6d224a0cca` | `O` |
| `job_notifications` | `eda6cea4099181e52a0c1f0ea73898c9` | `O` |
| `job_packages` | `62a5469f8cad2f2bb9c822fbd2f2c64b` | `O` |
| `job_payments` | `33a46910142341b40e47117360ca33f2` | `O` |
| `job_reports` | `17755e44c024944ef52e7ad217a02ed0` | `O` |
| `jobs` | `157c12a29f53c995115dc02b54dcf139` | `O` |
| `jobs_launch_settings` | `4e6fed5791a8237b09d382c95dcde772` | `O` |
| `languages` | `3c891809ce54dae36d9abfb943607099` | `O` |
| `leads` | `64ecdce48982157d37c48384bd95ca8b` | `O` |
| `marketplace_categories` | `2bf414d44244f9c20beea7ee738f8427` | `O` |
| `marketplace_inquiries` | `0d34fbb2fe1f1c9b192b008895037291` | `O` |
| `marketplace_inquiry_notifications` | `51e07e7c970c116edbbb18de86d99410` | `O` |
| `marketplace_launch_settings` | `b8b1670931b66a482b5bc63ac60367dd` | `O` |
| `marketplace_listing_media` | `cc67c611340e2c8222fec621b46d24b5` | `O` |
| `marketplace_listing_notifications` | `53a2c51ebfae00eb43f0abf3badf8a4e` | `O` |
| `media_assets` | `d93f5588ce8481301893844c46d22bbe` | `O` |
| `neighborhoods` | `04cbd0098eea9158ebd5996979458afb` | `O` |
| `news_article_locations` | `b2c644a8b91da5db4f14e0e581d11e43` | `O` |
| `news_article_revisions` | `a55adde3cfe4b2fe5d355e603e69ff57` | `O` |
| `news_article_topics` | `0e904520bd0aa3bb5c81e246a087e5f4` | `O` |
| `news_articles` | `9c9320852a6a5b21b3dea09ad9207e47` | `O` |
| `news_assignments` | `21655d2a9ece67082ded213c22badbf3` | `O` |
| `news_authors` | `a2ab8b07321d851cdc42ecb1e2295d7c` | `O` |
| `news_categories` | `7a8f179c994bdbbe31e5c92c0fee7c13` | `O` |
| `news_contributor_invitations` | `54d324715c140ffbf00d2d5de913581c` | `O` |
| `news_contributor_locations` | `b66752ec1a82b8fb53b8174fcab2ebcf` | `O` |
| `news_contributor_notes` | `e18392025e95d714103a5b2e64322978` | `O` |
| `news_contributor_outreach` | `2116d9bfd3a2e18d5cdbe7ae12af7f6a` | `O` |
| `news_contributor_sections` | `c814006584a593e626e0f49b2b7d1c7e` | `O` |
| `news_contributor_topics` | `b0fffd52f5df1b41954292242b613bbb` | `O` |
| `news_contributors` | `ca445612ea51071470d0d23ddfb1bc93` | `O` |
| `news_editorial_notes` | `c1f72164656a42d1e65729156f41bf6d` | `O` |
| `news_events` | `15f87c75078980661b2a405406dc7495` | `O` |
| `news_n8_canary_results` | `90baae01714ac132778a0a62320a4eab` | `O` |
| `news_ops_settings` | `b87dc832055234cbb8331abdc27d2a27` | `O` |
| `news_story_submissions` | `39e8c9805310b5b03d9cf6b25d52282d` | `O` |
| `news_topics` | `925aaddbcdcb62d54111e39bd9487640` | `O` |
| `news_url_redirects` | `d3e8846179c1e13dd151b6344d1f9b64` | `O` |
| `packages` | `a0454263daa3c2934b7cd694f958ffb4` | `O` |
| `payments` | `c983ba8df6eff3aa460400f8db3b4846` | `O` |
| `profiles` | `60dfbd0617221f37a20f62a71a4c8732` | `O` |
| `reel_comments` | `9ae8e3d3a3f75a3f932e14ea60d96c50` | `O` |
| `reel_creator_invitations` | `ec831f3a2767987a75ba4fd299c4f6ab` | `O` |
| `reel_creator_outreach` | `1c219cb0bc26a7f1b963470963771200` | `O` |
| `reel_creator_prospects` | `9807459a9ed33c33e63b158a917e1d1f` | `O` |
| `reel_events` | `f6523290c896daadb7c00570460e036b` | `O` |
| `reel_likes` | `58fde70dd2397f7ce845f1ed2e3cce0c` | `O` |
| `reel_moderation_notes` | `b8c9165c46455674ea1501837c90727a` | `O` |
| `reel_placement_inventory` | `33fb005237f8ff66c4c82eea304ac43a` | `O` |
| `reel_poster_policy_v1` | `cd32bbeb000399bc83d8ccc13cdb5c3f` | `O` |
| `reel_poster_provenance_v1` | `1a3b224a452b96570f48735e1d35b67d` | `O` |
| `reel_promotion_checkouts` | `c6ecf716af2c8b984ebbfb6f57072b22` | `O` |
| `reel_promotion_products` | `93754b23e729a6c683ea87b384e2ac3f` | `O` |
| `reel_promotions` | `b03a644207127c5c5faa2cc998f0d23e` | `O` |
| `reel_reports` | `cd2ca10847df1ebad636f96bafda663e` | `O` |
| `reel_saves` | `e997bba7b6b999b13e408f96e7917632` | `O` |
| `reels` | `c59f5eb02688ec163582cfa37de70e73` | `O` |
| `reels_pilot_settings` | `2a7e12ec26c3d7ec2852d3bdd2e4c077` | `O` |
| `regions` | `930cc28ef99c8856eb422fb73ae122c2` | `O` |
| `resumes` | `46620b458d032134b51db7bcbdde4ac7` | `O` |
| `review_responses` | `fa342aca6e9006a0aff34a495a98a3f1` | `O` |
| `reviews` | `b7bbff4339998eb69900d90c9eda036a` | `O` |
| `saved_jobs` | `025dea9fe4c8f3bb809439204e5f29af` | `O` |
| `saved_listings` | `b3ffc0d0e769c2f0813c1a2d99931bbd` | `O` |
| `screener_questions` | `1ad3b38b4945bc328a73545fc64b46be` | `O` |
| `search_events` | `fad9c51e115afd4ca93d7100b7cbd1fb` | `O` |
| `search_index` | `c50b05c0223eb7a79c686dbcc4558513` | `O` |
| `seller_profiles` | `14fda192a46a6d945eb1f02a96f37404` | `O` |
| `seller_verification_requests` | `77b93acf88e469116327fa8f81b35202` | `O` |
| `states` | `5890a543a2d1b5e102cb15f94fad7f52` | `O` |
| `subcategories` | `99fd2aa7a89ef25b5b12661b550a9219` | `O` |
| `subscriptions` | `0592ec2f11583824e0ca12eff2d1698b` | `O` |
| `suppressed_emails` | `13cfa924e303bcdd1a79694b88224a60` | `O` |
| `tags` | `edee67e8c690575da82c3a023106c2d7` | `O` |
| `user_media_preferences` | `61004c0dc1cb6f9f460c2b4a26b92718` | `O` |
| `user_roles` | `de91bf602896d3b9df8eb36575b26d5e` | `O` |
| `venue_rows` | `779886c698bdfc6b0969fc826bc8c6a6` | `O` |
| `venue_seats` | `3ca628fc36a9f9e0d2b1898e4e915b13` | `O` |
| `venue_sections` | `87e93d776f5a7bdc644cfbbfca4ef172` | `O` |
| `video_moderation_logs` | `c75cd8b6ee69b75c18e924a9798d0367` | `O` |
| `video_reports` | `d1f087b7b197c9e41745d2b8aad25e25` | `O` |
| `videos` | `7136531073311091c65a0c1cec28ad2c` | `O` |

## Assurance/helper definition hashes
| Signature | Applied MD5 |
| --- | --- |
| `account_preferences_validate_v1()` | `addd56f416316aaacf3600768b694bbb` |
| `account_privacy_request_v1(_kind text)` | `d01a84580f9bc24b44c0cce6a26b62fc` |
| `account_profile_ensure_v1()` | `b6e25b95b8650b85f8516be229b5aea4` |
| `account_security_actor_active_v1()` | `e2b77e765f4f4c51bc0d7efa1cf658c5` |
| `account_security_approve_v1(_action text, _target jsonb)` | `d5cb565e15dd61b6af1ce7ee3b6541c9` |
| `account_security_consume_v1(_action text, _target jsonb)` | `e7c0dcf2deee3647182afe0824f20cc5` |
| `account_security_fresh_v1()` | `43dde1c693d8ec7ac0ca139f2a38c2ac` |
| `account_security_require_v1()` | `66c2d232ad73101c26e06e22edd79269` |
| `account_security_session_valid_v1()` | `b4a41b83dabc0cb1d9eeaebb67233ab2` |
| `account_security_summary_v1()` | `b59ea4928a01e4ebed353e9ef086398c` |
| `account_security_write_guard_v1()` | `4178c7c94ffe0b5768a7bfeec9fb391f` |

Local applied-function fixture SHA-256: `634372818b5da577fcbd8d56f695cce2cab3179b0f161f33d98d648a3135faeb`.
Full canonical function/trigger definitions retained in `m3-review-applied-catalog-2026-11-15.json` for reproducible signature/hash review. No tokens, user rows or factor material included.
