// Exact canonical argument/default and effect inventory; unknown actions never auto-authorize.
export type Operation = {label:string;keys:string[];required:string[];defaults:Record<string,unknown>;unavailable:string|null;tables:string[]};
export const sensitiveOperations: Record<string,Operation> = {
  "admin_billing_simulate_payment_failure": {
    "label": "Billing simulate payment failure",
    "keys": [
      "_business_id",
      "_mode",
      "_grace_days"
    ],
    "required": [
      "_business_id",
      "_mode"
    ],
    "defaults": {
      "_grace_days": null
    },
    "unavailable": "Billing provisioner effect mapping is not approved in isolated staging.",
    "tables": [
      "admin_audit_log",
      "directory_subscriptions"
    ]
  },
  "admin_claim_approve": {
    "label": "Claim approve",
    "keys": [
      "_claim_id",
      "_notes",
      "_allow_transfer"
    ],
    "required": [
      "_claim_id"
    ],
    "defaults": {
      "_notes": null,
      "_allow_transfer": false
    },
    "unavailable": "Ownership approval assigns roles; a governed role-assignment workflow is not implemented.",
    "tables": [
      "admin_audit_log",
      "business_claims",
      "business_ownership_events",
      "businesses",
      "user_roles"
    ]
  },
  "admin_claim_begin_review": {
    "label": "Claim begin review",
    "keys": [
      "_claim_id"
    ],
    "required": [
      "_claim_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_claims"
    ]
  },
  "admin_claim_cancel": {
    "label": "Claim cancel",
    "keys": [
      "_claim_id",
      "_reason"
    ],
    "required": [
      "_claim_id",
      "_reason"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_claims"
    ]
  },
  "admin_claim_reject": {
    "label": "Claim reject",
    "keys": [
      "_claim_id",
      "_reason",
      "_findings"
    ],
    "required": [
      "_claim_id",
      "_reason"
    ],
    "defaults": {
      "_findings": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_claims"
    ]
  },
  "admin_claim_request_verification": {
    "label": "Claim request verification",
    "keys": [
      "_claim_id",
      "_reason",
      "_method"
    ],
    "required": [
      "_claim_id",
      "_reason"
    ],
    "defaults": {
      "_method": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_claims"
    ]
  },
  "admin_create_support_ticket": {
    "label": "Create support ticket",
    "keys": [
      "_business_id",
      "_kind",
      "_subject",
      "_detail",
      "_priority",
      "_requester"
    ],
    "required": [
      "_business_id",
      "_kind",
      "_subject"
    ],
    "defaults": {
      "_detail": null,
      "_priority": "normal",
      "_requester": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_support_tickets"
    ]
  },
  "admin_deals_approve": {
    "label": "Deals approve",
    "keys": [
      "_deal_id",
      "_note"
    ],
    "required": [
      "_deal_id"
    ],
    "defaults": {
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals"
    ]
  },
  "admin_deals_archive": {
    "label": "Deals archive",
    "keys": [
      "_deal_id",
      "_reason"
    ],
    "required": [
      "_deal_id"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals"
    ]
  },
  "admin_deals_assign_prospect": {
    "label": "Deals assign prospect",
    "keys": [
      "_business_id",
      "_assignee"
    ],
    "required": [
      "_business_id",
      "_assignee"
    ],
    "defaults": {},
    "unavailable": "Calls a nested protected prospect operation; child-action approval mapping is not implemented.",
    "tables": [
      "admin_audit_log",
      "deals_business_activation"
    ]
  },
  "admin_deals_expire": {
    "label": "Deals expire",
    "keys": [
      "_deal_id",
      "_reason"
    ],
    "required": [
      "_deal_id"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals"
    ]
  },
  "admin_deals_invite_business": {
    "label": "Deals invite business",
    "keys": [
      "_business_id",
      "_email",
      "_name",
      "_note",
      "_ttl_days"
    ],
    "required": [
      "_business_id"
    ],
    "defaults": {
      "_email": null,
      "_name": null,
      "_note": null,
      "_ttl_days": null
    },
    "unavailable": "Invitations and nested prospect actions remain disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "deals_business_activation",
      "deals_business_invitations"
    ]
  },
  "admin_deals_log_outreach": {
    "label": "Deals log outreach",
    "keys": [
      "_business_id",
      "_channel",
      "_outcome",
      "_note",
      "_next_follow_up"
    ],
    "required": [
      "_business_id",
      "_channel",
      "_outcome"
    ],
    "defaults": {
      "_note": null,
      "_next_follow_up": null
    },
    "unavailable": "Calls a nested protected prospect operation; child-action approval mapping is not implemented.",
    "tables": [
      "admin_audit_log",
      "deals_business_activation",
      "deals_outreach_log"
    ]
  },
  "admin_deals_reject": {
    "label": "Deals reject",
    "keys": [
      "_deal_id",
      "_reason"
    ],
    "required": [
      "_deal_id",
      "_reason"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals"
    ]
  },
  "admin_deals_revoke_invitation": {
    "label": "Deals revoke invitation",
    "keys": [
      "_invitation_id",
      "_reason"
    ],
    "required": [
      "_invitation_id"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals_business_invitations"
    ]
  },
  "admin_deals_set_featured": {
    "label": "Deals set featured",
    "keys": [
      "_deal_id",
      "_featured",
      "_start",
      "_end"
    ],
    "required": [
      "_deal_id",
      "_featured"
    ],
    "defaults": {
      "_start": null,
      "_end": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals"
    ]
  },
  "admin_deals_set_launch_settings": {
    "label": "Deals set launch settings",
    "keys": [
      "_payload"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {},
    "unavailable": "Launch activation is disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "deals_launch_settings"
    ]
  },
  "admin_deals_upsert_prospect": {
    "label": "Deals upsert prospect",
    "keys": [
      "_business_id",
      "_stage",
      "_priority",
      "_note",
      "_source"
    ],
    "required": [
      "_business_id"
    ],
    "defaults": {
      "_stage": null,
      "_priority": null,
      "_note": null,
      "_source": "directory"
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "deals_business_activation"
    ]
  },
  "admin_directory_assign_replacement_v1": {
    "label": "Directory assign replacement v1",
    "keys": [
      "_listing",
      "_role",
      "_candidate",
      "_asset_version",
      "_expected_revision",
      "_expected_status",
      "_expected_reference"
    ],
    "required": [
      "_listing",
      "_role",
      "_candidate",
      "_asset_version",
      "_expected_revision",
      "_expected_status",
      "_expected_reference"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "businesses"
    ]
  },
  "admin_enroll_founding_business": {
    "label": "Enroll founding business",
    "keys": [
      "_business_id",
      "_offer_code",
      "_reason",
      "_note"
    ],
    "required": [
      "_business_id"
    ],
    "defaults": {
      "_offer_code": null,
      "_reason": null,
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "founding_members"
    ]
  },
  "admin_event_clear_featured": {
    "label": "Event clear featured",
    "keys": [
      "_event_id"
    ],
    "required": [
      "_event_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "events"
    ]
  },
  "admin_event_set_featured": {
    "label": "Event set featured",
    "keys": [
      "_event_id",
      "_from",
      "_until",
      "_note"
    ],
    "required": [
      "_event_id"
    ],
    "defaults": {
      "_from": null,
      "_until": null,
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "events"
    ]
  },
  "admin_events_create_event": {
    "label": "Events create event",
    "keys": [
      "_payload"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "event_organizers",
      "events"
    ]
  },
  "admin_events_import_stage": {
    "label": "Events import stage",
    "keys": [
      "_rows",
      "_source"
    ],
    "required": [
      "_rows"
    ],
    "defaults": {
      "_source": "manual"
    },
    "unavailable": "Batch import calls nested protected creation; atomic child-action approval mapping is not implemented.",
    "tables": [
      "event_imports"
    ]
  },
  "admin_events_invite_organizer": {
    "label": "Events invite organizer",
    "keys": [
      "_email",
      "_organizer_name",
      "_city",
      "_state",
      "_category",
      "_note"
    ],
    "required": [
      "_email",
      "_organizer_name"
    ],
    "defaults": {
      "_city": null,
      "_state": null,
      "_category": null,
      "_note": null
    },
    "unavailable": "Invitation delivery is disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "event_organizer_invitations"
    ]
  },
  "admin_events_retry_notification": {
    "label": "Events retry notification",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": "Notification delivery is disabled in isolated staging.",
    "tables": [
      "event_notifications"
    ]
  },
  "admin_events_revoke_invitation": {
    "label": "Events revoke invitation",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "event_organizer_invitations"
    ]
  },
  "admin_events_set_organizer_verification": {
    "label": "Events set organizer verification",
    "keys": [
      "_organizer_id",
      "_state",
      "_note"
    ],
    "required": [
      "_organizer_id",
      "_state"
    ],
    "defaults": {
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "event_organizers"
    ]
  },
  "admin_events_set_promotion_status": {
    "label": "Events set promotion status",
    "keys": [
      "_id",
      "_status"
    ],
    "required": [
      "_id",
      "_status"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "event_promotion_interest"
    ]
  },
  "admin_grant_business_entitlement": {
    "label": "Grant business entitlement",
    "keys": [
      "_business_id",
      "_feature_key",
      "_value",
      "_expires_at",
      "_reason",
      "_starts_at"
    ],
    "required": [
      "_business_id",
      "_feature_key",
      "_value"
    ],
    "defaults": {
      "_expires_at": null,
      "_reason": null,
      "_starts_at": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_entitlement_overrides",
      "business_plan_history"
    ]
  },
  "admin_grant_complimentary_access": {
    "label": "Grant complimentary access",
    "keys": [
      "_business_id",
      "_kind",
      "_days",
      "_reason",
      "_note"
    ],
    "required": [
      "_business_id",
      "_kind"
    ],
    "defaults": {
      "_days": 30,
      "_reason": null,
      "_note": null
    },
    "unavailable": "Complimentary grants may reserve inventory through an alternate protected action; child-effect mapping is not implemented.",
    "tables": [
      "admin_audit_log",
      "business_entitlement_overrides",
      "business_plan_history"
    ]
  },
  "admin_grant_service_recovery": {
    "label": "Grant service recovery",
    "keys": [
      "_business_id",
      "_days",
      "_reason"
    ],
    "required": [
      "_business_id"
    ],
    "defaults": {
      "_days": 7,
      "_reason": null
    },
    "unavailable": "Delegates to another protected grant; exact child-action mapping is not implemented.",
    "tables": []
  },
  "admin_jobs_set_targets": {
    "label": "Jobs set targets",
    "keys": [
      "_payload"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "jobs_launch_settings"
    ]
  },
  "admin_log_opportunity_activity": {
    "label": "Log opportunity activity",
    "keys": [
      "_business_id",
      "_kind",
      "_note",
      "_outcome",
      "_contacted_at",
      "_follow_up_at"
    ],
    "required": [
      "_business_id",
      "_kind"
    ],
    "defaults": {
      "_note": null,
      "_outcome": null,
      "_contacted_at": null,
      "_follow_up_at": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_opportunities",
      "directory_opportunity_activities"
    ]
  },
  "admin_marketplace_grant_promotion": {
    "label": "Marketplace grant promotion",
    "keys": [
      "_listing_id",
      "_product_code",
      "_source",
      "_reason"
    ],
    "required": [
      "_listing_id",
      "_product_code"
    ],
    "defaults": {
      "_source": "complimentary",
      "_reason": null
    },
    "unavailable": "Promotion synchronization side effects need an exact reviewed effect mapping.",
    "tables": [
      "admin_audit_log",
      "marketplace_promotions"
    ]
  },
  "admin_marketplace_set_launch_state": {
    "label": "Marketplace set launch state",
    "keys": [
      "_state",
      "_reason"
    ],
    "required": [
      "_state"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": "Launch activation is disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "marketplace_launch_settings"
    ]
  },
  "admin_marketplace_set_launch_switch": {
    "label": "Marketplace set launch switch",
    "keys": [
      "_key",
      "_value",
      "_reason"
    ],
    "required": [
      "_key",
      "_value"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": "Launch activation is disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "marketplace_launch_settings"
    ]
  },
  "admin_marketplace_set_placement_inventory": {
    "label": "Marketplace set placement inventory",
    "keys": [
      "_category_id",
      "_city",
      "_state",
      "_capacity",
      "_sellable",
      "_notes"
    ],
    "required": [
      "_category_id",
      "_city",
      "_state",
      "_capacity",
      "_sellable"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "marketplace_placement_inventory"
    ]
  },
  "admin_marketplace_set_seller_cohort": {
    "label": "Marketplace set seller cohort",
    "keys": [
      "_seller_user_id",
      "_cohort",
      "_reason"
    ],
    "required": [
      "_seller_user_id",
      "_cohort",
      "_reason"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "seller_profiles"
    ]
  },
  "admin_news_submission_convert": {
    "label": "News submission convert",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "news_articles",
      "news_story_submissions"
    ]
  },
  "admin_news_submission_review": {
    "label": "News submission review",
    "keys": [
      "_id",
      "_action",
      "_note"
    ],
    "required": [
      "_id",
      "_action"
    ],
    "defaults": {
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "news_story_submissions"
    ]
  },
  "admin_record_launch_baseline": {
    "label": "Record launch baseline",
    "keys": [
      "_label",
      "_days"
    ],
    "required": [],
    "defaults": {
      "_label": "Commercial Launch Baseline",
      "_days": 30
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_launch_baseline"
    ]
  },
  "admin_reels_add_note": {
    "label": "Reels add note",
    "keys": [
      "_reel_id",
      "_note"
    ],
    "required": [
      "_reel_id",
      "_note"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_moderation_notes"
    ]
  },
  "admin_reels_approve": {
    "label": "Reels approve",
    "keys": [
      "_reel_id",
      "_notes",
      "_expected_status"
    ],
    "required": [
      "_reel_id"
    ],
    "defaults": {
      "_notes": null,
      "_expected_status": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_moderation_notes",
      "reels"
    ]
  },
  "admin_reels_archive": {
    "label": "Reels archive",
    "keys": [
      "_reel_id",
      "_reason",
      "_expected_status"
    ],
    "required": [
      "_reel_id"
    ],
    "defaults": {
      "_reason": null,
      "_expected_status": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_moderation_notes",
      "reels"
    ]
  },
  "admin_reels_create_invitation": {
    "label": "Reels create invitation",
    "keys": [
      "_prospect_id",
      "_invited_name",
      "_invited_email",
      "_days",
      "_note"
    ],
    "required": [
      "_prospect_id",
      "_invited_name"
    ],
    "defaults": {
      "_invited_email": null,
      "_days": 14,
      "_note": null
    },
    "unavailable": "Invitation creation is disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "reel_creator_invitations",
      "reel_creator_prospects"
    ]
  },
  "admin_reels_delete_prospect": {
    "label": "Reels delete prospect",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_creator_prospects"
    ]
  },
  "admin_reels_editorial_update": {
    "label": "Reels editorial update",
    "keys": [
      "_reel_id",
      "_payload"
    ],
    "required": [
      "_reel_id",
      "_payload"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reels"
    ]
  },
  "admin_reels_grant_promotion": {
    "label": "Reels grant promotion",
    "keys": [
      "_reel_id",
      "_product_code",
      "_source",
      "_advertiser",
      "_label",
      "_reason"
    ],
    "required": [
      "_reel_id",
      "_product_code"
    ],
    "defaults": {
      "_source": "complimentary",
      "_advertiser": null,
      "_label": null,
      "_reason": null
    },
    "unavailable": "Promotion activation/reservation side effects need an exact reviewed effect mapping.",
    "tables": [
      "admin_audit_log"
    ]
  },
  "admin_reels_link_entities": {
    "label": "Reels link entities",
    "keys": [
      "_reel_id",
      "_business_id",
      "_deal_id",
      "_event_id",
      "_news_article_id"
    ],
    "required": [
      "_reel_id"
    ],
    "defaults": {
      "_business_id": null,
      "_deal_id": null,
      "_event_id": null,
      "_news_article_id": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reels"
    ]
  },
  "admin_reels_log_outreach": {
    "label": "Reels log outreach",
    "keys": [
      "_prospect_id",
      "_channel",
      "_status",
      "_notes",
      "_next_action",
      "_next_action_at"
    ],
    "required": [
      "_prospect_id",
      "_channel",
      "_status"
    ],
    "defaults": {
      "_notes": null,
      "_next_action": null,
      "_next_action_at": null
    },
    "unavailable": null,
    "tables": [
      "reel_creator_outreach",
      "reel_creator_prospects"
    ]
  },
  "admin_reels_reject": {
    "label": "Reels reject",
    "keys": [
      "_reel_id",
      "_reason",
      "_notes",
      "_expected_status"
    ],
    "required": [
      "_reel_id",
      "_reason"
    ],
    "defaults": {
      "_notes": null,
      "_expected_status": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_moderation_notes",
      "reels"
    ]
  },
  "admin_reels_resolve_report": {
    "label": "Reels resolve report",
    "keys": [
      "_report_id",
      "_resolution",
      "_notes"
    ],
    "required": [
      "_report_id",
      "_resolution"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_reports"
    ]
  },
  "admin_reels_revoke_invitation": {
    "label": "Reels revoke invitation",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_creator_invitations"
    ]
  },
  "admin_reels_set_featured": {
    "label": "Reels set featured",
    "keys": [
      "_reel_id",
      "_featured",
      "_start",
      "_end"
    ],
    "required": [
      "_reel_id",
      "_featured"
    ],
    "defaults": {
      "_start": null,
      "_end": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reels"
    ]
  },
  "admin_reels_set_pilot_settings": {
    "label": "Reels set pilot settings",
    "keys": [
      "_payload"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {},
    "unavailable": "Pilot/collection activation switches remain disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "reels_pilot_settings"
    ]
  },
  "admin_reels_set_placement_inventory": {
    "label": "Reels set placement inventory",
    "keys": [
      "_category",
      "_city",
      "_state",
      "_capacity",
      "_sellable",
      "_notes"
    ],
    "required": [
      "_category",
      "_city",
      "_state",
      "_capacity",
      "_sellable"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_placement_inventory"
    ]
  },
  "admin_reels_set_sponsored": {
    "label": "Reels set sponsored",
    "keys": [
      "_reel_id",
      "_sponsored",
      "_label"
    ],
    "required": [
      "_reel_id",
      "_sponsored"
    ],
    "defaults": {
      "_label": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reels"
    ]
  },
  "admin_reels_upsert_prospect": {
    "label": "Reels upsert prospect",
    "keys": [
      "_payload",
      "_id"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {
      "_id": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "reel_creator_prospects"
    ]
  },
  "admin_revoke_business_entitlement": {
    "label": "Revoke business entitlement",
    "keys": [
      "_override_id",
      "_reason"
    ],
    "required": [
      "_override_id"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_entitlement_overrides",
      "business_plan_history"
    ]
  },
  "admin_revoke_business_ownership": {
    "label": "Revoke business ownership",
    "keys": [
      "_business_id",
      "_reason"
    ],
    "required": [
      "_business_id",
      "_reason"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_claims",
      "business_ownership_events",
      "businesses"
    ]
  },
  "admin_set_business_featured": {
    "label": "Set business featured",
    "keys": [
      "_business_id",
      "_featured",
      "_ends_at",
      "_reason",
      "_source"
    ],
    "required": [
      "_business_id",
      "_featured"
    ],
    "defaults": {
      "_ends_at": null,
      "_reason": null,
      "_source": "admin"
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_plan_history",
      "businesses"
    ]
  },
  "admin_set_business_plan": {
    "label": "Set business plan",
    "keys": [
      "_business_id",
      "_plan",
      "_expires_at",
      "_reason"
    ],
    "required": [
      "_business_id",
      "_plan"
    ],
    "defaults": {
      "_expires_at": null,
      "_reason": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "business_plan_history",
      "businesses"
    ]
  },
  "admin_set_commercial_market": {
    "label": "Set commercial market",
    "keys": [
      "_city_id",
      "_active",
      "_notes"
    ],
    "required": [
      "_city_id",
      "_active"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_commercial_markets"
    ]
  },
  "admin_set_featured_market": {
    "label": "Set featured market",
    "keys": [
      "_city_id",
      "_category_id",
      "_capacity",
      "_sellable",
      "_notes"
    ],
    "required": [
      "_city_id",
      "_category_id"
    ],
    "defaults": {
      "_capacity": 3,
      "_sellable": false,
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "featured_markets"
    ]
  },
  "admin_set_founding_program": {
    "label": "Set founding program",
    "keys": [
      "_enabled",
      "_target_slots",
      "_min_completeness",
      "_require_claimed",
      "_closes_at"
    ],
    "required": [],
    "defaults": {
      "_enabled": null,
      "_target_slots": null,
      "_min_completeness": null,
      "_require_claimed": null,
      "_closes_at": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "founding_program"
    ]
  },
  "admin_set_launch_checklist_item": {
    "label": "Set launch checklist item",
    "keys": [
      "_key",
      "_status",
      "_notes"
    ],
    "required": [
      "_key",
      "_status"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_launch_checklist"
    ]
  },
  "admin_set_launch_switch": {
    "label": "Set launch switch",
    "keys": [
      "_key",
      "_value",
      "_reason"
    ],
    "required": [
      "_key",
      "_value"
    ],
    "defaults": {
      "_reason": null
    },
    "unavailable": "Collection and commercial activation switches remain disabled in isolated staging.",
    "tables": [
      "admin_audit_log",
      "directory_launch_settings"
    ]
  },
  "admin_set_launch_target": {
    "label": "Set launch target",
    "keys": [
      "_key",
      "_target",
      "_notes"
    ],
    "required": [
      "_key",
      "_target"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_launch_targets"
    ]
  },
  "admin_set_opportunity_status": {
    "label": "Set opportunity status",
    "keys": [
      "_business_id",
      "_status",
      "_assigned_to",
      "_next_follow_up_at"
    ],
    "required": [
      "_business_id"
    ],
    "defaults": {
      "_status": null,
      "_assigned_to": null,
      "_next_follow_up_at": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_opportunities",
      "directory_opportunity_activities"
    ]
  },
  "admin_transfer_business_ownership": {
    "label": "Transfer business ownership",
    "keys": [
      "_business_id",
      "_new_owner_id",
      "_reason",
      "_claim_id"
    ],
    "required": [
      "_business_id",
      "_new_owner_id",
      "_reason"
    ],
    "defaults": {
      "_claim_id": null
    },
    "unavailable": "Ownership transfer assigns roles; a governed role-assignment workflow is not implemented.",
    "tables": [
      "admin_audit_log",
      "business_ownership_events",
      "businesses",
      "user_roles"
    ]
  },
  "admin_update_support_ticket": {
    "label": "Update support ticket",
    "keys": [
      "_id",
      "_status",
      "_priority",
      "_assigned_to",
      "_resolution"
    ],
    "required": [
      "_id"
    ],
    "defaults": {
      "_status": null,
      "_priority": null,
      "_assigned_to": null,
      "_resolution": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "directory_support_tickets"
    ]
  },
  "admin_video_apply_provider_metadata": {
    "label": "Video apply provider metadata",
    "keys": [
      "_video_id",
      "_meta"
    ],
    "required": [
      "_video_id",
      "_meta"
    ],
    "defaults": {},
    "unavailable": "Provider metadata writes require provider provenance; browser submission is not supported.",
    "tables": [
      "videos"
    ]
  },
  "admin_video_approve": {
    "label": "Video approve",
    "keys": [
      "_video_id",
      "_publish_at"
    ],
    "required": [
      "_video_id"
    ],
    "defaults": {
      "_publish_at": null
    },
    "unavailable": null,
    "tables": [
      "video_moderation_logs",
      "videos"
    ]
  },
  "admin_video_editorial_update": {
    "label": "Video editorial update",
    "keys": [
      "_video_id",
      "_payload"
    ],
    "required": [
      "_video_id",
      "_payload"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "video_moderation_logs",
      "videos"
    ]
  },
  "admin_video_mark_provider_sync_failed": {
    "label": "Video mark provider sync failed",
    "keys": [
      "_video_id",
      "_error",
      "_status"
    ],
    "required": [
      "_video_id",
      "_error"
    ],
    "defaults": {
      "_status": "failed"
    },
    "unavailable": "Provider synchronization state belongs to a reviewed service workflow, not browser submission.",
    "tables": [
      "videos"
    ]
  },
  "admin_video_reject": {
    "label": "Video reject",
    "keys": [
      "_video_id",
      "_reason"
    ],
    "required": [
      "_video_id",
      "_reason"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "video_moderation_logs",
      "videos"
    ]
  },
  "admin_video_set_featured": {
    "label": "Video set featured",
    "keys": [
      "_video_id",
      "_featured",
      "_start",
      "_end"
    ],
    "required": [
      "_video_id",
      "_featured"
    ],
    "defaults": {
      "_start": null,
      "_end": null
    },
    "unavailable": null,
    "tables": [
      "video_moderation_logs",
      "videos"
    ]
  },
  "admin_video_set_sponsored": {
    "label": "Video set sponsored",
    "keys": [
      "_video_id",
      "_sponsored",
      "_label"
    ],
    "required": [
      "_video_id",
      "_sponsored"
    ],
    "defaults": {
      "_label": null
    },
    "unavailable": null,
    "tables": [
      "video_moderation_logs",
      "videos"
    ]
  },
  "deals_audit": {
    "label": "Deals audit",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "event_admin_review": {
    "label": "Event admin review",
    "keys": [
      "_event_id",
      "_decision",
      "_notes"
    ],
    "required": [
      "_event_id",
      "_decision"
    ],
    "defaults": {
      "_notes": null
    },
    "unavailable": null,
    "tables": [
      "event_moderation_logs",
      "events"
    ]
  },
  "jobs_admin_clear_featured": {
    "label": "Jobs admin clear featured",
    "keys": [
      "_job_id"
    ],
    "required": [
      "_job_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "job_moderation_logs",
      "jobs"
    ]
  },
  "jobs_admin_create_draft_for_employer": {
    "label": "Jobs admin create draft for employer",
    "keys": [
      "_employer_id",
      "_payload"
    ],
    "required": [
      "_employer_id",
      "_payload"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "jobs"
    ]
  },
  "jobs_admin_invite_employer": {
    "label": "Jobs admin invite employer",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "jobs_admin_record_outreach": {
    "label": "Jobs admin record outreach",
    "keys": [
      "_id",
      "_stage",
      "_channel",
      "_note",
      "_contacted",
      "_link_shared"
    ],
    "required": [
      "_id"
    ],
    "defaults": {
      "_stage": null,
      "_channel": null,
      "_note": null,
      "_contacted": true,
      "_link_shared": false
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "job_employer_prospects"
    ]
  },
  "jobs_admin_resolve_report": {
    "label": "Jobs admin resolve report",
    "keys": [
      "_report_id",
      "_resolution",
      "_action"
    ],
    "required": [
      "_report_id",
      "_resolution"
    ],
    "defaults": {
      "_action": "none"
    },
    "unavailable": null,
    "tables": [
      "job_moderation_logs",
      "job_reports",
      "jobs"
    ]
  },
  "jobs_admin_review": {
    "label": "Jobs admin review",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "jobs_admin_revoke_invitation": {
    "label": "Jobs admin revoke invitation",
    "keys": [
      "_id"
    ],
    "required": [
      "_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "job_employer_invitations"
    ]
  },
  "jobs_admin_set_featured": {
    "label": "Jobs admin set featured",
    "keys": [
      "_job_id",
      "_start",
      "_end"
    ],
    "required": [
      "_job_id",
      "_start",
      "_end"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "job_moderation_logs",
      "jobs"
    ]
  },
  "jobs_admin_set_founding_pilot": {
    "label": "Jobs admin set founding pilot",
    "keys": [
      "_employer_id",
      "_on"
    ],
    "required": [
      "_employer_id",
      "_on"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "employers"
    ]
  },
  "jobs_admin_set_pilot_state": {
    "label": "Jobs admin set pilot state",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "jobs_admin_upsert_prospect": {
    "label": "Jobs admin upsert prospect",
    "keys": [
      "_payload",
      "_id"
    ],
    "required": [
      "_payload"
    ],
    "defaults": {
      "_id": null
    },
    "unavailable": null,
    "tables": [
      "job_employer_prospects"
    ]
  },
  "marketplace_moderate_listing": {
    "label": "Marketplace moderate listing",
    "keys": [
      "_listing_id",
      "_action",
      "_reason",
      "_expected_status"
    ],
    "required": [
      "_listing_id",
      "_action"
    ],
    "defaults": {
      "_reason": null,
      "_expected_status": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "classifieds_listings"
    ]
  },
  "marketplace_reset_report_count": {
    "label": "Marketplace reset report count",
    "keys": [
      "_listing_id"
    ],
    "required": [
      "_listing_id"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "classifieds_listings"
    ]
  },
  "marketplace_resolve_listing_reports": {
    "label": "Marketplace resolve listing reports",
    "keys": [
      "_listing_id",
      "_action",
      "_note"
    ],
    "required": [
      "_listing_id",
      "_action"
    ],
    "defaults": {
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "classified_reports"
    ]
  },
  "marketplace_resolve_report": {
    "label": "Marketplace resolve report",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "marketplace_set_category_duration": {
    "label": "Marketplace set category duration",
    "keys": [
      "_category_id",
      "_days"
    ],
    "required": [
      "_category_id",
      "_days"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "marketplace_categories"
    ]
  },
  "marketplace_set_featured": {
    "label": "Marketplace set featured",
    "keys": [
      "_listing_id",
      "_featured",
      "_tier",
      "_starts_at",
      "_ends_at",
      "_source"
    ],
    "required": [
      "_listing_id",
      "_featured"
    ],
    "defaults": {
      "_tier": "free",
      "_starts_at": null,
      "_ends_at": null,
      "_source": "manual_comp"
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "classifieds_listings"
    ]
  },
  "marketplace_set_seller_trust": {
    "label": "Marketplace set seller trust",
    "keys": [
      "_user_id",
      "_badge",
      "_identity_verified",
      "_business_verified",
      "_note"
    ],
    "required": [
      "_user_id"
    ],
    "defaults": {
      "_badge": null,
      "_identity_verified": null,
      "_business_verified": null,
      "_note": null
    },
    "unavailable": null,
    "tables": [
      "admin_audit_log",
      "seller_profiles"
    ]
  },
  "news_admin_subscriber_action": {
    "label": "News admin subscriber action",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_campaign_prepare": {
    "label": "News campaign prepare",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_campaign_send": {
    "label": "News campaign send",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_campaign_set_articles": {
    "label": "News campaign set articles",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_campaign_set_status": {
    "label": "News campaign set status",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_campaign_upsert": {
    "label": "News campaign upsert",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_hard_delete": {
    "label": "News hard delete",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_ops_add_contributor_note": {
    "label": "News ops add contributor note",
    "keys": [
      "_id",
      "_body"
    ],
    "required": [
      "_id",
      "_body"
    ],
    "defaults": {},
    "unavailable": null,
    "tables": [
      "news_contributor_notes"
    ]
  },
  "news_ops_convert_assignment": {
    "label": "News ops convert assignment",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_ops_log_outreach": {
    "label": "News ops log outreach",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "news_ops_set_primary_editor": {
    "label": "News ops set primary editor",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  },
  "reserve_featured_campaign": {
    "label": "Reserve featured campaign",
    "keys": [],
    "required": [],
    "defaults": {},
    "unavailable": "Alternate staff operation has no reviewed exact-action/effect mapping; it is unavailable until that mapping is implemented.",
    "tables": []
  }
};
export function bindSensitiveArguments(action:string,input:Record<string,unknown>) {
 const mapping=sensitiveOperations[action];
 if(!mapping) throw new Error("This privileged operation has no reviewed action mapping.");
 if(mapping.unavailable) throw new Error(mapping.unavailable);
 if(Object.keys(input).some(key=>!mapping.keys.includes(key))) throw new Error("The submitted fields do not match the reviewed action.");
 if(mapping.required.some(key=>input[key]===undefined)) throw new Error("Required action fields are missing.");
 return JSON.parse(JSON.stringify({...mapping.defaults,...input})) as Record<string,unknown>;
}
