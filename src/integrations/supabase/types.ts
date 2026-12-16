export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_claim_role_scope_v1: {
        Row: {
          action: string
          actor_id: string
          business_id: string
          claim_id: string | null
          new_owner_id: string
          session_id: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          business_id: string
          claim_id?: string | null
          new_owner_id: string
          session_id: string
          transaction_id: number
        }
        Update: {
          action?: string
          actor_id?: string
          business_id?: string
          claim_id?: string | null
          new_owner_id?: string
          session_id?: string
          transaction_id?: number
        }
        Relationships: []
      }
      account_event_import_scope_v1: {
        Row: {
          actor_id: string
          approval_id: string
          payload: NonNullable<Json>
          row_index: number
          session_id: string
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          approval_id: string
          payload: NonNullable<Json>
          row_index: number
          session_id: string
          transaction_id: number
        }
        Update: {
          actor_id?: string
          approval_id?: string
          payload?: NonNullable<Json>
          row_index?: number
          session_id?: string
          transaction_id?: number
        }
        Relationships: []
      }
      account_owner_operations_v1: {
        Row: {
          action: string
          id: string
          target: NonNullable<Json>
          transaction_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          id?: string
          target: NonNullable<Json>
          transaction_id: number
          user_id: string
        }
        Update: {
          action?: string
          id?: string
          target?: NonNullable<Json>
          transaction_id?: number
          user_id?: string
        }
        Relationships: []
      }
      account_preferences_v1: {
        Row: {
          locale: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          locale?: string
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          locale?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      account_privacy_requests_v1: {
        Row: {
          created_at: string
          id: string
          kind: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      account_step_up_approvals_v1: {
        Row: {
          action: string
          consumed_at: string | null
          consumed_transaction: number | null
          expires_at: string
          id: string
          session_id: string
          target: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          consumed_at?: string | null
          consumed_transaction?: number | null
          expires_at: string
          id?: string
          session_id: string
          target: NonNullable<Json>
          user_id: string
        }
        Update: {
          action?: string
          consumed_at?: string | null
          consumed_transaction?: number | null
          expires_at?: string
          id?: string
          session_id?: string
          target?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      actors: {
        Row: {
          created_at: string
          entity_id: string | null
          id: string
          kind: string
          profile_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          id?: string
          kind: string
          profile_user_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          id?: string
          kind?: string
          profile_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "actors_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actors_profile_user_id_fkey"
            columns: ["profile_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_assignments: {
        Row: {
          assignee_id: string | null
          created_at: string
          due_at: string | null
          id: string
          last_touched_at: string
          last_touched_by: string | null
          priority: Database["public"]["Enums"]["admin_priority"]
          record_id: string
          record_table: string
          updated_at: string
          workflow_status: Database["public"]["Enums"]["admin_workflow_status"]
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          last_touched_at?: string
          last_touched_by?: string | null
          priority?: Database["public"]["Enums"]["admin_priority"]
          record_id: string
          record_table: string
          updated_at?: string
          workflow_status?: Database["public"]["Enums"]["admin_workflow_status"]
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          last_touched_at?: string
          last_touched_by?: string | null
          priority?: Database["public"]["Enums"]["admin_priority"]
          record_id?: string
          record_table?: string
          updated_at?: string
          workflow_status?: Database["public"]["Enums"]["admin_workflow_status"]
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          diff: Json | null
          id: string
          module: string
          record_id: string | null
          record_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          id?: string
          module: string
          record_id?: string | null
          record_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          id?: string
          module?: string
          record_id?: string | null
          record_table?: string | null
        }
        Relationships: []
      }
      admin_notes: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          pinned: boolean
          record_id: string
          record_table: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          pinned?: boolean
          record_id: string
          record_table: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          record_id?: string
          record_table?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_settings: {
        Row: {
          environment: string
          id: boolean
          ingest_enabled: boolean
          retention_days: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          environment?: string
          id?: boolean
          ingest_enabled?: boolean
          retention_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          environment?: string
          id?: boolean
          ingest_enabled?: boolean
          retention_days?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      billing_customers: {
        Row: {
          created_at: string
          email_snapshot: string | null
          environment: Database["public"]["Enums"]["billing_environment"]
          id: string
          provider: string
          provider_customer_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_snapshot?: string | null
          environment?: Database["public"]["Enums"]["billing_environment"]
          id?: string
          provider?: string
          provider_customer_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_snapshot?: string | null
          environment?: Database["public"]["Enums"]["billing_environment"]
          id?: string
          provider?: string
          provider_customer_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      billing_webhook_events: {
        Row: {
          attempt_count: number
          created_at: string
          environment: Database["public"]["Enums"]["billing_environment"]
          error: string | null
          event_created_at: string | null
          event_type: string
          id: string
          object_id: string | null
          processed_at: string | null
          processing_status: string
          provider: string
          provider_event_id: string
          received_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          created_at?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          error?: string | null
          event_created_at?: string | null
          event_type: string
          id?: string
          object_id?: string | null
          processed_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id: string
          received_at?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          error?: string | null
          event_created_at?: string | null
          event_type?: string
          id?: string
          object_id?: string | null
          processed_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id?: string
          received_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      business_categories: {
        Row: {
          business_id: string
          category_id: string
          created_at: string
          id: string
          is_primary: boolean
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
        }
        Update: {
          business_id?: string
          category_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "business_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      business_claims: {
        Row: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          business_id: string
          created_at?: string
          decision_reason?: string | null
          email: string
          evidence_paths?: string[]
          existing_owner_id?: string | null
          expires_at?: string | null
          full_name: string
          id?: string
          is_transfer_request?: boolean
          message?: string | null
          phone: string
          proof_url?: string | null
          relationship?: Database["public"]["Enums"]["claim_relationship"]
          review_started_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: NonNullable<Json>
          role_at_business: string
          staff_findings?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
          user_id: string
          verification_method?:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason?: string | null
          verification_requested_at?: string | null
          verification_responded_at?: string | null
          verification_response?: string | null
        }
        Update: {
          admin_notes?: string | null
          business_id?: string
          created_at?: string
          decision_reason?: string | null
          email?: string
          evidence_paths?: string[]
          existing_owner_id?: string | null
          expires_at?: string | null
          full_name?: string
          id?: string
          is_transfer_request?: boolean
          message?: string | null
          phone?: string
          proof_url?: string | null
          relationship?: Database["public"]["Enums"]["claim_relationship"]
          review_started_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: NonNullable<Json>
          role_at_business?: string
          staff_findings?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
          user_id?: string
          verification_method?:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason?: string | null
          verification_requested_at?: string | null
          verification_responded_at?: string | null
          verification_response?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_claims_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_entitlement_overrides: {
        Row: {
          business_id: string
          created_at: string
          expires_at: string | null
          feature_key: string
          granted_by: string | null
          id: string
          reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          source: string
          starts_at: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          expires_at?: string | null
          feature_key: string
          granted_by?: string | null
          id?: string
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string
          starts_at?: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          business_id?: string
          created_at?: string
          expires_at?: string | null
          feature_key?: string
          granted_by?: string | null
          id?: string
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: string
          starts_at?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "business_entitlement_overrides_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_entitlement_overrides_feature_key_fkey"
            columns: ["feature_key"]
            isOneToOne: false
            referencedRelation: "directory_features"
            referencedColumns: ["key"]
          },
        ]
      }
      business_hours: {
        Row: {
          business_id: string
          closes_at: string | null
          day_of_week: number
          id: string
          is_closed: boolean
          opens_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          closes_at?: string | null
          day_of_week: number
          id?: string
          is_closed?: boolean
          opens_at?: string | null
        }
        Update: {
          business_id?: string
          closes_at?: string | null
          day_of_week?: number
          id?: string
          is_closed?: boolean
          opens_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_hours_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_media: {
        Row: {
          business_id: string
          caption: string | null
          created_at: string
          id: string
          sort_order: number
          type: string
          url: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          caption?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          type?: string
          url: string
        }
        Update: {
          business_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          type?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_media_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_metrics_daily: {
        Row: {
          business_id: string
          day: string
          directions_clicks: number
          environment: Database["public"]["Enums"]["analytics_environment"]
          impressions: number
          lead_forms_opened: number
          leads: number
          other_actions: number
          phone_clicks: number
          profile_views: number
          reviews: number
          updated_at: string
          website_clicks: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          day: string
          directions_clicks?: number
          environment?: Database["public"]["Enums"]["analytics_environment"]
          impressions?: number
          lead_forms_opened?: number
          leads?: number
          other_actions?: number
          phone_clicks?: number
          profile_views?: number
          reviews?: number
          updated_at?: string
          website_clicks?: number
        }
        Update: {
          business_id?: string
          day?: string
          directions_clicks?: number
          environment?: Database["public"]["Enums"]["analytics_environment"]
          impressions?: number
          lead_forms_opened?: number
          leads?: number
          other_actions?: number
          phone_clicks?: number
          profile_views?: number
          reviews?: number
          updated_at?: string
          website_clicks?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_metrics_daily_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_ownership_events: {
        Row: {
          action: string
          actor_id: string | null
          business_id: string
          claim_id: string | null
          created_at: string
          id: string
          new_owner_id: string | null
          previous_owner_id: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          business_id: string
          claim_id?: string | null
          created_at?: string
          id?: string
          new_owner_id?: string | null
          previous_owner_id?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          business_id?: string
          claim_id?: string | null
          created_at?: string
          id?: string
          new_owner_id?: string | null
          previous_owner_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_ownership_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_ownership_events_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "business_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      business_plan_history: {
        Row: {
          action: string
          actor_id: string | null
          business_id: string
          created_at: string
          id: string
          new_expires_at: string | null
          new_plan: string | null
          previous_expires_at: string | null
          previous_plan: string | null
          reason: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          business_id: string
          created_at?: string
          id?: string
          new_expires_at?: string | null
          new_plan?: string | null
          previous_expires_at?: string | null
          previous_plan?: string | null
          reason?: string | null
          source?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          business_id?: string
          created_at?: string
          id?: string
          new_expires_at?: string | null
          new_plan?: string | null
          previous_expires_at?: string | null
          previous_plan?: string | null
          reason?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_plan_history_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: string | null
          admin_notes: string | null
          category: string
          city: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          email: string | null
          entity_id: string | null
          featured: boolean
          featured_ends_at: string | null
          featured_source: string | null
          featured_starts_at: string | null
          formatted_address: string | null
          gallery: NonNullable<Json>
          geocode_precision: string | null
          geocode_status: string
          geocoded_at: string | null
          hours: NonNullable<Json>
          id: string
          latitude: number | null
          logo: string | null
          longitude: number | null
          name: string
          neighborhood: string | null
          owner_id: string | null
          phone: string | null
          plan: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at: string | null
          plan_source: Database["public"]["Enums"]["commercial_source"]
          plan_started_at: string | null
          price_range: string | null
          primary_category_id: string | null
          rating: number | null
          reviews_count: number | null
          sales_notes: string | null
          search_vector: unknown
          slug: string
          social_links: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory: string | null
          tags: string[]
          updated_at: string
          verified: boolean
          website: string | null
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          category: string
          city?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          entity_id?: string | null
          featured?: boolean
          featured_ends_at?: string | null
          featured_source?: string | null
          featured_starts_at?: string | null
          formatted_address?: string | null
          gallery?: NonNullable<Json>
          geocode_precision?: string | null
          geocode_status?: string
          geocoded_at?: string | null
          hours?: NonNullable<Json>
          id?: string
          latitude?: number | null
          logo?: string | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          owner_id?: string | null
          phone?: string | null
          plan?: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at?: string | null
          plan_source?: Database["public"]["Enums"]["commercial_source"]
          plan_started_at?: string | null
          price_range?: string | null
          primary_category_id?: string | null
          rating?: number | null
          reviews_count?: number | null
          sales_notes?: string | null
          search_vector?: unknown
          slug: string
          social_links?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory?: string | null
          tags?: string[]
          updated_at?: string
          verified?: boolean
          website?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          category?: string
          city?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          entity_id?: string | null
          featured?: boolean
          featured_ends_at?: string | null
          featured_source?: string | null
          featured_starts_at?: string | null
          formatted_address?: string | null
          gallery?: NonNullable<Json>
          geocode_precision?: string | null
          geocode_status?: string
          geocoded_at?: string | null
          hours?: NonNullable<Json>
          id?: string
          latitude?: number | null
          logo?: string | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          owner_id?: string | null
          phone?: string | null
          plan?: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at?: string | null
          plan_source?: Database["public"]["Enums"]["commercial_source"]
          plan_started_at?: string | null
          price_range?: string | null
          primary_category_id?: string | null
          rating?: number | null
          reviews_count?: number | null
          sales_notes?: string | null
          search_vector?: unknown
          slug?: string
          social_links?: NonNullable<Json>
          state?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          subcategory?: string | null
          tags?: string[]
          updated_at?: string
          verified?: boolean
          website?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_primary_category_id_fkey"
            columns: ["primary_category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_profiles: {
        Row: {
          city: string | null
          created_at: string
          email: string | null
          experience_years: number | null
          headline: string | null
          id: string
          languages: string[]
          links: NonNullable<Json>
          open_to_work: boolean
          phone: string | null
          skills: string[]
          state: string | null
          summary: string | null
          updated_at: string
          user_id: string
          visa_status: string | null
          work_authorization: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email?: string | null
          experience_years?: number | null
          headline?: string | null
          id?: string
          languages?: string[]
          links?: NonNullable<Json>
          open_to_work?: boolean
          phone?: string | null
          skills?: string[]
          state?: string | null
          summary?: string | null
          updated_at?: string
          user_id: string
          visa_status?: string | null
          work_authorization?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string | null
          experience_years?: number | null
          headline?: string | null
          id?: string
          languages?: string[]
          links?: NonNullable<Json>
          open_to_work?: boolean
          phone?: string | null
          skills?: string[]
          state?: string | null
          summary?: string | null
          updated_at?: string
          user_id?: string
          visa_status?: string | null
          work_authorization?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_featured: boolean
          latitude: number | null
          longitude: number | null
          metro: string | null
          name: string
          population_rank: number | null
          region_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          state: string
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          metro?: string | null
          name: string
          population_rank?: number | null
          region_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          state: string
          timezone?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          metro?: string | null
          name?: string
          population_rank?: number | null
          region_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          state?: string
          timezone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cities_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      classified_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "classified_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "classified_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      classified_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          listing_id: string
          reason: string
          reporter_email: string | null
          reporter_user_id: string | null
          resolution_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["moderation_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          listing_id: string
          reason: string
          reporter_email?: string | null
          reporter_user_id?: string | null
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string
          reason?: string
          reporter_email?: string | null
          reporter_user_id?: string | null
          resolution_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "classified_reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      classifieds_listings: {
        Row: {
          business_id: string | null
          category: string
          category_id: string | null
          city: string | null
          condition: Database["public"]["Enums"]["listing_condition"] | null
          contact_email: string | null
          contact_phone: string | null
          contact_whatsapp: string | null
          created_at: string
          currency: string
          description: string | null
          email_clicks: number
          expired_at: string | null
          expires_at: string | null
          featured_ends_at: string | null
          featured_source: string | null
          featured_starts_at: string | null
          featured_tier: Database["public"]["Enums"]["featured_tier"]
          id: string
          images: NonNullable<Json>
          inquiry_count: number
          is_featured: boolean
          is_negotiable: boolean
          is_test: boolean
          is_urgent: boolean
          latitude: number | null
          listing_type: Database["public"]["Enums"]["classified_type"]
          location_mode: string
          longitude: number | null
          moderated_at: string | null
          moderated_by: string | null
          moderation_notes: string | null
          moderation_reason: string | null
          neighborhood: string | null
          phone_clicks: number
          price_cents: number | null
          published_at: string | null
          renewal_count: number
          renewed_at: string | null
          report_count: number
          saves_count: number
          search_vector: unknown
          seller_id: string
          state: string | null
          status: Database["public"]["Enums"]["classified_status"]
          subcategory: string | null
          subcategory_id: string | null
          submitted_at: string | null
          tags: string[]
          title: string
          updated_at: string
          views_count: number
          whatsapp_clicks: number
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          category: string
          category_id?: string | null
          city?: string | null
          condition?: Database["public"]["Enums"]["listing_condition"] | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          email_clicks?: number
          expired_at?: string | null
          expires_at?: string | null
          featured_ends_at?: string | null
          featured_source?: string | null
          featured_starts_at?: string | null
          featured_tier?: Database["public"]["Enums"]["featured_tier"]
          id?: string
          images?: NonNullable<Json>
          inquiry_count?: number
          is_featured?: boolean
          is_negotiable?: boolean
          is_test?: boolean
          is_urgent?: boolean
          latitude?: number | null
          listing_type?: Database["public"]["Enums"]["classified_type"]
          location_mode?: string
          longitude?: number | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_notes?: string | null
          moderation_reason?: string | null
          neighborhood?: string | null
          phone_clicks?: number
          price_cents?: number | null
          published_at?: string | null
          renewal_count?: number
          renewed_at?: string | null
          report_count?: number
          saves_count?: number
          search_vector?: never
          seller_id: string
          state?: string | null
          status?: Database["public"]["Enums"]["classified_status"]
          subcategory?: string | null
          subcategory_id?: string | null
          submitted_at?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          views_count?: number
          whatsapp_clicks?: number
          zip?: string | null
        }
        Update: {
          business_id?: string | null
          category?: string
          category_id?: string | null
          city?: string | null
          condition?: Database["public"]["Enums"]["listing_condition"] | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          email_clicks?: number
          expired_at?: string | null
          expires_at?: string | null
          featured_ends_at?: string | null
          featured_source?: string | null
          featured_starts_at?: string | null
          featured_tier?: Database["public"]["Enums"]["featured_tier"]
          id?: string
          images?: NonNullable<Json>
          inquiry_count?: number
          is_featured?: boolean
          is_negotiable?: boolean
          is_test?: boolean
          is_urgent?: boolean
          latitude?: number | null
          listing_type?: Database["public"]["Enums"]["classified_type"]
          location_mode?: string
          longitude?: number | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_notes?: string | null
          moderation_reason?: string | null
          neighborhood?: string | null
          phone_clicks?: number
          price_cents?: number | null
          published_at?: string | null
          renewal_count?: number
          renewed_at?: string | null
          report_count?: number
          saves_count?: number
          search_vector?: never
          seller_id?: string
          state?: string | null
          status?: Database["public"]["Enums"]["classified_status"]
          subcategory?: string | null
          subcategory_id?: string | null
          submitted_at?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          views_count?: number
          whatsapp_clicks?: number
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classifieds_listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classifieds_listings_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      community_types: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      content_saves_v1: {
        Row: {
          created_at: string
          entity_id: string
          module: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          module: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          module?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_contacts: {
        Row: {
          assigned_to: string | null
          category: string | null
          city: string | null
          contact_name: string | null
          created_at: string
          email: string | null
          est_value_cents: number
          id: string
          last_contacted_at: string | null
          listing_status: string | null
          next_followup_at: string | null
          notes: string | null
          org_type: string
          organization: string
          payment_status: string | null
          phone: string | null
          related_business_id: string | null
          related_deal_id: string | null
          related_event_id: string | null
          related_ids: Json | null
          related_job_id: string | null
          sales_stage: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: string | null
          city?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          est_value_cents?: number
          id?: string
          last_contacted_at?: string | null
          listing_status?: string | null
          next_followup_at?: string | null
          notes?: string | null
          org_type?: string
          organization: string
          payment_status?: string | null
          phone?: string | null
          related_business_id?: string | null
          related_deal_id?: string | null
          related_event_id?: string | null
          related_ids?: Json | null
          related_job_id?: string | null
          sales_stage?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          assigned_to?: string | null
          category?: string | null
          city?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          est_value_cents?: number
          id?: string
          last_contacted_at?: string | null
          listing_status?: string | null
          next_followup_at?: string | null
          notes?: string | null
          org_type?: string
          organization?: string
          payment_status?: string | null
          phone?: string | null
          related_business_id?: string | null
          related_deal_id?: string | null
          related_event_id?: string | null
          related_ids?: Json | null
          related_job_id?: string | null
          sales_stage?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      cuisine_types: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      deal_business_settings: {
        Row: {
          business_id: string
          created_at: string
          internal_activation_status: string | null
          notify_on_moderation: boolean
          onboarding_state: string
          redemption_instructions: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          internal_activation_status?: string | null
          notify_on_moderation?: boolean
          onboarding_state?: string
          redemption_instructions?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          internal_activation_status?: string | null
          notify_on_moderation?: boolean
          onboarding_state?: string
          redemption_instructions?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_business_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "deal_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "deal_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_claims: {
        Row: {
          business_id: string | null
          claim_code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          redeemed_at: string | null
          status: string
          user_id: string
          voucher_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          claim_code: string
          created_at?: string
          deal_id: string
          expires_at?: string | null
          id?: string
          redeemed_at?: string | null
          status?: string
          user_id: string
          voucher_id?: string | null
        }
        Update: {
          business_id?: string | null
          claim_code?: string
          created_at?: string
          deal_id?: string
          expires_at?: string | null
          id?: string
          redeemed_at?: string | null
          status?: string
          user_id?: string
          voucher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deal_claims_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_claims_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "deal_vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_events: {
        Row: {
          business_id: string | null
          category_slug: string | null
          city: string | null
          created_at: string
          deal_id: string | null
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["deal_event_type"]
          id: number
          is_owner_view: boolean
          is_staff_view: boolean
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          session_id: string | null
          state: string | null
          surface: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          created_at?: string
          deal_id?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["deal_event_type"]
          id?: never
          is_owner_view?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          created_at?: string
          deal_id?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type?: Database["public"]["Enums"]["deal_event_type"]
          id?: never
          is_owner_view?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "deal_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_active_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_public_v"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_moderation_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          deal_id: string
          id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          deal_id: string
          id?: string
          notes?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          deal_id?: string
          id?: string
          notes?: string | null
        }
        Relationships: []
      }
      deal_redemption_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          location: string | null
          notes: string | null
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          location?: string | null
          notes?: string | null
          voucher_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          location?: string | null
          notes?: string | null
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_redemption_logs_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "deal_vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_reports: {
        Row: {
          created_at: string
          deal_id: string
          details: string | null
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_id: string
          details?: string | null
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          deal_id?: string
          details?: string | null
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      deal_saves: {
        Row: {
          created_at: string
          deal_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deal_id?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      deal_vouchers: {
        Row: {
          code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          issued_at: string
          notes: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_location: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          deal_id: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          notes?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          redemption_location?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          deal_id?: string
          expires_at?: string | null
          id?: string
          issued_at?: string
          notes?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          redemption_location?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_vouchers_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_vouchers_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_active_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_vouchers_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_public_v"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          address: string | null
          archived_at: string | null
          business_id: string
          category_slug: string | null
          city: string | null
          claim_count: number
          click_count: number
          coupon_code: string | null
          created_at: string
          deal_type: Database["public"]["Enums"]["deal_type"]
          description: string | null
          discount_label: string | null
          discount_pct: number | null
          ends_at: string | null
          event_id: string | null
          expired_at: string | null
          featured_end_at: string | null
          featured_source: string | null
          featured_start_at: string | null
          fine_print: string | null
          id: string
          image: string | null
          image_path: string | null
          images: NonNullable<Json>
          is_featured: boolean
          is_sponsored: boolean
          latitude: number | null
          longitude: number | null
          neighborhood: string | null
          original_price_cents: number | null
          price_cents: number | null
          published_at: string | null
          quantity_claimed: number
          quantity_total: number | null
          reel_id: string | null
          rejection_reason: string | null
          revenue_share_pct: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          save_count: number
          search_vector: unknown
          short_description: string | null
          slug: string
          starts_at: string | null
          state: string | null
          status: Database["public"]["Enums"]["deal_status"]
          subcategory: string | null
          submitted_at: string | null
          submitter_id: string | null
          tags: string[]
          terms: string | null
          title: string
          updated_at: string
          video_url: string | null
          view_count: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archived_at?: string | null
          business_id: string
          category_slug?: string | null
          city?: string | null
          claim_count?: number
          click_count?: number
          coupon_code?: string | null
          created_at?: string
          deal_type?: Database["public"]["Enums"]["deal_type"]
          description?: string | null
          discount_label?: string | null
          discount_pct?: number | null
          ends_at?: string | null
          event_id?: string | null
          expired_at?: string | null
          featured_end_at?: string | null
          featured_source?: string | null
          featured_start_at?: string | null
          fine_print?: string | null
          id?: string
          image?: string | null
          image_path?: string | null
          images?: NonNullable<Json>
          is_featured?: boolean
          is_sponsored?: boolean
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string | null
          original_price_cents?: number | null
          price_cents?: number | null
          published_at?: string | null
          quantity_claimed?: number
          quantity_total?: number | null
          reel_id?: string | null
          rejection_reason?: string | null
          revenue_share_pct?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          save_count?: number
          search_vector?: never
          short_description?: string | null
          slug: string
          starts_at?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["deal_status"]
          subcategory?: string | null
          submitted_at?: string | null
          submitter_id?: string | null
          tags?: string[]
          terms?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
          view_count?: number
        }
        Update: {
          address?: string | null
          archived_at?: string | null
          business_id?: string
          category_slug?: string | null
          city?: string | null
          claim_count?: number
          click_count?: number
          coupon_code?: string | null
          created_at?: string
          deal_type?: Database["public"]["Enums"]["deal_type"]
          description?: string | null
          discount_label?: string | null
          discount_pct?: number | null
          ends_at?: string | null
          event_id?: string | null
          expired_at?: string | null
          featured_end_at?: string | null
          featured_source?: string | null
          featured_start_at?: string | null
          fine_print?: string | null
          id?: string
          image?: string | null
          image_path?: string | null
          images?: NonNullable<Json>
          is_featured?: boolean
          is_sponsored?: boolean
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string | null
          original_price_cents?: number | null
          price_cents?: number | null
          published_at?: string | null
          quantity_claimed?: number
          quantity_total?: number | null
          reel_id?: string | null
          rejection_reason?: string | null
          revenue_share_pct?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          save_count?: number
          search_vector?: never
          short_description?: string | null
          slug?: string
          starts_at?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["deal_status"]
          subcategory?: string | null
          submitted_at?: string | null
          submitter_id?: string | null
          tags?: string[]
          terms?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "deals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      deals_business_activation: {
        Row: {
          assigned_at: string | null
          assigned_to: string | null
          business_id: string
          created_at: string
          created_by: string | null
          first_contacted_at: string | null
          first_deal_active_at: string | null
          first_deal_approved_at: string | null
          first_deal_started_at: string | null
          first_deal_submitted_at: string | null
          first_identified_at: string
          id: string
          internal_note: string | null
          invitation_accepted_at: string | null
          invitation_sent_at: string | null
          last_contacted_at: string | null
          next_follow_up_at: string | null
          priority: number
          source: string | null
          stage: Database["public"]["Enums"]["deals_activation_stage"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_to?: string | null
          business_id: string
          created_at?: string
          created_by?: string | null
          first_contacted_at?: string | null
          first_deal_active_at?: string | null
          first_deal_approved_at?: string | null
          first_deal_started_at?: string | null
          first_deal_submitted_at?: string | null
          first_identified_at?: string
          id?: string
          internal_note?: string | null
          invitation_accepted_at?: string | null
          invitation_sent_at?: string | null
          last_contacted_at?: string | null
          next_follow_up_at?: string | null
          priority?: number
          source?: string | null
          stage?: Database["public"]["Enums"]["deals_activation_stage"]
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          assigned_to?: string | null
          business_id?: string
          created_at?: string
          created_by?: string | null
          first_contacted_at?: string | null
          first_deal_active_at?: string | null
          first_deal_approved_at?: string | null
          first_deal_started_at?: string | null
          first_deal_submitted_at?: string | null
          first_identified_at?: string
          id?: string
          internal_note?: string | null
          invitation_accepted_at?: string | null
          invitation_sent_at?: string | null
          last_contacted_at?: string | null
          next_follow_up_at?: string | null
          priority?: number
          source?: string | null
          stage?: Database["public"]["Enums"]["deals_activation_stage"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deals_business_activation_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      deals_business_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          activation_id: string | null
          business_id: string
          created_at: string
          delivery_state: string
          expires_at: string
          id: string
          invited_by: string
          note: string | null
          recipient_email: string | null
          recipient_name: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: Database["public"]["Enums"]["deals_invitation_status"]
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          activation_id?: string | null
          business_id: string
          created_at?: string
          delivery_state?: string
          expires_at: string
          id?: string
          invited_by: string
          note?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database["public"]["Enums"]["deals_invitation_status"]
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          activation_id?: string | null
          business_id?: string
          created_at?: string
          delivery_state?: string
          expires_at?: string
          id?: string
          invited_by?: string
          note?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database["public"]["Enums"]["deals_invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deals_business_invitations_activation_id_fkey"
            columns: ["activation_id"]
            isOneToOne: false
            referencedRelation: "deals_business_activation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_business_invitations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      deals_launch_settings: {
        Row: {
          created_at: string
          email_delivery_enabled: boolean
          follow_up_stale_days: number
          id: boolean
          invitation_ttl_days: number
          launch_stage: Database["public"]["Enums"]["deals_launch_stage"]
          max_single_business_share: number
          pilot_categories: string[]
          pilot_cities: string[]
          target_active_businesses: number
          target_active_deals: number
          target_categories: number
          target_cities: number
          target_image_coverage: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_delivery_enabled?: boolean
          follow_up_stale_days?: number
          id?: boolean
          invitation_ttl_days?: number
          launch_stage?: Database["public"]["Enums"]["deals_launch_stage"]
          max_single_business_share?: number
          pilot_categories?: string[]
          pilot_cities?: string[]
          target_active_businesses?: number
          target_active_deals?: number
          target_categories?: number
          target_cities?: number
          target_image_coverage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          email_delivery_enabled?: boolean
          follow_up_stale_days?: number
          id?: boolean
          invitation_ttl_days?: number
          launch_stage?: Database["public"]["Enums"]["deals_launch_stage"]
          max_single_business_share?: number
          pilot_categories?: string[]
          pilot_cities?: string[]
          target_active_businesses?: number
          target_active_deals?: number
          target_categories?: number
          target_cities?: number
          target_image_coverage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      deals_outreach_log: {
        Row: {
          activation_id: string | null
          actor_id: string
          business_id: string
          channel: Database["public"]["Enums"]["deals_outreach_channel"]
          created_at: string
          id: string
          next_follow_up_at: string | null
          note: string | null
          occurred_at: string
          outcome: Database["public"]["Enums"]["deals_outreach_outcome"]
        }
        ComputedFields: never
        Insert: {
          activation_id?: string | null
          actor_id: string
          business_id: string
          channel: Database["public"]["Enums"]["deals_outreach_channel"]
          created_at?: string
          id?: string
          next_follow_up_at?: string | null
          note?: string | null
          occurred_at?: string
          outcome: Database["public"]["Enums"]["deals_outreach_outcome"]
        }
        Update: {
          activation_id?: string | null
          actor_id?: string
          business_id?: string
          channel?: Database["public"]["Enums"]["deals_outreach_channel"]
          created_at?: string
          id?: string
          next_follow_up_at?: string | null
          note?: string | null
          occurred_at?: string
          outcome?: Database["public"]["Enums"]["deals_outreach_outcome"]
        }
        Relationships: [
          {
            foreignKeyName: "deals_outreach_log_activation_id_fkey"
            columns: ["activation_id"]
            isOneToOne: false
            referencedRelation: "deals_business_activation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_outreach_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_billing_prices: {
        Row: {
          active: boolean
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          created_at: string
          currency: string
          environment: Database["public"]["Enums"]["billing_environment"]
          id: string
          notes: string | null
          plan_code: string
          provider: string
          provider_price_id: string | null
          provider_product_id: string | null
          purchasable: boolean
          unit_amount_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          created_at?: string
          currency?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          id?: string
          notes?: string | null
          plan_code: string
          provider?: string
          provider_price_id?: string | null
          provider_product_id?: string | null
          purchasable?: boolean
          unit_amount_cents: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          created_at?: string
          currency?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          id?: string
          notes?: string | null
          plan_code?: string
          provider?: string
          provider_price_id?: string | null
          provider_product_id?: string | null
          purchasable?: boolean
          unit_amount_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_billing_prices_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "directory_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      directory_checkout_sessions: {
        Row: {
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          business_id: string
          created_at: string
          environment: Database["public"]["Enums"]["billing_environment"]
          expires_at: string
          id: string
          plan_code: string
          provider: string
          provider_customer_id: string | null
          provider_expires_at: string | null
          provider_price_id: string
          provider_session_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          business_id: string
          created_at?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          expires_at?: string
          id?: string
          plan_code: string
          provider?: string
          provider_customer_id?: string | null
          provider_expires_at?: string | null
          provider_price_id: string
          provider_session_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          business_id?: string
          created_at?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          expires_at?: string
          id?: string
          plan_code?: string
          provider?: string
          provider_customer_id?: string | null
          provider_expires_at?: string | null
          provider_price_id?: string
          provider_session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_checkout_sessions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_commercial_markets: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          active: boolean
          city_id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          active?: boolean
          city_id: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          active?: boolean
          city_id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_commercial_markets_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: true
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_events: {
        Row: {
          business_id: string | null
          category: string | null
          city: string | null
          created_at: string
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["directory_event_type"]
          id: number
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          session_id: string
          state: string | null
          surface: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["directory_event_type"]
          id?: never
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id: string
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          business_id?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type?: Database["public"]["Enums"]["directory_event_type"]
          id?: never
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_features: {
        Row: {
          created_at: string
          default_value: NonNullable<Json>
          description: string | null
          feature_group: string
          is_active: boolean
          key: string
          label: string
          sort_order: number
          updated_at: string
          value_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_value?: NonNullable<Json>
          description?: string | null
          feature_group?: string
          is_active?: boolean
          key: string
          label: string
          sort_order?: number
          updated_at?: string
          value_type?: string
        }
        Update: {
          created_at?: string
          default_value?: NonNullable<Json>
          description?: string | null
          feature_group?: string
          is_active?: boolean
          key?: string
          label?: string
          sort_order?: number
          updated_at?: string
          value_type?: string
        }
        Relationships: []
      }
      directory_launch_baseline: {
        Row: {
          captured_at: string
          captured_by: string | null
          id: string
          label: string
          metrics: NonNullable<Json>
          window_days: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          captured_by?: string | null
          id?: string
          label?: string
          metrics: NonNullable<Json>
          window_days?: number
        }
        Update: {
          captured_at?: string
          captured_by?: string | null
          id?: string
          label?: string
          metrics?: NonNullable<Json>
          window_days?: number
        }
        Relationships: []
      }
      directory_launch_checklist: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_by_name: string | null
          category: string
          detail: string | null
          key: string
          notes: string | null
          required: boolean
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_by_name?: string | null
          category: string
          detail?: string | null
          key: string
          notes?: string | null
          required?: boolean
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_by_name?: string | null
          category?: string
          detail?: string | null
          key?: string
          notes?: string | null
          required?: boolean
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      directory_launch_settings: {
        Row: {
          commercial_pause: boolean
          featured_checkout_enabled: boolean
          id: boolean
          live_billing_enabled: boolean
          notes: string | null
          pause_reason: string | null
          premium_checkout_enabled: boolean
          soft_launch_only: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          commercial_pause?: boolean
          featured_checkout_enabled?: boolean
          id?: boolean
          live_billing_enabled?: boolean
          notes?: string | null
          pause_reason?: string | null
          premium_checkout_enabled?: boolean
          soft_launch_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          commercial_pause?: boolean
          featured_checkout_enabled?: boolean
          id?: boolean
          live_billing_enabled?: boolean
          notes?: string | null
          pause_reason?: string | null
          premium_checkout_enabled?: boolean
          soft_launch_only?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      directory_launch_targets: {
        Row: {
          category: string
          key: string
          label: string
          notes: string | null
          period_days: number
          target_value: number
          unit: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          key: string
          label: string
          notes?: string | null
          period_days?: number
          target_value?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          key?: string
          label?: string
          notes?: string | null
          period_days?: number
          target_value?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      directory_offers: {
        Row: {
          active: boolean
          amount_cents: number
          billing_interval:
            | Database["public"]["Enums"]["billing_interval"]
            | null
          campaign_days: number | null
          code: string
          created_at: string
          currency: string
          description: string | null
          display_name: string
          environment: Database["public"]["Enums"]["billing_environment"]
          intro_amount_cents: number | null
          intro_periods: number | null
          notes: string | null
          offer_kind: string
          plan_code: string
          provider_price_id: string | null
          purchasable: boolean
          requires_founding: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_cents: number
          billing_interval?:
            | Database["public"]["Enums"]["billing_interval"]
            | null
          campaign_days?: number | null
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          display_name: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          intro_amount_cents?: number | null
          intro_periods?: number | null
          notes?: string | null
          offer_kind?: string
          plan_code: string
          provider_price_id?: string | null
          purchasable?: boolean
          requires_founding?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_cents?: number
          billing_interval?:
            | Database["public"]["Enums"]["billing_interval"]
            | null
          campaign_days?: number | null
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          display_name?: string
          environment?: Database["public"]["Enums"]["billing_environment"]
          intro_amount_cents?: number | null
          intro_periods?: number | null
          notes?: string | null
          offer_kind?: string
          plan_code?: string
          provider_price_id?: string | null
          purchasable?: boolean
          requires_founding?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_offers_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "directory_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      directory_opportunities: {
        Row: {
          assigned_to: string | null
          business_id: string
          created_at: string
          last_contact_at: string | null
          next_follow_up_at: string | null
          score_snapshot: number | null
          snapshot_at: string | null
          status: string
          tier_snapshot: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id: string
          created_at?: string
          last_contact_at?: string | null
          next_follow_up_at?: string | null
          score_snapshot?: number | null
          snapshot_at?: string | null
          status?: string
          tier_snapshot?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          assigned_to?: string | null
          business_id?: string
          created_at?: string
          last_contact_at?: string | null
          next_follow_up_at?: string | null
          score_snapshot?: number | null
          snapshot_at?: string | null
          status?: string
          tier_snapshot?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_opportunities_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_opportunity_activities: {
        Row: {
          actor_id: string | null
          business_id: string
          contacted_at: string | null
          created_at: string
          follow_up_at: string | null
          id: string
          kind: string
          note: string | null
          outcome: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          business_id: string
          contacted_at?: string | null
          created_at?: string
          follow_up_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          outcome?: string | null
        }
        Update: {
          actor_id?: string | null
          business_id?: string
          contacted_at?: string | null
          created_at?: string
          follow_up_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_opportunity_activities_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_plan_features: {
        Row: {
          created_at: string
          feature_key: string
          plan_code: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_key: string
          plan_code: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          feature_key?: string
          plan_code?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "directory_plan_features_feature_key_fkey"
            columns: ["feature_key"]
            isOneToOne: false
            referencedRelation: "directory_features"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "directory_plan_features_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "directory_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      directory_plans: {
        Row: {
          annual_price_cents: number | null
          code: string
          created_at: string
          currency: string
          description: string | null
          is_active: boolean
          is_default: boolean
          is_legacy: boolean
          monthly_price_cents: number | null
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_price_cents?: number | null
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          is_active?: boolean
          is_default?: boolean
          is_legacy?: boolean
          monthly_price_cents?: number | null
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          annual_price_cents?: number | null
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          is_active?: boolean
          is_default?: boolean
          is_legacy?: boolean
          monthly_price_cents?: number | null
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      directory_subscriptions: {
        Row: {
          billing_customer_id: string | null
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          billing_status: Database["public"]["Enums"]["billing_state"]
          business_id: string
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          ended_at: string | null
          environment: Database["public"]["Enums"]["billing_environment"]
          grace_until: string | null
          id: string
          last_payment_error: string | null
          latest_invoice_id: string | null
          payer_user_id: string | null
          plan_code: string
          provider: string
          provider_customer_id: string | null
          provider_price_id: string | null
          provider_subscription_id: string | null
          state_synced_at: string
          trial_end: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_customer_id?: string | null
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          billing_status?: Database["public"]["Enums"]["billing_state"]
          business_id: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          environment?: Database["public"]["Enums"]["billing_environment"]
          grace_until?: string | null
          id?: string
          last_payment_error?: string | null
          latest_invoice_id?: string | null
          payer_user_id?: string | null
          plan_code: string
          provider?: string
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_subscription_id?: string | null
          state_synced_at?: string
          trial_end?: string | null
          updated_at?: string
        }
        Update: {
          billing_customer_id?: string | null
          billing_interval?: Database["public"]["Enums"]["billing_interval"]
          billing_status?: Database["public"]["Enums"]["billing_state"]
          business_id?: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          environment?: Database["public"]["Enums"]["billing_environment"]
          grace_until?: string | null
          id?: string
          last_payment_error?: string | null
          latest_invoice_id?: string | null
          payer_user_id?: string | null
          plan_code?: string
          provider?: string
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_subscription_id?: string | null
          state_synced_at?: string
          trial_end?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_subscriptions_billing_customer_id_fkey"
            columns: ["billing_customer_id"]
            isOneToOne: false
            referencedRelation: "billing_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "directory_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      directory_support_tickets: {
        Row: {
          assigned_to: string | null
          business_id: string | null
          created_at: string
          created_by: string | null
          detail: string | null
          id: string
          kind: string
          priority: string
          requester_user_id: string | null
          resolution: string | null
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          kind: string
          priority?: string
          requester_user_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_id?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          kind?: string
          priority?: string
          requester_user_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_support_tickets_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_canary_expectations_v1: {
        Row: {
          accepted_at: string | null
          envelope: NonNullable<Json>
          event_key: string
          identity_class: string
          run_id: string
          verified_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          envelope: NonNullable<Json>
          event_key: string
          identity_class: string
          run_id: string
          verified_user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          envelope?: NonNullable<Json>
          event_key?: string
          identity_class?: string
          run_id?: string
          verified_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_canary_expectations_v1_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "discovery_canary_runs_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_canary_runner_v1: {
        Row: {
          disabled_at: string | null
          enabled: boolean
          id: boolean
          prepared: boolean
          run_id: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          disabled_at?: string | null
          enabled?: boolean
          id?: boolean
          prepared?: boolean
          run_id?: string | null
          used_at?: string | null
        }
        Update: {
          disabled_at?: string | null
          enabled?: boolean
          id?: boolean
          prepared?: boolean
          run_id?: string | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_canary_runner_v1_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "discovery_canary_runs_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_canary_runner_v2: {
        Row: {
          disabled_at: string | null
          enabled: boolean
          id: boolean
          prepared: boolean
          run_id: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          disabled_at?: string | null
          enabled?: boolean
          id?: boolean
          prepared?: boolean
          run_id?: string | null
          used_at?: string | null
        }
        Update: {
          disabled_at?: string | null
          enabled?: boolean
          id?: boolean
          prepared?: boolean
          run_id?: string | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_canary_runner_v2_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "discovery_canary_runs_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_canary_runs_v1: {
        Row: {
          accepted_count: number
          closed_at: string | null
          created_at: string
          expires_at: string
          id: string
          max_accepted: number
          origin_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_count?: number
          closed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          max_accepted?: number
          origin_id: string
          status?: string
        }
        Update: {
          accepted_count?: number
          closed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          max_accepted?: number
          origin_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_canary_runs_v1_origin_id_fkey"
            columns: ["origin_id"]
            isOneToOne: false
            referencedRelation: "discovery_ingestion_origins_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_events_v1: {
        Row: {
          canary_run_id: string | null
          client_ts: string | null
          entity_id: string
          environment: string
          event_key: string
          event_name: string
          is_sponsored: boolean
          location_scope: string
          module: string
          provenance_origin_id: string | null
          query_len_bucket: string
          query_present: boolean
          ranking_policy_version: string | null
          received_at: string
          request_id: string | null
          schema_version: number
          session_id: string
          slot: number
          surface: string
          traffic_class: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          canary_run_id?: string | null
          client_ts?: string | null
          entity_id: string
          environment: string
          event_key: string
          event_name: string
          is_sponsored?: boolean
          location_scope?: string
          module: string
          provenance_origin_id?: string | null
          query_len_bucket?: string
          query_present?: boolean
          ranking_policy_version?: string | null
          received_at?: string
          request_id?: string | null
          schema_version?: number
          session_id: string
          slot: number
          surface: string
          traffic_class: string
          user_id?: string | null
        }
        Update: {
          canary_run_id?: string | null
          client_ts?: string | null
          entity_id?: string
          environment?: string
          event_key?: string
          event_name?: string
          is_sponsored?: boolean
          location_scope?: string
          module?: string
          provenance_origin_id?: string | null
          query_len_bucket?: string
          query_present?: boolean
          ranking_policy_version?: string | null
          received_at?: string
          request_id?: string | null
          schema_version?: number
          session_id?: string
          slot?: number
          surface?: string
          traffic_class?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discovery_events_v1_canary_run_id_fkey"
            columns: ["canary_run_id"]
            isOneToOne: false
            referencedRelation: "discovery_canary_runs_v1"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_events_v1_provenance_origin_id_fkey"
            columns: ["provenance_origin_id"]
            isOneToOne: false
            referencedRelation: "discovery_ingestion_origins_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_ingestion_origins_v1: {
        Row: {
          canary_expires_at: string | null
          canary_run_id: string | null
          collection_allowed: boolean
          enabled: boolean
          environment: string
          id: string
          origin: string
        }
        ComputedFields: never
        Insert: {
          canary_expires_at?: string | null
          canary_run_id?: string | null
          collection_allowed?: boolean
          enabled?: boolean
          environment: string
          id: string
          origin: string
        }
        Update: {
          canary_expires_at?: string | null
          canary_run_id?: string | null
          collection_allowed?: boolean
          enabled?: boolean
          environment?: string
          id?: string
          origin?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_ingestion_origins_v1_canary_run_id_fkey"
            columns: ["canary_run_id"]
            isOneToOne: false
            referencedRelation: "discovery_canary_runs_v1"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      employer_messages: {
        Row: {
          application_id: string
          body: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          body: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          application_id?: string
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: []
      }
      employers: {
        Row: {
          about: string | null
          active_package: Database["public"]["Enums"]["job_package_kind"] | null
          business_id: string | null
          created_at: string
          email: string | null
          founding_pilot: boolean
          founding_pilot_at: string | null
          id: string
          is_test: boolean
          logo: string | null
          name: string
          owner_id: string | null
          phone: string | null
          plan: string
          slug: string
          updated_at: string
          verified: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          active_package?:
            | Database["public"]["Enums"]["job_package_kind"]
            | null
          business_id?: string | null
          created_at?: string
          email?: string | null
          founding_pilot?: boolean
          founding_pilot_at?: string | null
          id?: string
          is_test?: boolean
          logo?: string | null
          name: string
          owner_id?: string | null
          phone?: string | null
          plan?: string
          slug: string
          updated_at?: string
          verified?: boolean
          website?: string | null
        }
        Update: {
          about?: string | null
          active_package?:
            | Database["public"]["Enums"]["job_package_kind"]
            | null
          business_id?: string | null
          created_at?: string
          email?: string | null
          founding_pilot?: boolean
          founding_pilot_at?: string | null
          id?: string
          is_test?: boolean
          logo?: string | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          plan?: string
          slug?: string
          updated_at?: string
          verified?: boolean
          website?: string | null
        }
        Relationships: []
      }
      entities: {
        Row: {
          created_at: string
          display_name: string
          id: string
          lifecycle: string
          migration_state: string
          ownership_version: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          lifecycle?: string
          migration_state?: string
          ownership_version?: number
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          lifecycle?: string
          migration_state?: string
          ownership_version?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      entity_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          assignment_ends_at: string | null
          assignment_starts_at: string | null
          created_at: string
          entity_id: string
          event_id: string | null
          expires_at: string
          facet_id: string
          facet_kind: string
          id: string
          issuer_user_id: string
          recipient_email: string
          revoked_at: string | null
          revoked_reason: string | null
          role_template: string
          state: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          assignment_ends_at?: string | null
          assignment_starts_at?: string | null
          created_at?: string
          entity_id: string
          event_id?: string | null
          expires_at?: string
          facet_id: string
          facet_kind: string
          id?: string
          issuer_user_id: string
          recipient_email: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role_template: string
          state?: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          assignment_ends_at?: string | null
          assignment_starts_at?: string | null
          created_at?: string
          entity_id?: string
          event_id?: string | null
          expires_at?: string
          facet_id?: string
          facet_kind?: string
          id?: string
          issuer_user_id?: string
          recipient_email?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role_template?: string
          state?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_invitations_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_invitations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_mapping_exceptions: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          facet_id: string
          facet_kind: string
          id: string
          reason: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          facet_id: string
          facet_kind: string
          id?: string
          reason: string
          resolved_at?: string | null
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          facet_id?: string
          facet_kind?: string
          id?: string
          reason?: string
          resolved_at?: string | null
        }
        Relationships: []
      }
      entity_mapping_journal: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          facet_id: string
          facet_kind: string
          id: number
          new_user_id: string | null
          previous_user_id: string | null
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          facet_id: string
          facet_kind: string
          id?: number
          new_user_id?: string | null
          previous_user_id?: string | null
          transaction_id?: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          facet_id?: string
          facet_kind?: string
          id?: number
          new_user_id?: string | null
          previous_user_id?: string | null
          transaction_id?: number
        }
        Relationships: []
      }
      entity_member_grants: {
        Row: {
          binding_id: string | null
          capability: string
          created_at: string
          facet_id: string
          facet_kind: string
          id: string
          member_id: string
          revoked_at: string | null
          source_kind: string
          state: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          binding_id?: string | null
          capability: string
          created_at?: string
          facet_id: string
          facet_kind: string
          id?: string
          member_id: string
          revoked_at?: string | null
          source_kind: string
          state?: string
          valid_until?: string | null
        }
        Update: {
          binding_id?: string | null
          capability?: string
          created_at?: string
          facet_id?: string
          facet_kind?: string
          id?: string
          member_id?: string
          revoked_at?: string | null
          source_kind?: string
          state?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_member_grants_binding_id_fkey"
            columns: ["binding_id"]
            isOneToOne: false
            referencedRelation: "entity_member_role_bindings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_member_grants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "entity_members"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_member_role_bindings: {
        Row: {
          created_at: string
          entity_id: string
          facet_id: string
          facet_kind: string
          granted_by: string | null
          id: string
          member_id: string
          revoked_at: string | null
          revoked_reason: string | null
          role_template: string
          source_kind: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          facet_id: string
          facet_kind: string
          granted_by?: string | null
          id?: string
          member_id: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role_template: string
          source_kind: string
          state?: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          facet_id?: string
          facet_kind?: string
          granted_by?: string | null
          id?: string
          member_id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role_template?: string
          source_kind?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_member_role_bindings_member_id_entity_id_fkey"
            columns: ["member_id", "entity_id"]
            isOneToOne: false
            referencedRelation: "entity_members"
            referencedColumns: ["id", "entity_id"]
          },
        ]
      }
      entity_members: {
        Row: {
          created_at: string
          entity_id: string
          id: string
          revoked_at: string | null
          revoked_reason: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          state?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_members_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      event_assignments: {
        Row: {
          capability: string
          created_at: string
          created_by: string | null
          event_id: string
          expires_at: string
          id: string
          invitation_id: string | null
          revoked_at: string | null
          user_id: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          capability: string
          created_at?: string
          created_by?: string | null
          event_id: string
          expires_at: string
          id?: string
          invitation_id?: string | null
          revoked_at?: string | null
          user_id: string
          valid_from?: string
        }
        Update: {
          capability?: string
          created_at?: string
          created_by?: string | null
          event_id?: string
          expires_at?: string
          id?: string
          invitation_id?: string | null
          revoked_at?: string | null
          user_id?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      event_attendee_responses: {
        Row: {
          answer: Json | null
          created_at: string
          id: string
          question_key: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: Json | null
          created_at?: string
          id?: string
          question_key: string
          ticket_id: string
        }
        Update: {
          answer?: Json | null
          created_at?: string
          id?: string
          question_key?: string
          ticket_id?: string
        }
        Relationships: []
      }
      event_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      event_discovery_events: {
        Row: {
          category: Database["public"]["Enums"]["event_category"] | null
          city: string | null
          created_at: string
          date_window: string | null
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_id: string | null
          event_type: Database["public"]["Enums"]["event_discovery_event_type"]
          id: number
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          organizer_id: string | null
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          session_id: string
          sort: string | null
          state: string | null
          surface: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["event_category"] | null
          city?: string | null
          created_at?: string
          date_window?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_id?: string | null
          event_type: Database["public"]["Enums"]["event_discovery_event_type"]
          id?: never
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          organizer_id?: string | null
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id: string
          sort?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          category?: Database["public"]["Enums"]["event_category"] | null
          city?: string | null
          created_at?: string
          date_window?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_id?: string | null
          event_type?: Database["public"]["Enums"]["event_discovery_event_type"]
          id?: never
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          organizer_id?: string | null
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string
          sort?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: []
      }
      event_email_log: {
        Row: {
          created_at: string
          error: string | null
          event_id: string | null
          id: string
          order_id: string | null
          recipient: string
          scheduled_for: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_log_status"]
          template: string
          ticket_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          order_id?: string | null
          recipient: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_log_status"]
          template: string
          ticket_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          order_id?: string | null
          recipient?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_log_status"]
          template?: string
          ticket_id?: string | null
        }
        Relationships: []
      }
      event_imports: {
        Row: {
          created_at: string
          daily_limit: number
          error: string | null
          id: string
          imported_count: number
          payload: Json | null
          source: Database["public"]["Enums"]["event_import_source"]
          status: Database["public"]["Enums"]["event_import_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit?: number
          error?: string | null
          id?: string
          imported_count?: number
          payload?: Json | null
          source: Database["public"]["Enums"]["event_import_source"]
          status?: Database["public"]["Enums"]["event_import_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          daily_limit?: number
          error?: string | null
          id?: string
          imported_count?: number
          payload?: Json | null
          source?: Database["public"]["Enums"]["event_import_source"]
          status?: Database["public"]["Enums"]["event_import_status"]
          user_id?: string
        }
        Relationships: []
      }
      event_moderation_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          event_id: string
          id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          event_id: string
          id?: string
          notes?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          event_id?: string
          id?: string
          notes?: string | null
        }
        Relationships: []
      }
      event_notifications: {
        Row: {
          attempts: number
          created_at: string
          event_id: string | null
          id: string
          invitation_id: string | null
          kind: string
          last_attempt_at: string | null
          last_error: string | null
          organizer_id: string | null
          payload: NonNullable<Json>
          recipient: string
          sent_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_id?: string | null
          id?: string
          invitation_id?: string | null
          kind: string
          last_attempt_at?: string | null
          last_error?: string | null
          organizer_id?: string | null
          payload?: NonNullable<Json>
          recipient: string
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_id?: string | null
          id?: string
          invitation_id?: string | null
          kind?: string
          last_attempt_at?: string | null
          last_error?: string | null
          organizer_id?: string | null
          payload?: NonNullable<Json>
          recipient?: string
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_notifications_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "event_organizer_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_notifications_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "event_organizers"
            referencedColumns: ["id"]
          },
        ]
      }
      event_orders: {
        Row: {
          buyer_email: string
          buyer_name: string
          buyer_phone: string | null
          buyer_user_id: string | null
          created_at: string
          currency: string
          discount_cents: number
          event_id: string
          fees_cents: number
          id: string
          notes: string | null
          payment_provider: Database["public"]["Enums"]["event_payment_provider"]
          payment_status: Database["public"]["Enums"]["event_payment_status"]
          promo_code_id: string | null
          provider_payment_id: string | null
          provider_session_id: string | null
          subtotal_cents: number
          total_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_email: string
          buyer_name: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          created_at?: string
          currency?: string
          discount_cents?: number
          event_id: string
          fees_cents?: number
          id?: string
          notes?: string | null
          payment_provider?: Database["public"]["Enums"]["event_payment_provider"]
          payment_status?: Database["public"]["Enums"]["event_payment_status"]
          promo_code_id?: string | null
          provider_payment_id?: string | null
          provider_session_id?: string | null
          subtotal_cents?: number
          total_cents?: number
          updated_at?: string
        }
        Update: {
          buyer_email?: string
          buyer_name?: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          created_at?: string
          currency?: string
          discount_cents?: number
          event_id?: string
          fees_cents?: number
          id?: string
          notes?: string | null
          payment_provider?: Database["public"]["Enums"]["event_payment_provider"]
          payment_status?: Database["public"]["Enums"]["event_payment_status"]
          promo_code_id?: string | null
          provider_payment_id?: string | null
          provider_session_id?: string | null
          subtotal_cents?: number
          total_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_organizer_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          category: Database["public"]["Enums"]["event_category"] | null
          city: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          note: string | null
          opened_at: string | null
          organizer_id: string | null
          organizer_name: string
          state: string | null
          status: Database["public"]["Enums"]["event_invitation_status"]
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          category?: Database["public"]["Enums"]["event_category"] | null
          city?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          note?: string | null
          opened_at?: string | null
          organizer_id?: string | null
          organizer_name: string
          state?: string | null
          status?: Database["public"]["Enums"]["event_invitation_status"]
          token?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          category?: Database["public"]["Enums"]["event_category"] | null
          city?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          note?: string | null
          opened_at?: string | null
          organizer_id?: string | null
          organizer_name?: string
          state?: string | null
          status?: Database["public"]["Enums"]["event_invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_organizer_invitations_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "event_organizers"
            referencedColumns: ["id"]
          },
        ]
      }
      event_organizers: {
        Row: {
          activated_at: string | null
          avatar_url: string | null
          bio: string | null
          business_id: string | null
          created_at: string
          email: string | null
          entity_id: string | null
          id: string
          invited_by: string | null
          is_active: boolean
          name: string
          phone: string | null
          slug: string
          social_links: NonNullable<Json>
          updated_at: string
          user_id: string | null
          verification_note: string | null
          verification_state: Database["public"]["Enums"]["organizer_verification_state"]
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          business_id?: string | null
          created_at?: string
          email?: string | null
          entity_id?: string | null
          id?: string
          invited_by?: string | null
          is_active?: boolean
          name: string
          phone?: string | null
          slug: string
          social_links?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
          verification_note?: string | null
          verification_state?: Database["public"]["Enums"]["organizer_verification_state"]
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Update: {
          activated_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          business_id?: string | null
          created_at?: string
          email?: string | null
          entity_id?: string | null
          id?: string
          invited_by?: string | null
          is_active?: boolean
          name?: string
          phone?: string | null
          slug?: string
          social_links?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
          verification_note?: string | null
          verification_state?: Database["public"]["Enums"]["organizer_verification_state"]
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_organizers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_organizers_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
      event_promo_codes: {
        Row: {
          amount: number
          code: string
          created_at: string
          event_id: string
          expires_at: string | null
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["promo_code_kind"]
          max_uses: number | null
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          code: string
          created_at?: string
          event_id: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["promo_code_kind"]
          max_uses?: number | null
          uses_count?: number
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          event_id?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["promo_code_kind"]
          max_uses?: number | null
          uses_count?: number
        }
        Relationships: []
      }
      event_promotion_interest: {
        Row: {
          contact_email: string | null
          created_at: string
          event_id: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          notes: string | null
          organizer_id: string | null
          package_interest: string | null
          requested_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          created_at?: string
          event_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          notes?: string | null
          organizer_id?: string | null
          package_interest?: string | null
          requested_by: string
          status?: string
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          event_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          notes?: string | null
          organizer_id?: string | null
          package_interest?: string | null
          requested_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_promotion_interest_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_promotion_interest_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "event_organizers"
            referencedColumns: ["id"]
          },
        ]
      }
      event_reports: {
        Row: {
          created_at: string
          details: string | null
          event_id: string
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          event_id: string
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          event_id?: string
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      event_revenue_splits: {
        Row: {
          created_at: string
          event_id: string
          id: string
          notes: string | null
          organizer_payout_pct: number
          payout_method: string
          payout_status: Database["public"]["Enums"]["payout_status"]
          platform_fee_pct: number
          settlement_report_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          notes?: string | null
          organizer_payout_pct?: number
          payout_method?: string
          payout_status?: Database["public"]["Enums"]["payout_status"]
          platform_fee_pct?: number
          settlement_report_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          notes?: string | null
          organizer_payout_pct?: number
          payout_method?: string
          payout_status?: Database["public"]["Enums"]["payout_status"]
          platform_fee_pct?: number
          settlement_report_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      event_series: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          organizer_id: string | null
          recurrence_rule: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          organizer_id?: string | null
          recurrence_rule?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          organizer_id?: string | null
          recurrence_rule?: string | null
        }
        Relationships: []
      }
      event_ticket_tiers: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          event_id: string
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["ticket_tier_kind"]
          name: string
          per_order_max: number
          per_order_min: number
          price_cents: number
          quantity_sold: number
          quantity_total: number | null
          sales_end_at: string | null
          sales_start_at: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          event_id: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["ticket_tier_kind"]
          name: string
          per_order_max?: number
          per_order_min?: number
          price_cents?: number
          quantity_sold?: number
          quantity_total?: number | null
          sales_end_at?: string | null
          sales_start_at?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          event_id?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["ticket_tier_kind"]
          name?: string
          per_order_max?: number
          per_order_min?: number
          price_cents?: number
          quantity_sold?: number
          quantity_total?: number | null
          sales_end_at?: string | null
          sales_start_at?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_tickets: {
        Row: {
          attendee_email: string | null
          attendee_name: string | null
          check_in_status: Database["public"]["Enums"]["ticket_checkin_status"]
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          event_id: string
          id: string
          order_id: string
          ticket_code: string
          tier_id: string
        }
        ComputedFields: never
        Insert: {
          attendee_email?: string | null
          attendee_name?: string | null
          check_in_status?: Database["public"]["Enums"]["ticket_checkin_status"]
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          event_id: string
          id?: string
          order_id: string
          ticket_code: string
          tier_id: string
        }
        Update: {
          attendee_email?: string | null
          attendee_name?: string | null
          check_in_status?: Database["public"]["Enums"]["ticket_checkin_status"]
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          event_id?: string
          id?: string
          order_id?: string
          ticket_code?: string
          tier_id?: string
        }
        Relationships: []
      }
      event_venues: {
        Row: {
          address: string | null
          capacity: number | null
          city: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          email: string | null
          gallery: NonNullable<Json>
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          owner_id: string | null
          phone: string | null
          slug: string
          state: string | null
          updated_at: string
          website: string | null
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          capacity?: number | null
          city?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          gallery?: NonNullable<Json>
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          owner_id?: string | null
          phone?: string | null
          slug: string
          state?: string | null
          updated_at?: string
          website?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          capacity?: number | null
          city?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          gallery?: NonNullable<Json>
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          slug?: string
          state?: string | null
          updated_at?: string
          website?: string | null
          zip?: string | null
        }
        Relationships: []
      }
      events: {
        Row: {
          address: string | null
          business_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          capacity: number | null
          category: Database["public"]["Enums"]["event_category"]
          city: string | null
          correction_notes: string | null
          cover_image: string | null
          created_at: string
          created_by_staff: string | null
          custom_questions: NonNullable<Json>
          description: string | null
          description_long: string | null
          duplicate_checked_at: string | null
          duplicate_of: string | null
          ends_at: string | null
          external_url: string | null
          featured_by: string | null
          featured_from: string | null
          featured_note: string | null
          featured_until: string | null
          gallery: NonNullable<Json>
          id: string
          is_featured: boolean
          is_free: boolean
          is_hybrid: boolean
          is_recurring: boolean
          is_sponsored: boolean
          is_test: boolean
          is_virtual: boolean
          latitude: number | null
          location: string | null
          longitude: number | null
          moderation_status: string
          no_commission_badge: boolean
          organizer_confirmed_at: string | null
          organizer_id: string | null
          price_from_cents: number | null
          price_to_cents: number | null
          publish_at: string | null
          recurrence_rule: string | null
          registration_required: boolean
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          series_id: string | null
          slug: string
          sort_weight: number
          source: Database["public"]["Enums"]["event_source"]
          sponsor_label: string | null
          starts_at: string
          state: string | null
          status: Database["public"]["Enums"]["content_status"]
          submitted_at: string | null
          submitter_id: string | null
          tags: string[]
          timezone: string
          title: string
          updated_at: string
          venue_id: string | null
          view_count: number
          virtual_url: string | null
          waiver_text: string | null
          zip: string | null
          events_validate_for_review: string | null
        }
        ComputedFields: "events_validate_for_review"
        Insert: {
          address?: string | null
          business_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          capacity?: number | null
          category?: Database["public"]["Enums"]["event_category"]
          city?: string | null
          correction_notes?: string | null
          cover_image?: string | null
          created_at?: string
          created_by_staff?: string | null
          custom_questions?: NonNullable<Json>
          description?: string | null
          description_long?: string | null
          duplicate_checked_at?: string | null
          duplicate_of?: string | null
          ends_at?: string | null
          external_url?: string | null
          featured_by?: string | null
          featured_from?: string | null
          featured_note?: string | null
          featured_until?: string | null
          gallery?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          is_free?: boolean
          is_hybrid?: boolean
          is_recurring?: boolean
          is_sponsored?: boolean
          is_test?: boolean
          is_virtual?: boolean
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          moderation_status?: string
          no_commission_badge?: boolean
          organizer_confirmed_at?: string | null
          organizer_id?: string | null
          price_from_cents?: number | null
          price_to_cents?: number | null
          publish_at?: string | null
          recurrence_rule?: string | null
          registration_required?: boolean
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          series_id?: string | null
          slug: string
          sort_weight?: number
          source?: Database["public"]["Enums"]["event_source"]
          sponsor_label?: string | null
          starts_at: string
          state?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          submitted_at?: string | null
          submitter_id?: string | null
          tags?: string[]
          timezone?: string
          title: string
          updated_at?: string
          venue_id?: string | null
          view_count?: number
          virtual_url?: string | null
          waiver_text?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          business_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          capacity?: number | null
          category?: Database["public"]["Enums"]["event_category"]
          city?: string | null
          correction_notes?: string | null
          cover_image?: string | null
          created_at?: string
          created_by_staff?: string | null
          custom_questions?: NonNullable<Json>
          description?: string | null
          description_long?: string | null
          duplicate_checked_at?: string | null
          duplicate_of?: string | null
          ends_at?: string | null
          external_url?: string | null
          featured_by?: string | null
          featured_from?: string | null
          featured_note?: string | null
          featured_until?: string | null
          gallery?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          is_free?: boolean
          is_hybrid?: boolean
          is_recurring?: boolean
          is_sponsored?: boolean
          is_test?: boolean
          is_virtual?: boolean
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          moderation_status?: string
          no_commission_badge?: boolean
          organizer_confirmed_at?: string | null
          organizer_id?: string | null
          price_from_cents?: number | null
          price_to_cents?: number | null
          publish_at?: string | null
          recurrence_rule?: string | null
          registration_required?: boolean
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          series_id?: string | null
          slug?: string
          sort_weight?: number
          source?: Database["public"]["Enums"]["event_source"]
          sponsor_label?: string | null
          starts_at?: string
          state?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          submitted_at?: string | null
          submitter_id?: string | null
          tags?: string[]
          timezone?: string
          title?: string
          updated_at?: string
          venue_id?: string | null
          view_count?: number
          virtual_url?: string | null
          waiver_text?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "event_organizers"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_campaigns: {
        Row: {
          auto_renew: boolean
          business_id: string
          cancelled_at: string | null
          cancelled_by: string | null
          category_id: string
          city_id: string
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          offer_code: string | null
          reason: string | null
          source: string
          starts_at: string
          status: string
          subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          business_id: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id: string
          city_id: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          offer_code?: string | null
          reason?: string | null
          source?: string
          starts_at?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          auto_renew?: boolean
          business_id?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id?: string
          city_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          offer_code?: string | null
          reason?: string | null
          source?: string
          starts_at?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_campaigns_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_campaigns_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_campaigns_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_campaigns_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "directory_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_markets: {
        Row: {
          capacity: number
          category_id: string
          city_id: string
          created_at: string
          enabled_at: string | null
          enabled_by: string | null
          id: string
          notes: string | null
          sellable: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          category_id: string
          city_id: string
          created_at?: string
          enabled_at?: string | null
          enabled_by?: string | null
          id?: string
          notes?: string | null
          sellable?: boolean
          updated_at?: string
        }
        Update: {
          capacity?: number
          category_id?: string
          city_id?: string
          created_at?: string
          enabled_at?: string | null
          enabled_by?: string | null
          id?: string
          notes?: string | null
          sellable?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_markets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_markets_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_members: {
        Row: {
          business_id: string
          created_at: string
          enrolled_at: string
          enrolled_by: string | null
          internal_note: string | null
          intro_ends_at: string | null
          offer_code: string | null
          reason: string | null
          standard_price_from: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          enrolled_at?: string
          enrolled_by?: string | null
          internal_note?: string | null
          intro_ends_at?: string | null
          offer_code?: string | null
          reason?: string | null
          standard_price_from?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          enrolled_at?: string
          enrolled_by?: string | null
          internal_note?: string | null
          intro_ends_at?: string | null
          offer_code?: string | null
          reason?: string | null
          standard_price_from?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "founding_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_program: {
        Row: {
          closes_at: string | null
          enabled: boolean
          id: boolean
          min_completeness: number
          min_slots: number
          opens_at: string | null
          public_badge: boolean
          require_claimed: boolean
          require_published: boolean
          target_slots: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          enabled?: boolean
          id?: boolean
          min_completeness?: number
          min_slots?: number
          opens_at?: string | null
          public_badge?: boolean
          require_claimed?: boolean
          require_published?: boolean
          target_slots?: number
          updated_at?: string
        }
        Update: {
          closes_at?: string | null
          enabled?: boolean
          id?: boolean
          min_completeness?: number
          min_slots?: number
          opens_at?: string | null
          public_badge?: boolean
          require_claimed?: boolean
          require_published?: boolean
          target_slots?: number
          updated_at?: string
        }
        Relationships: []
      }
      identity_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          entity_id: string | null
          facet_id: string | null
          facet_kind: string | null
          id: number
          target_user_id: string | null
          transaction_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          facet_id?: string | null
          facet_kind?: string | null
          id?: number
          target_user_id?: string | null
          transaction_id?: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          facet_id?: string | null
          facet_kind?: string | null
          id?: number
          target_user_id?: string | null
          transaction_id?: number
        }
        Relationships: []
      }
      import_jobs: {
        Row: {
          created_at: string
          created_by: string | null
          error_report: Json | null
          error_rows: number
          id: string
          mapping: Json | null
          module: string
          processed_rows: number
          source: string
          status: string
          total_rows: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_report?: Json | null
          error_rows?: number
          id?: string
          mapping?: Json | null
          module: string
          processed_rows?: number
          source?: string
          status?: string
          total_rows?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_report?: Json | null
          error_rows?: number
          id?: string
          mapping?: Json | null
          module?: string
          processed_rows?: number
          source?: string
          status?: string
          total_rows?: number
          updated_at?: string
        }
        Relationships: []
      }
      job_alerts: {
        Row: {
          category_slug: string | null
          city: string | null
          created_at: string
          frequency: Database["public"]["Enums"]["job_alert_frequency"]
          id: string
          is_active: boolean
          keyword: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          city?: string | null
          created_at?: string
          frequency?: Database["public"]["Enums"]["job_alert_frequency"]
          id?: string
          is_active?: boolean
          keyword?: string | null
          user_id: string
        }
        Update: {
          category_slug?: string | null
          city?: string | null
          created_at?: string
          frequency?: Database["public"]["Enums"]["job_alert_frequency"]
          id?: string
          is_active?: boolean
          keyword?: string | null
          user_id?: string
        }
        Relationships: []
      }
      job_analytics: {
        Row: {
          applications: number
          day: string
          id: string
          job_id: string
          views: number
        }
        ComputedFields: never
        Insert: {
          applications?: number
          day: string
          id?: string
          job_id: string
          views?: number
        }
        Update: {
          applications?: number
          day?: string
          id?: string
          job_id?: string
          views?: number
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          applicant_email: string | null
          applicant_name: string | null
          applicant_phone: string | null
          applied_at: string
          candidate_user_id: string
          cover_letter: string | null
          id: string
          job_id: string
          resume_id: string | null
          screener_answers: NonNullable<Json>
          status: Database["public"]["Enums"]["job_application_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_email?: string | null
          applicant_name?: string | null
          applicant_phone?: string | null
          applied_at?: string
          candidate_user_id: string
          cover_letter?: string | null
          id?: string
          job_id: string
          resume_id?: string | null
          screener_answers?: NonNullable<Json>
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
        }
        Update: {
          applicant_email?: string | null
          applicant_name?: string | null
          applicant_phone?: string | null
          applied_at?: string
          candidate_user_id?: string
          cover_letter?: string | null
          id?: string
          job_id?: string
          resume_id?: string | null
          screener_answers?: NonNullable<Json>
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
        }
        Relationships: []
      }
      job_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      job_discovery_events: {
        Row: {
          category_slug: string | null
          city: string | null
          created_at: string
          employer_id: string | null
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["job_discovery_event_type"]
          filters: NonNullable<Json>
          id: string
          job_id: string | null
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          position: number | null
          result_count: number | null
          search_query: string | null
          session_id: string
          sort: string | null
          state: string | null
          surface: string | null
          user_id: string | null
          work_mode: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          city?: string | null
          created_at?: string
          employer_id?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["job_discovery_event_type"]
          filters?: NonNullable<Json>
          id?: string
          job_id?: string | null
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          result_count?: number | null
          search_query?: string | null
          session_id: string
          sort?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          work_mode?: string | null
          zero_result?: boolean | null
        }
        Update: {
          category_slug?: string | null
          city?: string | null
          created_at?: string
          employer_id?: string | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type?: Database["public"]["Enums"]["job_discovery_event_type"]
          filters?: NonNullable<Json>
          id?: string
          job_id?: string | null
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string
          sort?: string | null
          state?: string | null
          surface?: string | null
          user_id?: string | null
          work_mode?: string | null
          zero_result?: boolean | null
        }
        Relationships: []
      }
      job_employer_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          business_id: string | null
          category_slug: string | null
          city: string | null
          company_name: string
          created_at: string
          email: string
          employer_id: string | null
          expires_at: string
          id: string
          invited_by: string | null
          note: string | null
          prospect_id: string | null
          revoked_at: string | null
          source: string
          state: string | null
          status: Database["public"]["Enums"]["job_invitation_status"]
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          company_name: string
          created_at?: string
          email: string
          employer_id?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          note?: string | null
          prospect_id?: string | null
          revoked_at?: string | null
          source?: string
          state?: string | null
          status?: Database["public"]["Enums"]["job_invitation_status"]
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          company_name?: string
          created_at?: string
          email?: string
          employer_id?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          note?: string | null
          prospect_id?: string | null
          revoked_at?: string | null
          source?: string
          state?: string | null
          status?: Database["public"]["Enums"]["job_invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_employer_invitations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_employer_invitations_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_employer_invitations_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "job_employer_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      job_employer_prospects: {
        Row: {
          assigned_to: string | null
          business_id: string | null
          category_slug: string | null
          city: string | null
          company_name: string
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          employer_id: string | null
          id: string
          last_contacted_at: string | null
          link_shared_at: string | null
          notes: string | null
          outreach_channel: string | null
          source: string
          stage: Database["public"]["Enums"]["job_prospect_stage"]
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          company_name: string
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          employer_id?: string | null
          id?: string
          last_contacted_at?: string | null
          link_shared_at?: string | null
          notes?: string | null
          outreach_channel?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["job_prospect_stage"]
          state?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_id?: string | null
          category_slug?: string | null
          city?: string | null
          company_name?: string
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          employer_id?: string | null
          id?: string
          last_contacted_at?: string | null
          link_shared_at?: string | null
          notes?: string | null
          outreach_channel?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["job_prospect_stage"]
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_employer_prospects_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_employer_prospects_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employers"
            referencedColumns: ["id"]
          },
        ]
      }
      job_moderation_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          job_id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          job_id: string
          notes?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          job_id?: string
          notes?: string | null
        }
        Relationships: []
      }
      job_notifications: {
        Row: {
          created_at: string
          delivery_channel: string
          delivery_state: string
          employer_id: string | null
          id: string
          invitation_id: string | null
          job_id: string | null
          kind: string
          last_error: string | null
          payload: NonNullable<Json>
          read_at: string | null
          recipient: string | null
          recipient_user_id: string | null
          sent_at: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_channel?: string
          delivery_state?: string
          employer_id?: string | null
          id?: string
          invitation_id?: string | null
          job_id?: string | null
          kind: string
          last_error?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          delivery_channel?: string
          delivery_state?: string
          employer_id?: string | null
          id?: string
          invitation_id?: string | null
          job_id?: string | null
          kind?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_notifications_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "employers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_notifications_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "job_employer_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_notifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs_qualifying_supply_v"
            referencedColumns: ["id"]
          },
        ]
      }
      job_packages: {
        Row: {
          currency: string
          description: string | null
          duration_days: number | null
          features: NonNullable<Json>
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["job_package_kind"]
          name: string
          price_cents: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          currency?: string
          description?: string | null
          duration_days?: number | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["job_package_kind"]
          name: string
          price_cents?: number
          sort_order?: number
        }
        Update: {
          currency?: string
          description?: string | null
          duration_days?: number | null
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["job_package_kind"]
          name?: string
          price_cents?: number
          sort_order?: number
        }
        Relationships: []
      }
      job_payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          employer_id: string | null
          id: string
          job_id: string | null
          package_id: string
          provider: string | null
          provider_payment_id: string | null
          status: Database["public"]["Enums"]["job_payment_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          employer_id?: string | null
          id?: string
          job_id?: string | null
          package_id: string
          provider?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["job_payment_status"]
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          employer_id?: string | null
          id?: string
          job_id?: string | null
          package_id?: string
          provider?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["job_payment_status"]
          user_id?: string
        }
        Relationships: []
      }
      job_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          job_id: string
          reason: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          job_id: string
          reason: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          job_id?: string
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          application_count: number
          application_method: Database["public"]["Enums"]["job_application_method"]
          application_target: string | null
          benefits: string | null
          business_id: string | null
          category_slug: string
          city: string | null
          created_at: string
          created_by_staff: boolean
          currency: string
          description: string | null
          employer_id: string | null
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string | null
          featured_end_at: string | null
          featured_start_at: string | null
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_sponsored: boolean
          is_test: boolean
          languages: string[]
          latitude: number | null
          location: string | null
          longitude: number | null
          moderation_status: string
          posted_at: string | null
          qualifications: string | null
          rejection_reason: string | null
          renew_count: number
          renewed_at: string | null
          reposted_from: string | null
          responsibilities: string | null
          salary_max_cents: number | null
          salary_min_cents: number | null
          salary_period: string | null
          schedule: string | null
          slug: string
          sponsor_label: string | null
          state: string | null
          status: Database["public"]["Enums"]["job_status"]
          submitter_id: string | null
          tags: string[]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          updated_at: string
          urgent: boolean
          view_count: number
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          application_count?: number
          application_method?: Database["public"]["Enums"]["job_application_method"]
          application_target?: string | null
          benefits?: string | null
          business_id?: string | null
          category_slug: string
          city?: string | null
          created_at?: string
          created_by_staff?: boolean
          currency?: string
          description?: string | null
          employer_id?: string | null
          experience_level?: Database["public"]["Enums"]["job_experience"]
          expires_at?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          halal_employer?: boolean
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          is_test?: boolean
          languages?: string[]
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          moderation_status?: string
          posted_at?: string | null
          qualifications?: string | null
          rejection_reason?: string | null
          renew_count?: number
          renewed_at?: string | null
          reposted_from?: string | null
          responsibilities?: string | null
          salary_max_cents?: number | null
          salary_min_cents?: number | null
          salary_period?: string | null
          schedule?: string | null
          slug: string
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          submitter_id?: string | null
          tags?: string[]
          title: string
          type?: Database["public"]["Enums"]["job_type"]
          updated_at?: string
          urgent?: boolean
          view_count?: number
          visa_friendly?: boolean
          work_mode?: Database["public"]["Enums"]["job_work_mode"]
          zip?: string | null
        }
        Update: {
          application_count?: number
          application_method?: Database["public"]["Enums"]["job_application_method"]
          application_target?: string | null
          benefits?: string | null
          business_id?: string | null
          category_slug?: string
          city?: string | null
          created_at?: string
          created_by_staff?: boolean
          currency?: string
          description?: string | null
          employer_id?: string | null
          experience_level?: Database["public"]["Enums"]["job_experience"]
          expires_at?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          halal_employer?: boolean
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          is_test?: boolean
          languages?: string[]
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          moderation_status?: string
          posted_at?: string | null
          qualifications?: string | null
          rejection_reason?: string | null
          renew_count?: number
          renewed_at?: string | null
          reposted_from?: string | null
          responsibilities?: string | null
          salary_max_cents?: number | null
          salary_min_cents?: number | null
          salary_period?: string | null
          schedule?: string | null
          slug?: string
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          submitter_id?: string | null
          tags?: string[]
          title?: string
          type?: Database["public"]["Enums"]["job_type"]
          updated_at?: string
          urgent?: boolean
          view_count?: number
          visa_friendly?: boolean
          work_mode?: Database["public"]["Enums"]["job_work_mode"]
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_reposted_from_fkey"
            columns: ["reposted_from"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_reposted_from_fkey"
            columns: ["reposted_from"]
            isOneToOne: false
            referencedRelation: "jobs_qualifying_supply_v"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs_launch_settings: {
        Row: {
          created_at: string
          default_job_duration_days: number
          email_delivery_enabled: boolean
          featured_capacity: number
          id: boolean
          invitation_fix_at: string
          invitation_ttl_days: number
          pilot_state: string
          target_active_jobs: number
          target_applications: number
          target_categories: number
          target_cities: number
          target_employers: number
          target_employers_with_jobs: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_job_duration_days?: number
          email_delivery_enabled?: boolean
          featured_capacity?: number
          id?: boolean
          invitation_fix_at?: string
          invitation_ttl_days?: number
          pilot_state?: string
          target_active_jobs?: number
          target_applications?: number
          target_categories?: number
          target_cities?: number
          target_employers?: number
          target_employers_with_jobs?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          default_job_duration_days?: number
          email_delivery_enabled?: boolean
          featured_capacity?: number
          id?: boolean
          invitation_fix_at?: string
          invitation_ttl_days?: number
          pilot_state?: string
          target_active_jobs?: number
          target_applications?: number
          target_categories?: number
          target_cities?: number
          target_employers?: number
          target_employers_with_jobs?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      languages: {
        Row: {
          code: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      leads: {
        Row: {
          budget: string | null
          business_id: string
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          preferred_date: string | null
          referrer_kind: string | null
          search_query: string | null
          session_id: string | null
          source_surface: string | null
          status: Database["public"]["Enums"]["lead_status"]
          type: Database["public"]["Enums"]["lead_type"]
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          business_id: string
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          preferred_date?: string | null
          referrer_kind?: string | null
          search_query?: string | null
          session_id?: string | null
          source_surface?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          type: Database["public"]["Enums"]["lead_type"]
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          budget?: string | null
          business_id?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          preferred_date?: string | null
          referrer_kind?: string | null
          search_query?: string | null
          session_id?: string | null
          source_surface?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          type?: Database["public"]["Enums"]["lead_type"]
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          listing_duration_days: number | null
          name: string
          parent_id: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          listing_duration_days?: number | null
          name: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          listing_duration_days?: number | null
          name?: string
          parent_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_events: {
        Row: {
          business_id: string | null
          category_id: string | null
          city: string | null
          created_at: string
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["marketplace_event_type"]
          id: number
          is_owner_view: boolean
          is_staff_view: boolean
          launch_state:
            | Database["public"]["Enums"]["marketplace_launch_state"]
            | null
          listing_id: string | null
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          placement: string
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          seller_user_id: string | null
          session_id: string
          sort: string | null
          state: string | null
          subcategory_id: string | null
          surface: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          category_id?: string | null
          city?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["marketplace_event_type"]
          id?: never
          is_owner_view?: boolean
          is_staff_view?: boolean
          launch_state?:
            | Database["public"]["Enums"]["marketplace_launch_state"]
            | null
          listing_id?: string | null
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          placement?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          seller_user_id?: string | null
          session_id: string
          sort?: string | null
          state?: string | null
          subcategory_id?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          business_id?: string | null
          category_id?: string | null
          city?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type?: Database["public"]["Enums"]["marketplace_event_type"]
          id?: never
          is_owner_view?: boolean
          is_staff_view?: boolean
          launch_state?:
            | Database["public"]["Enums"]["marketplace_launch_state"]
            | null
          listing_id?: string | null
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          placement?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          seller_user_id?: string | null
          session_id?: string
          sort?: string | null
          state?: string | null
          subcategory_id?: string | null
          surface?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_events_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_inquiries: {
        Row: {
          business_id: string | null
          buyer_email: string
          buyer_name: string
          buyer_phone: string | null
          buyer_user_id: string | null
          closed_at: string | null
          created_at: string
          id: string
          inquiry_type: Database["public"]["Enums"]["marketplace_inquiry_type"]
          listing_id: string
          listing_title_snapshot: string | null
          message: string
          seller_read_at: string | null
          seller_replied_at: string | null
          seller_user_id: string
          source: string
          status: Database["public"]["Enums"]["marketplace_inquiry_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          buyer_email: string
          buyer_name: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          inquiry_type?: Database["public"]["Enums"]["marketplace_inquiry_type"]
          listing_id: string
          listing_title_snapshot?: string | null
          message: string
          seller_read_at?: string | null
          seller_replied_at?: string | null
          seller_user_id: string
          source?: string
          status?: Database["public"]["Enums"]["marketplace_inquiry_status"]
          updated_at?: string
        }
        Update: {
          business_id?: string | null
          buyer_email?: string
          buyer_name?: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          inquiry_type?: Database["public"]["Enums"]["marketplace_inquiry_type"]
          listing_id?: string
          listing_title_snapshot?: string | null
          message?: string
          seller_read_at?: string | null
          seller_replied_at?: string | null
          seller_user_id?: string
          source?: string
          status?: Database["public"]["Enums"]["marketplace_inquiry_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_inquiries_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_inquiries_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_inquiry_notifications: {
        Row: {
          channel: string
          created_at: string
          error: string | null
          id: string
          inquiry_id: string
          read_at: string | null
          recipient_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          error?: string | null
          id?: string
          inquiry_id: string
          read_at?: string | null
          recipient_user_id: string
          status?: string
        }
        Update: {
          channel?: string
          created_at?: string
          error?: string | null
          id?: string
          inquiry_id?: string
          read_at?: string | null
          recipient_user_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_inquiry_notifications_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "marketplace_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_launch_settings: {
        Row: {
          checkout_enabled: boolean
          created_at: string
          guest_inquiries_enabled: boolean
          id: boolean
          inquiries_enabled: boolean
          live_billing_enabled: boolean
          pause_reason: string | null
          pilot_category_slugs: string[]
          pilot_cities: string[]
          pilot_min_active_per_category: number
          pilot_min_active_total: number
          pilot_min_sellers: number
          pilot_started_at: string | null
          state: Database["public"]["Enums"]["marketplace_launch_state"]
          status_message: string | null
          submissions_enabled: boolean
          updated_at: string
          updated_by: string | null
          went_live_at: string | null
        }
        ComputedFields: never
        Insert: {
          checkout_enabled?: boolean
          created_at?: string
          guest_inquiries_enabled?: boolean
          id?: boolean
          inquiries_enabled?: boolean
          live_billing_enabled?: boolean
          pause_reason?: string | null
          pilot_category_slugs?: string[]
          pilot_cities?: string[]
          pilot_min_active_per_category?: number
          pilot_min_active_total?: number
          pilot_min_sellers?: number
          pilot_started_at?: string | null
          state?: Database["public"]["Enums"]["marketplace_launch_state"]
          status_message?: string | null
          submissions_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
          went_live_at?: string | null
        }
        Update: {
          checkout_enabled?: boolean
          created_at?: string
          guest_inquiries_enabled?: boolean
          id?: boolean
          inquiries_enabled?: boolean
          live_billing_enabled?: boolean
          pause_reason?: string | null
          pilot_category_slugs?: string[]
          pilot_cities?: string[]
          pilot_min_active_per_category?: number
          pilot_min_active_total?: number
          pilot_min_sellers?: number
          pilot_started_at?: string | null
          state?: Database["public"]["Enums"]["marketplace_launch_state"]
          status_message?: string | null
          submissions_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
          went_live_at?: string | null
        }
        Relationships: []
      }
      marketplace_listing_media: {
        Row: {
          byte_size: number | null
          created_at: string
          height: number | null
          id: string
          is_primary: boolean
          listing_id: string
          media_type: string
          mime_type: string
          sort_order: number
          storage_path: string
          updated_at: string
          uploaded_by: string | null
          url: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          byte_size?: number | null
          created_at?: string
          height?: number | null
          id?: string
          is_primary?: boolean
          listing_id: string
          media_type?: string
          mime_type: string
          sort_order?: number
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
          url: string
          width?: number | null
        }
        Update: {
          byte_size?: number | null
          created_at?: string
          height?: number | null
          id?: string
          is_primary?: boolean
          listing_id?: string
          media_type?: string
          mime_type?: string
          sort_order?: number
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
          url?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_media_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listing_notifications: {
        Row: {
          body: string | null
          channel: string
          created_at: string
          cycle_key: string | null
          id: string
          kind: string
          listing_id: string
          read_at: string | null
          recipient_user_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          channel?: string
          created_at?: string
          cycle_key?: string | null
          id?: string
          kind: string
          listing_id: string
          read_at?: string | null
          recipient_user_id: string
          title: string
        }
        Update: {
          body?: string | null
          channel?: string
          created_at?: string
          cycle_key?: string | null
          id?: string
          kind?: string
          listing_id?: string
          read_at?: string | null
          recipient_user_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_notifications_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_placement_inventory: {
        Row: {
          capacity: number
          category_id: string | null
          city: string | null
          created_at: string
          id: string
          notes: string | null
          sellable: boolean
          state: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          category_id?: string | null
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          sellable?: boolean
          state?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          capacity?: number
          category_id?: string | null
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          sellable?: boolean
          state?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_placement_inventory_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_promotion_checkouts: {
        Row: {
          created_at: string
          environment: string
          expires_at: string
          id: string
          listing_id: string
          product_code: string
          promotion_id: string | null
          provider_customer_id: string | null
          provider_price_id: string | null
          provider_session_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          expires_at?: string
          id?: string
          listing_id: string
          product_code: string
          promotion_id?: string | null
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_session_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          expires_at?: string
          id?: string
          listing_id?: string
          product_code?: string
          promotion_id?: string | null
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_session_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_promotion_checkouts_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "marketplace_promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_promotion_products: {
        Row: {
          code: string
          created_at: string
          currency: string
          description: string | null
          duration_days: number
          id: string
          is_active: boolean
          kind: string
          name: string
          price_cents: number
          provider_price_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          kind?: string
          name: string
          price_cents?: number
          provider_price_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          price_cents?: number
          provider_price_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_promotions: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          category_id: string | null
          city: string | null
          created_at: string
          currency: string
          duration_days: number
          ends_at: string | null
          environment: string
          granted_by: string | null
          id: string
          kind: string
          listing_id: string
          price_cents: number
          product_code: string
          provider_payment_id: string | null
          provider_session_id: string | null
          reason: string | null
          seller_id: string
          source: string
          starts_at: string | null
          state: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id?: string | null
          city?: string | null
          created_at?: string
          currency?: string
          duration_days?: number
          ends_at?: string | null
          environment?: string
          granted_by?: string | null
          id?: string
          kind?: string
          listing_id: string
          price_cents?: number
          product_code: string
          provider_payment_id?: string | null
          provider_session_id?: string | null
          reason?: string | null
          seller_id: string
          source?: string
          starts_at?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id?: string | null
          city?: string | null
          created_at?: string
          currency?: string
          duration_days?: number
          ends_at?: string | null
          environment?: string
          granted_by?: string | null
          id?: string
          kind?: string
          listing_id?: string
          price_cents?: number
          product_code?: string
          provider_payment_id?: string | null
          provider_session_id?: string | null
          reason?: string | null
          seller_id?: string
          source?: string
          starts_at?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_promotions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          alt_text: string | null
          analysis: NonNullable<Json>
          asset_version: number
          caption: string | null
          contract_version: number | null
          created_at: string
          credit: string | null
          file_size: number | null
          focal_point: NonNullable<Json>
          height: number | null
          id: string
          intent_expires_at: string | null
          kind: string
          manual_override: Json | null
          media_role: string | null
          mime_type: string | null
          moderation_state: string
          original_filename: string | null
          processing_state: string
          recommendation_audit: NonNullable<Json>
          removed_at: string | null
          source_module: string | null
          source_record_id: string | null
          storage_path: string | null
          tags: string[]
          updated_at: string
          uploaded_by: string | null
          url: string
          used_in: NonNullable<Json>
          variants: NonNullable<Json>
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          analysis?: NonNullable<Json>
          asset_version?: number
          caption?: string | null
          contract_version?: number | null
          created_at?: string
          credit?: string | null
          file_size?: number | null
          focal_point?: NonNullable<Json>
          height?: number | null
          id?: string
          intent_expires_at?: string | null
          kind?: string
          manual_override?: Json | null
          media_role?: string | null
          mime_type?: string | null
          moderation_state?: string
          original_filename?: string | null
          processing_state?: string
          recommendation_audit?: NonNullable<Json>
          removed_at?: string | null
          source_module?: string | null
          source_record_id?: string | null
          storage_path?: string | null
          tags?: string[]
          updated_at?: string
          uploaded_by?: string | null
          url: string
          used_in?: NonNullable<Json>
          variants?: NonNullable<Json>
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          analysis?: NonNullable<Json>
          asset_version?: number
          caption?: string | null
          contract_version?: number | null
          created_at?: string
          credit?: string | null
          file_size?: number | null
          focal_point?: NonNullable<Json>
          height?: number | null
          id?: string
          intent_expires_at?: string | null
          kind?: string
          manual_override?: Json | null
          media_role?: string | null
          mime_type?: string | null
          moderation_state?: string
          original_filename?: string | null
          processing_state?: string
          recommendation_audit?: NonNullable<Json>
          removed_at?: string | null
          source_module?: string | null
          source_record_id?: string | null
          storage_path?: string | null
          tags?: string[]
          updated_at?: string
          uploaded_by?: string | null
          url?: string
          used_in?: NonNullable<Json>
          variants?: NonNullable<Json>
          width?: number | null
        }
        Relationships: []
      }
      neighborhoods: {
        Row: {
          city_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      news_article_locations: {
        Row: {
          article_id: string
          city_id: string | null
          created_at: string
          is_primary: boolean
          state_code: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          city_id?: string | null
          created_at?: string
          is_primary?: boolean
          state_code?: string | null
        }
        Update: {
          article_id?: string
          city_id?: string | null
          created_at?: string
          is_primary?: boolean
          state_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_article_locations_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_article_locations_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_article_locations_state_code_fkey"
            columns: ["state_code"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["code"]
          },
        ]
      }
      news_article_revisions: {
        Row: {
          action: string
          actor_id: string | null
          article_id: string
          created_at: string
          from_state: Database["public"]["Enums"]["news_editorial_state"] | null
          id: string
          note: string | null
          revision_number: number
          snapshot: NonNullable<Json>
          to_state: Database["public"]["Enums"]["news_editorial_state"] | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          article_id: string
          created_at?: string
          from_state?:
            | Database["public"]["Enums"]["news_editorial_state"]
            | null
          id?: string
          note?: string | null
          revision_number: number
          snapshot?: NonNullable<Json>
          to_state?: Database["public"]["Enums"]["news_editorial_state"] | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          article_id?: string
          created_at?: string
          from_state?:
            | Database["public"]["Enums"]["news_editorial_state"]
            | null
          id?: string
          note?: string | null
          revision_number?: number
          snapshot?: NonNullable<Json>
          to_state?: Database["public"]["Enums"]["news_editorial_state"] | null
        }
        Relationships: [
          {
            foreignKeyName: "news_article_revisions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_article_topics: {
        Row: {
          article_id: string
          created_at: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          topic_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_article_topics_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_article_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "news_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      news_articles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
          news_require_publishable: undefined | null
          news_snapshot: Json | null
        }
        ComputedFields: "news_require_publishable" | "news_snapshot"
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_at?: string | null
          assigned_editor_id?: string | null
          author?: string | null
          author_id?: string | null
          body?: string | null
          business_id?: string | null
          canonical_url?: string | null
          category?: string | null
          category_id?: string | null
          content_class?: Database["public"]["Enums"]["news_content_class"]
          correction_note?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          editorial_state?: Database["public"]["Enums"]["news_editorial_state"]
          excerpt?: string | null
          first_published_at?: string | null
          geo_scope?: Database["public"]["Enums"]["news_geo_scope"]
          id?: string
          is_breaking?: boolean
          is_featured?: boolean
          is_sponsored?: boolean
          primary_city_id?: string | null
          primary_country?: string | null
          primary_state_code?: string | null
          published_at?: string | null
          published_by?: string | null
          related_deal_id?: string | null
          related_event_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number
          scheduled_at?: string | null
          scheduled_by?: string | null
          search_doc?: unknown
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          source?: string | null
          source_submission_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          subcategory?: string | null
          subheadline?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          updated_by?: string | null
          wordpress_imported?: boolean
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_at?: string | null
          assigned_editor_id?: string | null
          author?: string | null
          author_id?: string | null
          body?: string | null
          business_id?: string | null
          canonical_url?: string | null
          category?: string | null
          category_id?: string | null
          content_class?: Database["public"]["Enums"]["news_content_class"]
          correction_note?: string | null
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          editorial_state?: Database["public"]["Enums"]["news_editorial_state"]
          excerpt?: string | null
          first_published_at?: string | null
          geo_scope?: Database["public"]["Enums"]["news_geo_scope"]
          id?: string
          is_breaking?: boolean
          is_featured?: boolean
          is_sponsored?: boolean
          primary_city_id?: string | null
          primary_country?: string | null
          primary_state_code?: string | null
          published_at?: string | null
          published_by?: string | null
          related_deal_id?: string | null
          related_event_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_count?: number
          scheduled_at?: string | null
          scheduled_by?: string | null
          search_doc?: unknown
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          source?: string | null
          source_submission_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          subcategory?: string | null
          subheadline?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          updated_by?: string | null
          wordpress_imported?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "news_articles_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "news_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "news_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_primary_city_id_fkey"
            columns: ["primary_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_primary_state_code_fkey"
            columns: ["primary_state_code"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "news_articles_related_deal_id_fkey"
            columns: ["related_deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_related_deal_id_fkey"
            columns: ["related_deal_id"]
            isOneToOne: false
            referencedRelation: "deals_active_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_related_deal_id_fkey"
            columns: ["related_deal_id"]
            isOneToOne: false
            referencedRelation: "deals_public_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_related_event_id_fkey"
            columns: ["related_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_articles_source_submission_id_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "news_story_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      news_assignments: {
        Row: {
          article_id: string | null
          brief: string | null
          category_slug: string | null
          city_id: string | null
          closed_at: string | null
          contributor_id: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          editor_id: string | null
          id: string
          is_canary: boolean
          notes: string | null
          source_kind: string
          source_query: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["news_assignment_status"]
          topic_id: string | null
          updated_at: string
          working_title: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          brief?: string | null
          category_slug?: string | null
          city_id?: string | null
          closed_at?: string | null
          contributor_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          editor_id?: string | null
          id?: string
          is_canary?: boolean
          notes?: string | null
          source_kind?: string
          source_query?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_assignment_status"]
          topic_id?: string | null
          updated_at?: string
          working_title: string
        }
        Update: {
          article_id?: string | null
          brief?: string | null
          category_slug?: string | null
          city_id?: string | null
          closed_at?: string | null
          contributor_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          editor_id?: string | null
          id?: string
          is_canary?: boolean
          notes?: string | null
          source_kind?: string
          source_query?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_assignment_status"]
          topic_id?: string | null
          updated_at?: string
          working_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_assignments_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_assignments_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_assignments_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_assignments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "news_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      news_authors: {
        Row: {
          avatar_url: string | null
          bio: string | null
          byline: string | null
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          byline?: string | null
          created_at?: string
          display_name: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          byline?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      news_campaign_articles: {
        Row: {
          article_id: string
          blurb: string | null
          campaign_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          article_id: string
          blurb?: string | null
          campaign_id: string
          position?: number
        }
        Update: {
          article_id?: string
          blurb?: string | null
          campaign_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "news_campaign_articles_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_campaign_articles_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "news_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      news_campaign_recipients: {
        Row: {
          attempts: number
          campaign_id: string
          created_at: string
          error_message: string | null
          id: number
          provider_message_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["news_recipient_status"]
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          campaign_id: string
          created_at?: string
          error_message?: string | null
          id?: number
          provider_message_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["news_recipient_status"]
          subscriber_id: string
        }
        Update: {
          attempts?: number
          campaign_id?: string
          created_at?: string
          error_message?: string | null
          id?: number
          provider_message_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["news_recipient_status"]
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "news_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_campaign_recipients_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "news_subscribers"
            referencedColumns: ["id"]
          },
        ]
      }
      news_campaigns: {
        Row: {
          approved_by: string | null
          audience: NonNullable<Json>
          blocked_reason: string | null
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          from_email: string | null
          from_name: string
          heading: string | null
          id: string
          intro: string | null
          is_canary: boolean
          name: string
          preheader: string | null
          scheduled_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["news_campaign_status"]
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          audience?: NonNullable<Json>
          blocked_reason?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          from_email?: string | null
          from_name?: string
          heading?: string | null
          id?: string
          intro?: string | null
          is_canary?: boolean
          name: string
          preheader?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["news_campaign_status"]
          subject?: string
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          audience?: NonNullable<Json>
          blocked_reason?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          from_email?: string | null
          from_name?: string
          heading?: string | null
          id?: string
          intro?: string | null
          is_canary?: boolean
          name?: string
          preheader?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["news_campaign_status"]
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      news_categories: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          kicker: string | null
          label: string
          slug: string
          sort_order: number
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          kicker?: string | null
          label: string
          slug: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          kicker?: string | null
          label?: string
          slug?: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      news_contributor_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          contributor_id: string | null
          created_at: string
          display_name: string | null
          editor_id: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          revoked_at: string | null
          status: Database["public"]["Enums"]["news_invitation_status"]
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          contributor_id?: string | null
          created_at?: string
          display_name?: string | null
          editor_id?: string | null
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["news_invitation_status"]
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          contributor_id?: string | null
          created_at?: string
          display_name?: string | null
          editor_id?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["news_invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_invitations_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributor_locations: {
        Row: {
          city_id: string | null
          contributor_id: string
          created_at: string
          id: string
          state_code: string | null
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          contributor_id: string
          created_at?: string
          id?: string
          state_code?: string | null
        }
        Update: {
          city_id?: string | null
          contributor_id?: string
          created_at?: string
          id?: string
          state_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_locations_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_contributor_locations_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributor_notes: {
        Row: {
          author_id: string | null
          body: string
          contributor_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          contributor_id: string
          created_at?: string
          id?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          contributor_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_notes_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributor_outreach: {
        Row: {
          actor_id: string | null
          channel: Database["public"]["Enums"]["news_outreach_channel"]
          contributor_id: string
          id: string
          note: string | null
          occurred_at: string
          outcome: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          channel: Database["public"]["Enums"]["news_outreach_channel"]
          contributor_id: string
          id?: string
          note?: string | null
          occurred_at?: string
          outcome?: string | null
        }
        Update: {
          actor_id?: string | null
          channel?: Database["public"]["Enums"]["news_outreach_channel"]
          contributor_id?: string
          id?: string
          note?: string | null
          occurred_at?: string
          outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_outreach_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributor_sections: {
        Row: {
          category_slug: string
          contributor_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          category_slug: string
          contributor_id: string
          created_at?: string
        }
        Update: {
          category_slug?: string
          contributor_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_sections_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributor_topics: {
        Row: {
          contributor_id: string
          created_at: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          contributor_id: string
          created_at?: string
          topic_id: string
        }
        Update: {
          contributor_id?: string
          created_at?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_contributor_topics_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "news_contributors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_contributor_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "news_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      news_contributors: {
        Row: {
          activated_at: string | null
          author_id: string | null
          city_id: string | null
          contact_email: string | null
          contact_phone: string | null
          coverage_interest: string | null
          created_at: string
          created_by: string | null
          deactivated_at: string | null
          display_name: string
          first_draft_at: string | null
          first_published_at: string | null
          id: string
          is_canary: boolean
          last_activity_at: string | null
          last_contacted_at: string | null
          onboarded_at: string | null
          primary_editor_id: string | null
          source: string | null
          staff_owner_id: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["news_contributor_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          author_id?: string | null
          city_id?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          coverage_interest?: string | null
          created_at?: string
          created_by?: string | null
          deactivated_at?: string | null
          display_name: string
          first_draft_at?: string | null
          first_published_at?: string | null
          id?: string
          is_canary?: boolean
          last_activity_at?: string | null
          last_contacted_at?: string | null
          onboarded_at?: string | null
          primary_editor_id?: string | null
          source?: string | null
          staff_owner_id?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_contributor_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activated_at?: string | null
          author_id?: string | null
          city_id?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          coverage_interest?: string | null
          created_at?: string
          created_by?: string | null
          deactivated_at?: string | null
          display_name?: string
          first_draft_at?: string | null
          first_published_at?: string | null
          id?: string
          is_canary?: boolean
          last_activity_at?: string | null
          last_contacted_at?: string | null
          onboarded_at?: string | null
          primary_editor_id?: string | null
          source?: string | null
          staff_owner_id?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_contributor_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_contributors_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "news_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_contributors_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      news_editorial_notes: {
        Row: {
          article_id: string
          author_id: string | null
          body: string
          created_at: string
          id: string
          is_internal: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_internal?: boolean
          updated_at?: string
        }
        Update: {
          article_id?: string
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_internal?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_editorial_notes_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_events: {
        Row: {
          article_id: string | null
          author_id: string | null
          category_slug: string | null
          created_at: string
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["news_event_type"]
          filter_key: string | null
          geo_scope: string | null
          id: number
          is_bot: boolean
          is_staff_view: boolean
          metadata: NonNullable<Json>
          normalized_query: string | null
          occurred_at: string
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          session_id: string
          state_code: string | null
          surface: string | null
          target_id: string | null
          target_kind: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          author_id?: string | null
          category_slug?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type: Database["public"]["Enums"]["news_event_type"]
          filter_key?: string | null
          geo_scope?: string | null
          id?: number
          is_bot?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id: string
          state_code?: string | null
          surface?: string | null
          target_id?: string | null
          target_kind?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          article_id?: string | null
          author_id?: string | null
          category_slug?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_type?: Database["public"]["Enums"]["news_event_type"]
          filter_key?: string | null
          geo_scope?: string | null
          id?: number
          is_bot?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          normalized_query?: string | null
          occurred_at?: string
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string
          state_code?: string | null
          surface?: string | null
          target_id?: string | null
          target_kind?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "news_events_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_n8_canary_results: {
        Row: {
          at: string | null
          detail: Json | null
          result: string | null
          step: string
        }
        ComputedFields: never
        Insert: {
          at?: string | null
          detail?: Json | null
          result?: string | null
          step: string
        }
        Update: {
          at?: string | null
          detail?: Json | null
          result?: string | null
          step?: string
        }
        Relationships: []
      }
      news_newsletter_settings: {
        Row: {
          consent_version: string
          delivery_enabled: boolean
          from_email: string | null
          from_name: string
          id: number
          provider: string | null
          reply_to: string | null
          sender_domain: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          consent_version?: string
          delivery_enabled?: boolean
          from_email?: string | null
          from_name?: string
          id?: number
          provider?: string | null
          reply_to?: string | null
          sender_domain?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          consent_version?: string
          delivery_enabled?: boolean
          from_email?: string | null
          from_name?: string
          id?: number
          provider?: string | null
          reply_to?: string | null
          sender_domain?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      news_ops_settings: {
        Row: {
          approved_unscheduled_days: number
          contributor_inactive_days: number
          gap_min_searches: number
          id: boolean
          min_location_contributors: number
          min_section_contributors: number
          returned_stale_days: number
          review_wait_hours: number
          stale_draft_days: number
          target_active_contributors: number
          target_stories_per_week: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_unscheduled_days?: number
          contributor_inactive_days?: number
          gap_min_searches?: number
          id?: boolean
          min_location_contributors?: number
          min_section_contributors?: number
          returned_stale_days?: number
          review_wait_hours?: number
          stale_draft_days?: number
          target_active_contributors?: number
          target_stories_per_week?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_unscheduled_days?: number
          contributor_inactive_days?: number
          gap_min_searches?: number
          id?: boolean
          min_location_contributors?: number
          min_section_contributors?: number
          returned_stale_days?: number
          review_wait_hours?: number
          stale_draft_days?: number
          target_active_contributors?: number
          target_stories_per_week?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      news_story_submissions: {
        Row: {
          body: string
          city: string | null
          converted_article_id: string | null
          converted_at: string | null
          converted_by: string | null
          created_at: string
          decision_note: string | null
          id: string
          media_paths: string[]
          reviewed_at: string | null
          reviewed_by: string | null
          rights_attested: boolean
          source_url: string | null
          staff_notes: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["news_submission_status"]
          submitted_at: string | null
          submitter_email: string | null
          submitter_id: string
          submitter_name: string | null
          submitter_phone: string | null
          suggested_category: string | null
          suggested_topic: string | null
          summary: string
          title: string
          updated_at: string
          news_submission_public_row: Json | null
        }
        ComputedFields: "news_submission_public_row"
        Insert: {
          body?: string
          city?: string | null
          converted_article_id?: string | null
          converted_at?: string | null
          converted_by?: string | null
          created_at?: string
          decision_note?: string | null
          id?: string
          media_paths?: string[]
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_attested?: boolean
          source_url?: string | null
          staff_notes?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_submission_status"]
          submitted_at?: string | null
          submitter_email?: string | null
          submitter_id?: string
          submitter_name?: string | null
          submitter_phone?: string | null
          suggested_category?: string | null
          suggested_topic?: string | null
          summary?: string
          title?: string
          updated_at?: string
        }
        Update: {
          body?: string
          city?: string | null
          converted_article_id?: string | null
          converted_at?: string | null
          converted_by?: string | null
          created_at?: string
          decision_note?: string | null
          id?: string
          media_paths?: string[]
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_attested?: boolean
          source_url?: string | null
          staff_notes?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["news_submission_status"]
          submitted_at?: string | null
          submitter_email?: string | null
          submitter_id?: string
          submitter_name?: string | null
          submitter_phone?: string | null
          suggested_category?: string | null
          suggested_topic?: string | null
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_story_submissions_converted_article_id_fkey"
            columns: ["converted_article_id"]
            isOneToOne: true
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_subscriber_preferences: {
        Row: {
          created_at: string
          kind: Database["public"]["Enums"]["news_pref_kind"]
          subscriber_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: Database["public"]["Enums"]["news_pref_kind"]
          subscriber_id: string
          value: string
        }
        Update: {
          created_at?: string
          kind?: Database["public"]["Enums"]["news_pref_kind"]
          subscriber_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_subscriber_preferences_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "news_subscribers"
            referencedColumns: ["id"]
          },
        ]
      }
      news_subscribers: {
        Row: {
          consent_at: string | null
          consent_source: string | null
          consent_version: string
          created_at: string
          email: string
          email_normalized: string
          id: string
          is_canary: boolean
          last_signup_at: string
          manage_token_hash: string | null
          manage_token_plain: string | null
          prefs_updated_at: string | null
          source: string
          status: Database["public"]["Enums"]["news_subscriber_status"]
          suppressed_at: string | null
          suppression_reason: string | null
          unsubscribe_source: string | null
          unsubscribed_at: string | null
          updated_at: string
          user_id: string | null
          verified_at: string | null
          verify_attempts: number
          verify_expires_at: string | null
          verify_sent_at: string | null
          verify_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_source?: string | null
          consent_version?: string
          created_at?: string
          email: string
          email_normalized: string
          id?: string
          is_canary?: boolean
          last_signup_at?: string
          manage_token_hash?: string | null
          manage_token_plain?: string | null
          prefs_updated_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["news_subscriber_status"]
          suppressed_at?: string | null
          suppression_reason?: string | null
          unsubscribe_source?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string | null
          verified_at?: string | null
          verify_attempts?: number
          verify_expires_at?: string | null
          verify_sent_at?: string | null
          verify_token_hash?: string | null
        }
        Update: {
          consent_at?: string | null
          consent_source?: string | null
          consent_version?: string
          created_at?: string
          email?: string
          email_normalized?: string
          id?: string
          is_canary?: boolean
          last_signup_at?: string
          manage_token_hash?: string | null
          manage_token_plain?: string | null
          prefs_updated_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["news_subscriber_status"]
          suppressed_at?: string | null
          suppression_reason?: string | null
          unsubscribe_source?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string | null
          verified_at?: string | null
          verify_attempts?: number
          verify_expires_at?: string | null
          verify_sent_at?: string | null
          verify_token_hash?: string | null
        }
        Relationships: []
      }
      news_topics: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      news_url_redirects: {
        Row: {
          article_id: string
          created_at: string
          id: string
          old_category: string | null
          old_slug: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          old_category?: string | null
          old_slug: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          old_category?: string | null
          old_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_url_redirects_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          active: boolean
          billing_type: string
          created_at: string
          description: string | null
          duration_days: number | null
          features: Json | null
          id: string
          internal_notes: string | null
          kind: string
          module: string | null
          name: string
          price_cents: number
          updated_at: string
          visibility_level: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          billing_type?: string
          created_at?: string
          description?: string | null
          duration_days?: number | null
          features?: Json | null
          id?: string
          internal_notes?: string | null
          kind: string
          module?: string | null
          name: string
          price_cents?: number
          updated_at?: string
          visibility_level?: string
        }
        Update: {
          active?: boolean
          billing_type?: string
          created_at?: string
          description?: string | null
          duration_days?: number | null
          features?: Json | null
          id?: string
          internal_notes?: string | null
          kind?: string
          module?: string | null
          name?: string
          price_cents?: number
          updated_at?: string
          visibility_level?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          business_id: string | null
          created_at: string
          currency: string
          id: string
          provider: string | null
          provider_payment_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          business_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          provider?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          business_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          provider?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reel_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          reel_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          reel_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          reel_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_comments_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_creator_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          invited_by: string | null
          invited_email: string | null
          invited_name: string
          note: string | null
          prospect_id: string | null
          revoked_at: string | null
          status: Database["public"]["Enums"]["reel_invitation_status"]
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          invited_email?: string | null
          invited_name: string
          note?: string | null
          prospect_id?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["reel_invitation_status"]
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          invited_email?: string | null
          invited_name?: string
          note?: string | null
          prospect_id?: string | null
          revoked_at?: string | null
          status?: Database["public"]["Enums"]["reel_invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_creator_invitations_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "reel_creator_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_creator_outreach: {
        Row: {
          actor: string | null
          channel: string
          created_at: string
          id: string
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          occurred_at: string
          prospect_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          channel?: string
          created_at?: string
          id?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          occurred_at?: string
          prospect_id: string
          status?: string
        }
        Update: {
          actor?: string | null
          channel?: string
          created_at?: string
          id?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          occurred_at?: string
          prospect_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_creator_outreach_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "reel_creator_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_creator_prospects: {
        Row: {
          activated_at: string | null
          assigned_to: string | null
          business_id: string | null
          category: string | null
          city: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          creator_user_id: string | null
          display_name: string
          event_organizer_id: string | null
          first_published_at: string | null
          first_submission_at: string | null
          id: string
          invited_at: string | null
          kind: string
          last_contacted_at: string | null
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          organization: string | null
          source: string
          stage: Database["public"]["Enums"]["reel_prospect_stage"]
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          assigned_to?: string | null
          business_id?: string | null
          category?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          creator_user_id?: string | null
          display_name: string
          event_organizer_id?: string | null
          first_published_at?: string | null
          first_submission_at?: string | null
          id?: string
          invited_at?: string | null
          kind?: string
          last_contacted_at?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          organization?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["reel_prospect_stage"]
          state?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          assigned_to?: string | null
          business_id?: string | null
          category?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          creator_user_id?: string | null
          display_name?: string
          event_organizer_id?: string | null
          first_published_at?: string | null
          first_submission_at?: string | null
          id?: string
          invited_at?: string | null
          kind?: string
          last_contacted_at?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          organization?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["reel_prospect_stage"]
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reel_events: {
        Row: {
          category: string | null
          city: string | null
          created_at: string
          creator_id: string
          cycle: number
          duration_seconds: number | null
          environment: Database["public"]["Enums"]["analytics_environment"]
          event_key: string
          event_type: Database["public"]["Enums"]["reel_event_type"]
          id: string
          is_owner_view: boolean
          is_preview: boolean
          is_staff_view: boolean
          metadata: NonNullable<Json>
          occurred_at: string
          placement: string
          position_pct: number | null
          reel_id: string
          referrer_kind: string | null
          session_id: string
          state: string | null
          surface: string
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          view_id: string | null
          watch_seconds: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          city?: string | null
          created_at?: string
          creator_id: string
          cycle?: number
          duration_seconds?: number | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_key: string
          event_type: Database["public"]["Enums"]["reel_event_type"]
          id?: string
          is_owner_view?: boolean
          is_preview?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          occurred_at?: string
          placement?: string
          position_pct?: number | null
          reel_id: string
          referrer_kind?: string | null
          session_id: string
          state?: string | null
          surface?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          view_id?: string | null
          watch_seconds?: number
        }
        Update: {
          category?: string | null
          city?: string | null
          created_at?: string
          creator_id?: string
          cycle?: number
          duration_seconds?: number | null
          environment?: Database["public"]["Enums"]["analytics_environment"]
          event_key?: string
          event_type?: Database["public"]["Enums"]["reel_event_type"]
          id?: string
          is_owner_view?: boolean
          is_preview?: boolean
          is_staff_view?: boolean
          metadata?: NonNullable<Json>
          occurred_at?: string
          placement?: string
          position_pct?: number | null
          reel_id?: string
          referrer_kind?: string | null
          session_id?: string
          state?: string | null
          surface?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          view_id?: string | null
          watch_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "reel_events_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_likes: {
        Row: {
          created_at: string
          id: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reel_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_likes_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_moderation_notes: {
        Row: {
          author_id: string
          created_at: string
          id: string
          note: string
          reel_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          id?: string
          note: string
          reel_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          note?: string
          reel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_moderation_notes_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_placement_inventory: {
        Row: {
          capacity: number
          category: string | null
          city: string | null
          created_at: string
          id: string
          notes: string | null
          sellable: boolean
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          category?: string | null
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          sellable?: boolean
          state?: string | null
          updated_at?: string
        }
        Update: {
          capacity?: number
          category?: string | null
          city?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          sellable?: boolean
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reel_poster_policy_v1: {
        Row: {
          enforce_on_approve: boolean
          enforce_on_submit: boolean
          id: boolean
        }
        ComputedFields: never
        Insert: {
          enforce_on_approve?: boolean
          enforce_on_submit?: boolean
          id?: boolean
        }
        Update: {
          enforce_on_approve?: boolean
          enforce_on_submit?: boolean
          id?: boolean
        }
        Relationships: []
      }
      reel_poster_provenance_v1: {
        Row: {
          asset_id: string
          created_at: string
          created_by: string
          selected_seconds: number | null
          source: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          created_by: string
          selected_seconds?: number | null
          source: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          created_by?: string
          selected_seconds?: number | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_poster_provenance_v1_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: true
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_promotion_checkouts: {
        Row: {
          created_at: string
          environment: string
          expires_at: string
          id: string
          product_code: string
          promotion_id: string
          provider_customer_id: string | null
          provider_price_id: string | null
          provider_session_id: string | null
          reel_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          expires_at?: string
          id?: string
          product_code: string
          promotion_id: string
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_session_id?: string | null
          reel_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          expires_at?: string
          id?: string
          product_code?: string
          promotion_id?: string
          provider_customer_id?: string | null
          provider_price_id?: string | null
          provider_session_id?: string | null
          reel_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_promotion_checkouts_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "reel_promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reel_promotion_checkouts_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_promotion_products: {
        Row: {
          code: string
          created_at: string
          currency: string
          description: string | null
          duration_days: number
          is_active: boolean
          kind: Database["public"]["Enums"]["reel_promotion_kind"]
          name: string
          price_cents: number
          provider_price_live: string | null
          provider_price_sandbox: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          duration_days: number
          is_active?: boolean
          kind: Database["public"]["Enums"]["reel_promotion_kind"]
          name: string
          price_cents: number
          provider_price_live?: string | null
          provider_price_sandbox?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          duration_days?: number
          is_active?: boolean
          kind?: Database["public"]["Enums"]["reel_promotion_kind"]
          name?: string
          price_cents?: number
          provider_price_live?: string | null
          provider_price_sandbox?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      reel_promotions: {
        Row: {
          advertiser_name: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          category: string | null
          city: string | null
          created_at: string
          created_by: string | null
          creator_id: string | null
          currency: string
          disclosure_label: string | null
          ends_at: string | null
          environment: string
          id: string
          kind: Database["public"]["Enums"]["reel_promotion_kind"]
          price_cents: number
          product_code: string | null
          provider_session_id: string | null
          reason: string | null
          reel_id: string
          source: Database["public"]["Enums"]["reel_promotion_source"]
          sponsor_label: string | null
          starts_at: string | null
          state: string | null
          status: Database["public"]["Enums"]["reel_promotion_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advertiser_name?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          currency?: string
          disclosure_label?: string | null
          ends_at?: string | null
          environment?: string
          id?: string
          kind: Database["public"]["Enums"]["reel_promotion_kind"]
          price_cents?: number
          product_code?: string | null
          provider_session_id?: string | null
          reason?: string | null
          reel_id: string
          source?: Database["public"]["Enums"]["reel_promotion_source"]
          sponsor_label?: string | null
          starts_at?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["reel_promotion_status"]
          updated_at?: string
        }
        Update: {
          advertiser_name?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          category?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          currency?: string
          disclosure_label?: string | null
          ends_at?: string | null
          environment?: string
          id?: string
          kind?: Database["public"]["Enums"]["reel_promotion_kind"]
          price_cents?: number
          product_code?: string | null
          provider_session_id?: string | null
          reason?: string | null
          reel_id?: string
          source?: Database["public"]["Enums"]["reel_promotion_source"]
          sponsor_label?: string | null
          starts_at?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["reel_promotion_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_promotions_product_code_fkey"
            columns: ["product_code"]
            isOneToOne: false
            referencedRelation: "reel_promotion_products"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "reel_promotions_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reel_id: string
          resolution: string | null
          resolution_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reel_id: string
          resolution?: string | null
          resolution_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reel_id?: string
          resolution?: string | null
          resolution_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_reports_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_saves: {
        Row: {
          created_at: string
          id: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reel_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_saves_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reels: {
        Row: {
          approved_at: string | null
          archived_at: string | null
          business_id: string | null
          caption: string | null
          category: Database["public"]["Enums"]["reel_category"]
          city: string | null
          comments_count: number
          created_at: string
          deal_id: string | null
          duration_seconds: number | null
          embed_url: string | null
          event_id: string | null
          featured_end_at: string | null
          featured_start_at: string | null
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          likes_count: number
          location: string | null
          moderation_notes: string | null
          news_article_id: string | null
          original_url: string | null
          published_at: string | null
          rejection_reason: string | null
          reports_count: number
          reviewed_at: string | null
          reviewed_by: string | null
          rights_attested_at: string | null
          saves_count: number
          slug: string | null
          source_type: Database["public"]["Enums"]["reel_source"]
          sponsor_label: string | null
          state: string | null
          status: Database["public"]["Enums"]["reel_status"]
          submitted_at: string | null
          thumbnail_path: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
          user_id: string
          video_mime: string | null
          video_path: string | null
          video_url: string | null
          views_count: number
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          archived_at?: string | null
          business_id?: string | null
          caption?: string | null
          category: Database["public"]["Enums"]["reel_category"]
          city?: string | null
          comments_count?: number
          created_at?: string
          deal_id?: string | null
          duration_seconds?: number | null
          embed_url?: string | null
          event_id?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          hashtags?: string[]
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          likes_count?: number
          location?: string | null
          moderation_notes?: string | null
          news_article_id?: string | null
          original_url?: string | null
          published_at?: string | null
          rejection_reason?: string | null
          reports_count?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_attested_at?: string | null
          saves_count?: number
          slug?: string | null
          source_type?: Database["public"]["Enums"]["reel_source"]
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["reel_status"]
          submitted_at?: string | null
          thumbnail_path?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          user_id: string
          video_mime?: string | null
          video_path?: string | null
          video_url?: string | null
          views_count?: number
          youtube_id?: string | null
        }
        Update: {
          approved_at?: string | null
          archived_at?: string | null
          business_id?: string | null
          caption?: string | null
          category?: Database["public"]["Enums"]["reel_category"]
          city?: string | null
          comments_count?: number
          created_at?: string
          deal_id?: string | null
          duration_seconds?: number | null
          embed_url?: string | null
          event_id?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          hashtags?: string[]
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          likes_count?: number
          location?: string | null
          moderation_notes?: string | null
          news_article_id?: string | null
          original_url?: string | null
          published_at?: string | null
          rejection_reason?: string | null
          reports_count?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_attested_at?: string | null
          saves_count?: number
          slug?: string | null
          source_type?: Database["public"]["Enums"]["reel_source"]
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["reel_status"]
          submitted_at?: string | null
          thumbnail_path?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          video_mime?: string | null
          video_path?: string | null
          video_url?: string | null
          views_count?: number
          youtube_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reels_business_fk"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reels_deal_fk"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reels_deal_fk"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_active_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reels_deal_fk"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals_public_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reels_event_fk"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reels_news_article_id_fkey"
            columns: ["news_article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      reels_pilot_settings: {
        Row: {
          commercial_owner: string | null
          escalation_owner: string | null
          id: boolean
          max_open_reports: number
          max_pending_queue: number
          max_sponsored_share: number
          max_top_creator_share: number
          moderation_owner: string | null
          pilot_audience_scope: string
          pilot_ends_at: string | null
          pilot_market_city: string | null
          pilot_market_state: string | null
          pilot_started_at: string | null
          target_active_categories: number
          target_active_creators: number
          target_approved_reels: number
          target_external_creators: number
          target_market_reels: number
          target_reels_last_7d: number
          target_repeat_creators: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          commercial_owner?: string | null
          escalation_owner?: string | null
          id?: boolean
          max_open_reports?: number
          max_pending_queue?: number
          max_sponsored_share?: number
          max_top_creator_share?: number
          moderation_owner?: string | null
          pilot_audience_scope?: string
          pilot_ends_at?: string | null
          pilot_market_city?: string | null
          pilot_market_state?: string | null
          pilot_started_at?: string | null
          target_active_categories?: number
          target_active_creators?: number
          target_approved_reels?: number
          target_external_creators?: number
          target_market_reels?: number
          target_reels_last_7d?: number
          target_repeat_creators?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          commercial_owner?: string | null
          escalation_owner?: string | null
          id?: boolean
          max_open_reports?: number
          max_pending_queue?: number
          max_sponsored_share?: number
          max_top_creator_share?: number
          moderation_owner?: string | null
          pilot_audience_scope?: string
          pilot_ends_at?: string | null
          pilot_market_city?: string | null
          pilot_market_state?: string | null
          pilot_started_at?: string | null
          target_active_categories?: number
          target_active_creators?: number
          target_approved_reels?: number
          target_external_creators?: number
          target_market_reels?: number
          target_reels_last_7d?: number
          target_repeat_creators?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      regions: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      resumes: {
        Row: {
          created_at: string
          file_name: string
          file_url: string
          id: string
          is_primary: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_url: string
          id?: string
          is_primary?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_url?: string
          id?: string
          is_primary?: boolean
          user_id?: string
        }
        Relationships: []
      }
      review_responses: {
        Row: {
          body: string
          business_id: string
          created_at: string
          id: string
          owner_id: string
          review_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id: string
          created_at?: string
          id?: string
          owner_id: string
          review_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          business_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          review_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_responses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_responses_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: true
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          body: string
          business_id: string
          created_at: string
          id: string
          rating: number
          status: Database["public"]["Enums"]["moderation_status"]
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id: string
          created_at?: string
          id?: string
          rating: number
          status?: Database["public"]["Enums"]["moderation_status"]
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          business_id?: string
          created_at?: string
          id?: string
          rating?: number
          status?: Database["public"]["Enums"]["moderation_status"]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_jobs: {
        Row: {
          created_at: string
          id: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_listings: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_listings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "classifieds_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      screener_questions: {
        Row: {
          id: string
          job_id: string
          options: Json | null
          question: string
          question_type: string
          required: boolean
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          job_id: string
          options?: Json | null
          question: string
          question_type?: string
          required?: boolean
          sort_order?: number
        }
        Update: {
          id?: string
          job_id?: string
          options?: Json | null
          question?: string
          question_type?: string
          required?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      search_events: {
        Row: {
          city: string | null
          client_id: string | null
          client_ts: string
          created_at: string
          id: string
          item_id: string
          policy_version: string | null
          position: number | null
          query: string
          request_id: string | null
          schema_version: number
          section: string
          state: string | null
          surface: string
          title: string | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          client_id?: string | null
          client_ts?: string
          created_at?: string
          id?: string
          item_id: string
          policy_version?: string | null
          position?: number | null
          query?: string
          request_id?: string | null
          schema_version?: number
          section: string
          state?: string | null
          surface: string
          title?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          city?: string | null
          client_id?: string | null
          client_ts?: string
          created_at?: string
          id?: string
          item_id?: string
          policy_version?: string | null
          position?: number | null
          query?: string
          request_id?: string | null
          schema_version?: number
          section?: string
          state?: string | null
          surface?: string
          title?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      search_index: {
        Row: {
          city: string | null
          description: string | null
          entity_id: string
          entity_type: string
          id: string
          slug: string | null
          tags: string[]
          title: string
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          description?: string | null
          entity_id: string
          entity_type: string
          id?: string
          slug?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          weight?: number
        }
        Update: {
          city?: string | null
          description?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          slug?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      seller_profiles: {
        Row: {
          avatar_url: string | null
          badge: Database["public"]["Enums"]["seller_badge"]
          bio: string | null
          business_verified: boolean
          city: string | null
          cohort: string
          created_at: string
          display_name: string | null
          email_verified: boolean
          id: string
          identity_verified: boolean
          listings_count: number
          member_since: string
          phone_verified: boolean
          rating: number
          response_rate: number
          state: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          badge?: Database["public"]["Enums"]["seller_badge"]
          bio?: string | null
          business_verified?: boolean
          city?: string | null
          cohort?: string
          created_at?: string
          display_name?: string | null
          email_verified?: boolean
          id?: string
          identity_verified?: boolean
          listings_count?: number
          member_since?: string
          phone_verified?: boolean
          rating?: number
          response_rate?: number
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          badge?: Database["public"]["Enums"]["seller_badge"]
          bio?: string | null
          business_verified?: boolean
          city?: string | null
          cohort?: string
          created_at?: string
          display_name?: string | null
          email_verified?: boolean
          id?: string
          identity_verified?: boolean
          listings_count?: number
          member_since?: string
          phone_verified?: boolean
          rating?: number
          response_rate?: number
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      seller_verification_requests: {
        Row: {
          created_at: string
          id: string
          kind: string
          notes: string | null
          proof_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["moderation_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          notes?: string | null
          proof_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          notes?: string | null
          proof_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["moderation_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      states: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          is_featured: boolean
          latitude: number | null
          longitude: number | null
          name: string
          region_id: string | null
          seo_description: string | null
          seo_title: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          region_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          region_id?: string | null
          seo_description?: string | null
          seo_title?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "states_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategories: {
        Row: {
          category_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          business_id: string
          created_at: string
          current_period_end: string | null
          id: string
          plan: string
          provider: string | null
          provider_subscription_id: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          created_at: string
          group_name: string | null
          id: string
          is_active: boolean
          name: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_name?: string | null
          id?: string
          is_active?: boolean
          name: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          group_name?: string | null
          id?: string
          is_active?: boolean
          name?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_media_preferences: {
        Row: {
          reels_audio_on: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          reels_audio_on?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          reels_audio_on?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      venue_rows: {
        Row: {
          id: string
          label: string
          section_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          section_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          label?: string
          section_id?: string
          sort_order?: number
        }
        Relationships: []
      }
      venue_seats: {
        Row: {
          id: string
          is_available: boolean
          price_cents: number | null
          row_id: string
          seat_number: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_available?: boolean
          price_cents?: number | null
          row_id: string
          seat_number: string
        }
        Update: {
          id?: string
          is_available?: boolean
          price_cents?: number | null
          row_id?: string
          seat_number?: string
        }
        Relationships: []
      }
      venue_sections: {
        Row: {
          created_at: string
          id: string
          name: string
          price_cents: number
          sort_order: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          price_cents?: number
          sort_order?: number
          venue_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          price_cents?: number
          sort_order?: number
          venue_id?: string
        }
        Relationships: []
      }
      video_moderation_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          notes: string | null
          video_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          notes?: string | null
          video_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_moderation_logs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_moderation_logs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos_public_v"
            referencedColumns: ["id"]
          },
        ]
      }
      video_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_reports_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_reports_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos_public_v"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          archived_at: string | null
          business_id: string | null
          canonical_url: string | null
          category: Database["public"]["Enums"]["video_category"]
          channel_id: string | null
          channel_name: string | null
          city: string | null
          created_at: string
          deal_id: string | null
          description: string | null
          duration_seconds: number | null
          editor_id: string | null
          embed_url: string | null
          event_id: string | null
          external_video_id: string | null
          featured_end_at: string | null
          featured_start_at: string | null
          id: string
          is_featured: boolean
          is_sponsored: boolean
          last_synced_at: string | null
          location: string | null
          news_article_id: string | null
          original_url: string | null
          provider: string
          provider_channel_name: string | null
          provider_description: string | null
          provider_duration_seconds: number | null
          provider_published_at: string | null
          provider_sync_error: string | null
          provider_sync_status: string
          provider_synced_at: string | null
          provider_thumbnail: string | null
          provider_title: string | null
          published_at: string | null
          publisher_name: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          slug: string | null
          sort_weight: number
          source: string
          source_type: Database["public"]["Enums"]["video_source_type"]
          sponsor_label: string | null
          state: string | null
          status: Database["public"]["Enums"]["video_status"]
          submitted_at: string | null
          submitter_email: string | null
          submitter_id: string | null
          submitter_name: string | null
          submitter_phone: string | null
          tags: string[]
          thumbnail: string | null
          title: string
          updated_at: string
          url: string | null
          view_count: number
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          business_id?: string | null
          canonical_url?: string | null
          category?: Database["public"]["Enums"]["video_category"]
          channel_id?: string | null
          channel_name?: string | null
          city?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          editor_id?: string | null
          embed_url?: string | null
          event_id?: string | null
          external_video_id?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          last_synced_at?: string | null
          location?: string | null
          news_article_id?: string | null
          original_url?: string | null
          provider?: string
          provider_channel_name?: string | null
          provider_description?: string | null
          provider_duration_seconds?: number | null
          provider_published_at?: string | null
          provider_sync_error?: string | null
          provider_sync_status?: string
          provider_synced_at?: string | null
          provider_thumbnail?: string | null
          provider_title?: string | null
          published_at?: string | null
          publisher_name?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug?: string | null
          sort_weight?: number
          source?: string
          source_type?: Database["public"]["Enums"]["video_source_type"]
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["video_status"]
          submitted_at?: string | null
          submitter_email?: string | null
          submitter_id?: string | null
          submitter_name?: string | null
          submitter_phone?: string | null
          tags?: string[]
          thumbnail?: string | null
          title: string
          updated_at?: string
          url?: string | null
          view_count?: number
          youtube_id?: string | null
        }
        Update: {
          archived_at?: string | null
          business_id?: string | null
          canonical_url?: string | null
          category?: Database["public"]["Enums"]["video_category"]
          channel_id?: string | null
          channel_name?: string | null
          city?: string | null
          created_at?: string
          deal_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          editor_id?: string | null
          embed_url?: string | null
          event_id?: string | null
          external_video_id?: string | null
          featured_end_at?: string | null
          featured_start_at?: string | null
          id?: string
          is_featured?: boolean
          is_sponsored?: boolean
          last_synced_at?: string | null
          location?: string | null
          news_article_id?: string | null
          original_url?: string | null
          provider?: string
          provider_channel_name?: string | null
          provider_description?: string | null
          provider_duration_seconds?: number | null
          provider_published_at?: string | null
          provider_sync_error?: string | null
          provider_sync_status?: string
          provider_synced_at?: string | null
          provider_thumbnail?: string | null
          provider_title?: string | null
          published_at?: string | null
          publisher_name?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug?: string | null
          sort_weight?: number
          source?: string
          source_type?: Database["public"]["Enums"]["video_source_type"]
          sponsor_label?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["video_status"]
          submitted_at?: string | null
          submitter_email?: string | null
          submitter_id?: string | null
          submitter_name?: string | null
          submitter_phone?: string | null
          tags?: string[]
          thumbnail?: string | null
          title?: string
          updated_at?: string
          url?: string | null
          view_count?: number
          youtube_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_news_article_fk"
            columns: ["news_article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      deals_active_v: {
        Row: {
          business_id: string | null
          business_name: string | null
          category_slug: string | null
          city: string | null
          ends_at: string | null
          id: string | null
          image: string | null
          images: Json | null
          published_at: string | null
          starts_at: string | null
          state: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "deals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      deals_public_v: {
        Row: {
          address: string | null
          business_address: string | null
          business_city: string | null
          business_id: string | null
          business_latitude: number | null
          business_logo: string | null
          business_longitude: number | null
          business_name: string | null
          business_slug: string | null
          business_state: string | null
          business_verified: boolean | null
          business_website: string | null
          category_name: string | null
          category_slug: string | null
          city: string | null
          coupon_code: string | null
          created_at: string | null
          deal_type: Database["public"]["Enums"]["deal_type"] | null
          description: string | null
          discount_label: string | null
          discount_pct: number | null
          ends_at: string | null
          featured_end_at: string | null
          featured_source: string | null
          featured_start_at: string | null
          fine_print: string | null
          id: string | null
          image: string | null
          image_path: string | null
          images: Json | null
          is_featured: boolean | null
          latitude: number | null
          longitude: number | null
          neighborhood: string | null
          original_price_cents: number | null
          price_cents: number | null
          published_at: string | null
          search_vector: unknown
          short_description: string | null
          slug: string | null
          starts_at: string | null
          state: string | null
          terms: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "deals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs_qualifying_supply_v: {
        Row: {
          application_count: number | null
          category_slug: string | null
          city: string | null
          city_key: string | null
          employer_id: string | null
          expires_at: string | null
          id: string | null
          posted_at: string | null
          state: string | null
          view_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      news_events_clean: {
        Row: {
          article_id: string | null
          author_id: string | null
          category_slug: string | null
          created_at: string | null
          environment:
            | Database["public"]["Enums"]["analytics_environment"]
            | null
          event_type: Database["public"]["Enums"]["news_event_type"] | null
          filter_key: string | null
          geo_scope: string | null
          id: number | null
          is_bot: boolean | null
          is_staff_view: boolean | null
          metadata: Json | null
          normalized_query: string | null
          occurred_at: string | null
          position: number | null
          referrer_kind: string | null
          result_count: number | null
          search_query: string | null
          session_id: string | null
          state_code: string | null
          surface: string | null
          target_id: string | null
          target_kind: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          zero_result: boolean | null
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          author_id?: string | null
          category_slug?: string | null
          created_at?: string | null
          environment?:
            | Database["public"]["Enums"]["analytics_environment"]
            | null
          event_type?: Database["public"]["Enums"]["news_event_type"] | null
          filter_key?: string | null
          geo_scope?: string | null
          id?: number | null
          is_bot?: boolean | null
          is_staff_view?: boolean | null
          metadata?: Json | null
          normalized_query?: string | null
          occurred_at?: string | null
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string | null
          state_code?: string | null
          surface?: string | null
          target_id?: string | null
          target_kind?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Update: {
          article_id?: string | null
          author_id?: string | null
          category_slug?: string | null
          created_at?: string | null
          environment?:
            | Database["public"]["Enums"]["analytics_environment"]
            | null
          event_type?: Database["public"]["Enums"]["news_event_type"] | null
          filter_key?: string | null
          geo_scope?: string | null
          id?: number | null
          is_bot?: boolean | null
          is_staff_view?: boolean | null
          metadata?: Json | null
          normalized_query?: string | null
          occurred_at?: string | null
          position?: number | null
          referrer_kind?: string | null
          result_count?: number | null
          search_query?: string | null
          session_id?: string | null
          state_code?: string | null
          surface?: string | null
          target_id?: string | null
          target_kind?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          zero_result?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "news_events_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      videos_public_v: {
        Row: {
          business_id: string | null
          canonical_url: string | null
          category: string | null
          channel_name: string | null
          city: string | null
          deal_id: string | null
          description: string | null
          duration_seconds: number | null
          embed_url: string | null
          event_id: string | null
          external_video_id: string | null
          id: string | null
          is_featured: boolean | null
          is_sponsored: boolean | null
          location: string | null
          news_article_id: string | null
          provider: string | null
          published_at: string | null
          publisher_name: string | null
          slug: string | null
          sort_weight: number | null
          source_type: string | null
          sponsor_label: string | null
          state: string | null
          tags: string[] | null
          thumbnail: string | null
          title: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          canonical_url?: string | null
          category?: never
          channel_name?: string | null
          city?: string | null
          deal_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          embed_url?: string | null
          event_id?: string | null
          external_video_id?: string | null
          id?: string | null
          is_featured?: boolean | null
          is_sponsored?: boolean | null
          location?: string | null
          news_article_id?: string | null
          provider?: string | null
          published_at?: string | null
          publisher_name?: string | null
          slug?: string | null
          sort_weight?: number | null
          source_type?: never
          sponsor_label?: string | null
          state?: string | null
          tags?: string[] | null
          thumbnail?: string | null
          title?: string | null
          view_count?: number | null
        }
        Update: {
          business_id?: string | null
          canonical_url?: string | null
          category?: never
          channel_name?: string | null
          city?: string | null
          deal_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          embed_url?: string | null
          event_id?: string | null
          external_video_id?: string | null
          id?: string | null
          is_featured?: boolean | null
          is_sponsored?: boolean | null
          location?: string | null
          news_article_id?: string | null
          provider?: string | null
          published_at?: string | null
          publisher_name?: string | null
          slug?: string | null
          sort_weight?: number | null
          source_type?: never
          sponsor_label?: string | null
          state?: string | null
          tags?: string[] | null
          thumbnail?: string | null
          title?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_news_article_fk"
            columns: ["news_article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      account_deals_ensure_prospect_v1: {
        Args: {
          _business_id: string
          _note?: string
          _priority?: number
          _source?: string
          _stage?: string
        }
        Returns: Json
      }
      account_events_import_row_v1: {
        Args: { _payload: Json }
        Returns: string
      }
      account_hub_module_summary_v1: {
        Args: { _module: string }
        Returns: Json
      }
      account_hub_summary_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      account_privacy_request_v1: { Args: { _kind: string }; Returns: string }
      account_pro_hint_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      account_profile_ensure_v1: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      account_security_action_tables_v1: {
        Args: { _action: string }
        Returns: string[]
      }
      account_security_actor_active_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      account_security_approve_v1: {
        Args: { _action: string; _target: Json }
        Returns: string
      }
      account_security_consume_v1: {
        Args: { _action: string; _target: Json }
        Returns: undefined
      }
      account_security_fresh_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      account_security_owner_row_v1: {
        Args: { _new: Json; _old: Json; _op: string; _table: string }
        Returns: boolean
      }
      account_security_require_v1: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      account_security_session_valid_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      account_security_summary_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      account_security_target_v1: {
        Args: { _action: string; _target: Json }
        Returns: Json
      }
      actor_public_v1: {
        Args: { _actor_ids: string[] }
        Returns: {
          actor_id: string
          display_name: string
          kind: string
        }[]
      }
      admin_billing_health: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_billing_reconciliation: {
        Args: Record<PropertyKey, never>
        Returns: {
          billing_status: string
          business_id: string
          business_name: string
          detail: string
          effective_plan: string
          issue: string
          plan_source: string
        }[]
      }
      admin_billing_simulate_payment_failure: {
        Args: { _business_id: string; _grace_days?: number; _mode: string }
        Returns: Json
      }
      admin_billing_simulation_targets: {
        Args: Record<PropertyKey, never>
        Returns: {
          billing_interval: Database["public"]["Enums"]["billing_interval"]
          billing_status: Database["public"]["Enums"]["billing_state"]
          business_id: string
          business_name: string
          current_period_end: string
          effective_plan: string
          grace_until: string
          listing_status: string
          plan_code: string
          subscription_id: string
        }[]
      }
      admin_billing_support_view: {
        Args: { _business_id: string }
        Returns: Json
      }
      admin_business_commercial: {
        Args: { _business_id: string }
        Returns: Json
      }
      admin_business_internal_notes: {
        Args: { _ids: string[] }
        Returns: {
          admin_notes: string
          business_id: string
          sales_notes: string
        }[]
      }
      admin_claim_approve: {
        Args: { _allow_transfer?: boolean; _claim_id: string; _notes?: string }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_claim_begin_review: {
        Args: { _claim_id: string }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_claim_cancel: {
        Args: { _claim_id: string; _reason: string }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_claim_queue: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _stale_only?: boolean
          _statuses?: string[]
        }
        Returns: {
          admin_notes: string
          business_city: string
          business_email: string
          business_id: string
          business_name: string
          business_phone: string
          business_slug: string
          business_state: string
          business_verified: boolean
          business_website: string
          claimant_name: string
          created_at: string
          current_owner_id: string
          current_owner_name: string
          decision_reason: string
          email: string
          evidence_paths: string[]
          expires_at: string
          full_name: string
          id: string
          is_transfer_request: boolean
          listing_status: string
          message: string
          phone: string
          proof_url: string
          relationship: string
          review_started_at: string
          reviewed_at: string
          reviewed_by: string
          reviewer_name: string
          risk_flags: Json
          staff_findings: string
          status: string
          user_id: string
          verification_method: string
          verification_request_reason: string
          verification_requested_at: string
          verification_responded_at: string
          verification_response: string
        }[]
      }
      admin_claim_reject: {
        Args: { _claim_id: string; _findings?: string; _reason: string }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_claim_request_verification: {
        Args: {
          _claim_id: string
          _method?: Database["public"]["Enums"]["claim_verification_method"]
          _reason: string
        }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_commercial_kpis: { Args: { _days?: number }; Returns: Json }
      admin_commercial_opportunities: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          actions: number
          business_id: string
          category: string
          city: string
          effective_plan: string
          featured: boolean
          impressions: number
          leads: number
          name: string
          profile_views: number
          signal: string
          slug: string
          state: string
          verified: boolean
        }[]
      }
      admin_create_support_ticket: {
        Args: {
          _business_id: string
          _detail?: string
          _kind: string
          _priority?: string
          _requester?: string
          _subject: string
        }
        Returns: Json
      }
      admin_deals_activation_overview: {
        Args: { _days?: number }
        Returns: Json
      }
      admin_deals_approve: {
        Args: { _deal_id: string; _note?: string }
        Returns: undefined
      }
      admin_deals_archive: {
        Args: { _deal_id: string; _reason?: string }
        Returns: undefined
      }
      admin_deals_assign_prospect: {
        Args: { _assignee: string; _business_id: string }
        Returns: Json
      }
      admin_deals_business_detail: {
        Args: { _business_id: string }
        Returns: Json
      }
      admin_deals_expire: {
        Args: { _deal_id: string; _reason?: string }
        Returns: undefined
      }
      admin_deals_followups: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_deals_invite_business: {
        Args: {
          _business_id: string
          _email?: string
          _name?: string
          _note?: string
          _ttl_days?: number
        }
        Returns: Json
      }
      admin_deals_log_outreach: {
        Args: {
          _business_id: string
          _channel: string
          _next_follow_up?: string
          _note?: string
          _outcome: string
        }
        Returns: Json
      }
      admin_deals_performance: { Args: { _days?: number }; Returns: Json }
      admin_deals_pilot_readiness: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_deals_prospects: {
        Args: {
          _assigned?: string
          _category?: string
          _city?: string
          _exclude_active?: boolean
          _limit?: number
          _offset?: number
          _only_qualified?: boolean
          _q?: string
          _stage?: string
          _state?: string
        }
        Returns: Json
      }
      admin_deals_reject: {
        Args: { _deal_id: string; _reason: string }
        Returns: undefined
      }
      admin_deals_revoke_invitation: {
        Args: { _invitation_id: string; _reason?: string }
        Returns: Json
      }
      admin_deals_set_featured: {
        Args: {
          _deal_id: string
          _end?: string
          _featured: boolean
          _start?: string
        }
        Returns: undefined
      }
      admin_deals_set_launch_settings: {
        Args: { _payload: Json }
        Returns: Json
      }
      admin_deals_supply_gaps: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_deals_upsert_prospect: {
        Args: {
          _business_id: string
          _note?: string
          _priority?: number
          _source?: string
          _stage?: string
        }
        Returns: Json
      }
      admin_directory_assign_replacement_v1: {
        Args: {
          _asset_version: number
          _candidate: string
          _expected_reference: string
          _expected_revision: string
          _expected_status: string
          _listing: string
          _role: string
        }
        Returns: Json
      }
      admin_directory_demand_gaps: {
        Args: {
          _days?: number
          _dimension?: string
          _environment?: string
          _limit?: number
        }
        Returns: {
          demand: number
          label: string
          supply: number
          zero_result_demand: number
        }[]
      }
      admin_directory_offers_internal: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          notes: string
        }[]
      }
      admin_directory_opportunities: {
        Args: {
          _assigned_to?: string
          _category?: string
          _city?: string
          _claimed?: boolean
          _days?: number
          _limit?: number
          _plan?: string
          _status?: string
          _tier?: string
        }
        Returns: Json
      }
      admin_directory_overview: {
        Args: { _days?: number; _environment?: string }
        Returns: {
          actions: number
          impressions: number
          leads: number
          prev_actions: number
          prev_leads: number
          prev_profile_views: number
          prev_searches: number
          profile_views: number
          searches: number
          started_at: string
          unique_sessions: number
          zero_result_searches: number
        }[]
      }
      admin_directory_top_businesses: {
        Args: { _days?: number; _environment?: string; _limit?: number }
        Returns: {
          actions: number
          business_id: string
          category: string
          city: string
          conversion: number
          ctr: number
          impressions: number
          leads: number
          name: string
          plan: string
          profile_views: number
          slug: string
          state: string
          verified: boolean
        }[]
      }
      admin_directory_top_queries: {
        Args: {
          _days?: number
          _environment?: string
          _limit?: number
          _zero_only?: boolean
        }
        Returns: {
          avg_results: number
          query: string
          searches: number
          zero_results: number
        }[]
      }
      admin_enroll_founding_business: {
        Args: {
          _business_id: string
          _note?: string
          _offer_code?: string
          _reason?: string
        }
        Returns: Json
      }
      admin_event_clear_featured: {
        Args: { _event_id: string }
        Returns: boolean
      }
      admin_event_set_featured: {
        Args: {
          _event_id: string
          _from?: string
          _note?: string
          _until?: string
        }
        Returns: boolean
      }
      admin_events_activation_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_events_create_event: { Args: { _payload: Json }; Returns: string }
      admin_events_featured_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: Database["public"]["Enums"]["event_category"]
          city: string
          featured_from: string
          featured_note: string
          featured_until: string
          id: string
          slug: string
          starts_at: string
          title: string
          window_state: string
        }[]
      }
      admin_events_import_stage: {
        Args: { _rows: Json; _source?: string }
        Returns: Json
      }
      admin_events_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          category: Database["public"]["Enums"]["event_category"] | null
          city: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          note: string | null
          opened_at: string | null
          organizer_id: string | null
          organizer_name: string
          state: string | null
          status: Database["public"]["Enums"]["event_invitation_status"]
          token: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "event_organizer_invitations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_events_invite_organizer: {
        Args: {
          _category?: Database["public"]["Enums"]["event_category"]
          _city?: string
          _email: string
          _note?: string
          _organizer_name: string
          _state?: string
        }
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          category: Database["public"]["Enums"]["event_category"] | null
          city: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          note: string | null
          opened_at: string | null
          organizer_id: string | null
          organizer_name: string
          state: string | null
          status: Database["public"]["Enums"]["event_invitation_status"]
          token: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "event_organizer_invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_events_notifications: {
        Args: { _status?: string }
        Returns: {
          attempts: number
          created_at: string
          event_id: string | null
          id: string
          invitation_id: string | null
          kind: string
          last_attempt_at: string | null
          last_error: string | null
          organizer_id: string | null
          payload: NonNullable<Json>
          recipient: string
          sent_at: string | null
          status: string
          subject: string
        }[]
        SetofOptions: {
          from: "*"
          to: "event_notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_events_organizer_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
          phone: string
        }[]
      }
      admin_events_organizer_pipeline: {
        Args: Record<PropertyKey, never>
        Returns: {
          activated_at: string
          business_id: string
          city: string
          created_at: string
          email: string
          id: string
          is_active: boolean
          last_event_at: string
          live_events: number
          name: string
          pending_events: number
          slug: string
          stage: string
          total_events: number
          verification_state: Database["public"]["Enums"]["organizer_verification_state"]
        }[]
      }
      admin_events_performance: {
        Args: { _days?: number }
        Returns: {
          category: Database["public"]["Enums"]["event_category"]
          city: string
          detail_views: number
          event_id: string
          impressions: number
          organizer_name: string
          registration_clicks: number
          saves: number
          shares: number
          starts_at: string
          title: string
        }[]
      }
      admin_events_promotion_interest: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_email: string
          created_at: string
          event_id: string
          event_title: string
          id: string
          notes: string
          organizer_id: string
          organizer_name: string
          package_interest: string
          status: string
        }[]
      }
      admin_events_queue: {
        Args: { _moderation_status?: string }
        Returns: {
          business_name: string
          cancelled_at: string
          category: string
          city: string
          correction_notes: string
          cover_image: string
          description: string
          ends_at: string
          external_url: string
          id: string
          is_test: boolean
          is_virtual: boolean
          location: string
          moderation_status: string
          organizer_email: string
          organizer_id: string
          organizer_name: string
          organizer_slug: string
          organizer_verified: boolean
          rejection_reason: string
          reviewed_at: string
          reviewed_by: string
          slug: string
          starts_at: string
          state: string
          status: string
          submitted_at: string
          title: string
          virtual_url: string
        }[]
      }
      admin_events_retry_notification: {
        Args: { _id: string }
        Returns: boolean
      }
      admin_events_revoke_invitation: {
        Args: { _id: string }
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          category: Database["public"]["Enums"]["event_category"] | null
          city: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          note: string | null
          opened_at: string | null
          organizer_id: string | null
          organizer_name: string
          state: string | null
          status: Database["public"]["Enums"]["event_invitation_status"]
          token: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "event_organizer_invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_events_set_organizer_verification: {
        Args: {
          _note?: string
          _organizer_id: string
          _state: Database["public"]["Enums"]["organizer_verification_state"]
        }
        Returns: {
          activated_at: string | null
          avatar_url: string | null
          bio: string | null
          business_id: string | null
          created_at: string
          email: string | null
          entity_id: string | null
          id: string
          invited_by: string | null
          is_active: boolean
          name: string
          phone: string | null
          slug: string
          social_links: NonNullable<Json>
          updated_at: string
          user_id: string | null
          verification_note: string | null
          verification_state: Database["public"]["Enums"]["organizer_verification_state"]
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          website: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_organizers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_events_set_promotion_status: {
        Args: { _id: string; _status: string }
        Returns: boolean
      }
      admin_events_supply_gaps: {
        Args: Record<PropertyKey, never>
        Returns: {
          dimension: string
          label: string
          next_30_count: number
          organizers: number
          upcoming_count: number
        }[]
      }
      admin_events_venue_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
          phone: string
        }[]
      }
      admin_featured_campaigns_internal: {
        Args: Record<PropertyKey, never>
        Returns: {
          cancelled_by: string
          created_by: string
          id: string
          reason: string
        }[]
      }
      admin_featured_inventory_overview: {
        Args: { _days?: number }
        Returns: Json
      }
      admin_founding_members_internal: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_id: string
          internal_note: string
          reason: string
        }[]
      }
      admin_grant_business_entitlement: {
        Args: {
          _business_id: string
          _expires_at?: string
          _feature_key: string
          _reason?: string
          _starts_at?: string
          _value: Json
        }
        Returns: {
          business_id: string
          created_at: string
          expires_at: string | null
          feature_key: string
          granted_by: string | null
          id: string
          reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          source: string
          starts_at: string
          updated_at: string
          value: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "business_entitlement_overrides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_grant_complimentary_access: {
        Args: {
          _business_id: string
          _days?: number
          _kind: string
          _note?: string
          _reason?: string
        }
        Returns: Json
      }
      admin_grant_service_recovery: {
        Args: { _business_id: string; _days?: number; _reason?: string }
        Returns: Json
      }
      admin_jobs_activation_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_jobs_engagement: {
        Args: Record<PropertyKey, never>
        Returns: {
          applications: number
          apply_clicks: number
          employer_id: string
          employer_name: string
          expires_at: string
          featured_active: boolean
          job_id: string
          slug: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          views: number
        }[]
      }
      admin_jobs_funnel: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          stage: string
        }[]
      }
      admin_jobs_set_targets: { Args: { _payload: Json }; Returns: undefined }
      admin_jobs_supply_gaps: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_launch_health: { Args: { _days?: number }; Returns: Json }
      admin_launch_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_launch_price_book: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_launch_report: { Args: { _days?: number }; Returns: Json }
      admin_log_opportunity_activity: {
        Args: {
          _business_id: string
          _contacted_at?: string
          _follow_up_at?: string
          _kind: string
          _note?: string
          _outcome?: string
        }
        Returns: Json
      }
      admin_market_readiness: { Args: { _days?: number }; Returns: Json }
      admin_marketplace_category_performance: {
        Args: { _days?: number; _environment?: string; _limit?: number }
        Returns: {
          category_id: string
          category_name: string
          impressions: number
          inquiries: number
          inquiry_rate: number
          listing_views: number
          saves: number
          view_rate: number
        }[]
      }
      admin_marketplace_commercial_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_marketplace_grant_promotion: {
        Args: {
          _listing_id: string
          _product_code: string
          _reason?: string
          _source?: string
        }
        Returns: Json
      }
      admin_marketplace_launch_readiness: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_marketplace_location_performance: {
        Args: { _days?: number; _environment?: string; _limit?: number }
        Returns: {
          city: string
          inquiries: number
          listing_views: number
          sessions: number
          state: string
        }[]
      }
      admin_marketplace_overview: {
        Args: { _days?: number; _environment?: string }
        Returns: {
          impressions: number
          inquiries: number
          listing_views: number
          median_reply_minutes: number
          prev_inquiries: number
          prev_listing_views: number
          prev_searches: number
          replied_inquiries: number
          saves: number
          searches: number
          started_at: string
          unique_sessions: number
          zero_result_searches: number
        }[]
      }
      admin_marketplace_pilot_readiness: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_marketplace_placement_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: number
          capacity: number
          category_id: string
          category_name: string
          city: string
          id: string
          notes: string
          sellable: boolean
          state: string
          used: number
        }[]
      }
      admin_marketplace_promotion_report: {
        Args: { _days?: number }
        Returns: {
          active_now: number
          granted: number
          kind: string
          product_code: string
          purchases: number
          revenue_cents: number
        }[]
      }
      admin_marketplace_promotions: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          category_name: string
          city: string
          created_at: string
          effective: boolean
          ends_at: string
          id: string
          kind: string
          listing_id: string
          listing_status: string
          listing_title: string
          price_cents: number
          product_code: string
          seller_id: string
          source: string
          starts_at: string
          state: string
          status: string
        }[]
      }
      admin_marketplace_search_terms: {
        Args: {
          _days?: number
          _environment?: string
          _limit?: number
          _zero_only?: boolean
        }
        Returns: {
          avg_results: number
          query: string
          searches: number
          sessions: number
          zero_results: number
        }[]
      }
      admin_marketplace_seller_responsiveness: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          display_name: string
          inquiries: number
          median_reply_minutes: number
          replied: number
          reply_rate: number
          seller_user_id: string
          unanswered_over_48h: number
        }[]
      }
      admin_marketplace_set_launch_state: {
        Args: { _reason?: string; _state: string }
        Returns: Json
      }
      admin_marketplace_set_launch_switch: {
        Args: { _key: string; _reason?: string; _value: boolean }
        Returns: Json
      }
      admin_marketplace_set_placement_inventory: {
        Args: {
          _capacity: number
          _category_id: string
          _city: string
          _notes?: string
          _sellable: boolean
          _state: string
        }
        Returns: Json
      }
      admin_marketplace_set_seller_cohort: {
        Args: { _cohort: string; _reason: string; _seller_user_id: string }
        Returns: Json
      }
      admin_marketplace_supply_board: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_news_submission_convert: { Args: { _id: string }; Returns: Json }
      admin_news_submission_detail: { Args: { _id: string }; Returns: Json }
      admin_news_submission_review: {
        Args: { _action: string; _id: string; _note?: string }
        Returns: Json
      }
      admin_news_submissions: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _status?: Database["public"]["Enums"]["news_submission_status"]
        }
        Returns: Json
      }
      admin_packages_internal: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          internal_notes: string
        }[]
      }
      admin_performance_recovery: { Args: { _days?: number }; Returns: Json }
      admin_record_launch_baseline: {
        Args: { _days?: number; _label?: string }
        Returns: Json
      }
      admin_reels_add_note: {
        Args: { _note: string; _reel_id: string }
        Returns: string
      }
      admin_reels_analytics: {
        Args: { _days?: number; _environment?: string }
        Returns: Json
      }
      admin_reels_approve: {
        Args: { _expected_status?: string; _notes?: string; _reel_id: string }
        Returns: undefined
      }
      admin_reels_archive: {
        Args: { _expected_status?: string; _reason?: string; _reel_id: string }
        Returns: undefined
      }
      admin_reels_commercial_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_reels_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          all_reels: number
          approved: number
          archived: number
          draft: number
          open_reports: number
          pending: number
          rejected: number
        }[]
      }
      admin_reels_create_invitation: {
        Args: {
          _days?: number
          _invited_email?: string
          _invited_name: string
          _note?: string
          _prospect_id: string
        }
        Returns: Json
      }
      admin_reels_delete_prospect: { Args: { _id: string }; Returns: undefined }
      admin_reels_detail: { Args: { _reel_id: string }; Returns: Json }
      admin_reels_editorial_update: {
        Args: { _payload: Json; _reel_id: string }
        Returns: undefined
      }
      admin_reels_engagement: {
        Args: { _days?: number; _environment?: string }
        Returns: Json
      }
      admin_reels_grant_promotion: {
        Args: {
          _advertiser?: string
          _label?: string
          _product_code: string
          _reason?: string
          _reel_id: string
          _source?: string
        }
        Returns: string
      }
      admin_reels_invitations: { Args: { _status?: string }; Returns: Json }
      admin_reels_link_entities: {
        Args: {
          _business_id?: string
          _deal_id?: string
          _event_id?: string
          _news_article_id?: string
          _reel_id: string
        }
        Returns: undefined
      }
      admin_reels_log_outreach: {
        Args: {
          _channel: string
          _next_action?: string
          _next_action_at?: string
          _notes?: string
          _prospect_id: string
          _status: string
        }
        Returns: string
      }
      admin_reels_missing_posters_v1: {
        Args: {
          _category?: string
          _city?: string
          _limit?: number
          _offset?: number
          _q?: string
          _state?: string
        }
        Returns: Json
      }
      admin_reels_notes: {
        Args: { _reel_id: string }
        Returns: {
          author_id: string
          author_name: string
          created_at: string
          id: string
          note: string
        }[]
      }
      admin_reels_pilot_settings: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_reels_placement_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: number
          capacity: number
          category: string
          city: string
          id: string
          notes: string
          sellable: boolean
          state: string
          used: number
        }[]
      }
      admin_reels_promotion_delivery: {
        Args: { _promotion_id: string }
        Returns: Json
      }
      admin_reels_promotion_report: {
        Args: { _days?: number }
        Returns: {
          active_now: number
          granted: number
          kind: string
          product_code: string
          purchases: number
          revenue_cents: number
        }[]
      }
      admin_reels_promotions: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          advertiser_name: string
          category: string
          city: string
          created_at: string
          creator_id: string
          creator_name: string
          currency: string
          effective: boolean
          ends_at: string
          id: string
          kind: string
          price_cents: number
          product_code: string
          reason: string
          reel_id: string
          reel_status: string
          reel_title: string
          source: string
          sponsor_label: string
          starts_at: string
          state: string
          status: string
          thumbnail_path: string
        }[]
      }
      admin_reels_prospect_outreach: {
        Args: { _prospect_id: string }
        Returns: Json
      }
      admin_reels_prospects: {
        Args: { _q?: string; _stage?: string }
        Returns: Json
      }
      admin_reels_queue: {
        Args: {
          _category?: string
          _city?: string
          _creator?: string
          _limit?: number
          _offset?: number
          _q?: string
          _state?: string
          _status?: string
        }
        Returns: {
          archived_at: string
          business_id: string
          caption: string
          category: string
          city: string
          created_at: string
          creator_name: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          id: string
          is_featured: boolean
          is_resubmission: boolean
          is_sponsored: boolean
          location: string
          open_reports: number
          published_at: string
          rejection_count: number
          rejection_reason: string
          reviewed_at: string
          reviewed_by: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          status: string
          submitted_at: string
          thumbnail_path: string
          title: string
          total_count: number
          updated_at: string
          user_id: string
          video_path: string
          youtube_id: string
        }[]
      }
      admin_reels_reject: {
        Args: {
          _expected_status?: string
          _notes?: string
          _reason: string
          _reel_id: string
        }
        Returns: undefined
      }
      admin_reels_reports: {
        Args: { _limit?: number; _offset?: number; _status?: string }
        Returns: {
          created_at: string
          details: string
          id: string
          reason: string
          reel_id: string
          reel_open_reports: number
          reel_slug: string
          reel_status: string
          reel_thumbnail_path: string
          reel_title: string
          resolution: string
          resolution_notes: string
          reviewed_at: string
          reviewer_name: string
          status: string
          total_count: number
        }[]
      }
      admin_reels_resolve_report: {
        Args: { _notes?: string; _report_id: string; _resolution: string }
        Returns: undefined
      }
      admin_reels_revoke_invitation: {
        Args: { _id: string }
        Returns: undefined
      }
      admin_reels_set_featured: {
        Args: {
          _end?: string
          _featured: boolean
          _reel_id: string
          _start?: string
        }
        Returns: undefined
      }
      admin_reels_set_pilot_settings: {
        Args: { _payload: Json }
        Returns: Json
      }
      admin_reels_set_placement_inventory: {
        Args: {
          _capacity: number
          _category: string
          _city: string
          _notes?: string
          _sellable: boolean
          _state: string
        }
        Returns: undefined
      }
      admin_reels_set_sponsored: {
        Args: { _label?: string; _reel_id: string; _sponsored: boolean }
        Returns: undefined
      }
      admin_reels_supply_gaps: { Args: { _limit?: number }; Returns: Json }
      admin_reels_timeline: {
        Args: { _reel_id: string }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          diff: Json
          id: string
        }[]
      }
      admin_reels_upsert_prospect: {
        Args: { _id?: string; _payload: Json }
        Returns: string
      }
      admin_retention_queue: { Args: { _days_ahead?: number }; Returns: Json }
      admin_revoke_business_entitlement: {
        Args: { _override_id: string; _reason?: string }
        Returns: {
          business_id: string
          created_at: string
          expires_at: string | null
          feature_key: string
          granted_by: string | null
          id: string
          reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          source: string
          starts_at: string
          updated_at: string
          value: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "business_entitlement_overrides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_revoke_business_ownership: {
        Args: { _business_id: string; _reason: string }
        Returns: {
          address: string | null
          admin_notes: string | null
          category: string
          city: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          email: string | null
          entity_id: string | null
          featured: boolean
          featured_ends_at: string | null
          featured_source: string | null
          featured_starts_at: string | null
          formatted_address: string | null
          gallery: NonNullable<Json>
          geocode_precision: string | null
          geocode_status: string
          geocoded_at: string | null
          hours: NonNullable<Json>
          id: string
          latitude: number | null
          logo: string | null
          longitude: number | null
          name: string
          neighborhood: string | null
          owner_id: string | null
          phone: string | null
          plan: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at: string | null
          plan_source: Database["public"]["Enums"]["commercial_source"]
          plan_started_at: string | null
          price_range: string | null
          primary_category_id: string | null
          rating: number | null
          reviews_count: number | null
          sales_notes: string | null
          search_vector: unknown
          slug: string
          social_links: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory: string | null
          tags: string[]
          updated_at: string
          verified: boolean
          website: string | null
          zip: string | null
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_business_featured: {
        Args: {
          _business_id: string
          _ends_at?: string
          _featured: boolean
          _reason?: string
          _source?: string
        }
        Returns: {
          address: string | null
          admin_notes: string | null
          category: string
          city: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          email: string | null
          entity_id: string | null
          featured: boolean
          featured_ends_at: string | null
          featured_source: string | null
          featured_starts_at: string | null
          formatted_address: string | null
          gallery: NonNullable<Json>
          geocode_precision: string | null
          geocode_status: string
          geocoded_at: string | null
          hours: NonNullable<Json>
          id: string
          latitude: number | null
          logo: string | null
          longitude: number | null
          name: string
          neighborhood: string | null
          owner_id: string | null
          phone: string | null
          plan: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at: string | null
          plan_source: Database["public"]["Enums"]["commercial_source"]
          plan_started_at: string | null
          price_range: string | null
          primary_category_id: string | null
          rating: number | null
          reviews_count: number | null
          sales_notes: string | null
          search_vector: unknown
          slug: string
          social_links: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory: string | null
          tags: string[]
          updated_at: string
          verified: boolean
          website: string | null
          zip: string | null
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_business_plan: {
        Args: {
          _business_id: string
          _expires_at?: string
          _plan: string
          _reason?: string
        }
        Returns: Json
      }
      admin_set_commercial_market: {
        Args: { _active: boolean; _city_id: string; _notes?: string }
        Returns: Json
      }
      admin_set_featured_market: {
        Args: {
          _capacity?: number
          _category_id: string
          _city_id: string
          _notes?: string
          _sellable?: boolean
        }
        Returns: Json
      }
      admin_set_founding_program: {
        Args: {
          _closes_at?: string
          _enabled?: boolean
          _min_completeness?: number
          _require_claimed?: boolean
          _target_slots?: number
        }
        Returns: Json
      }
      admin_set_launch_checklist_item: {
        Args: { _key: string; _notes?: string; _status: string }
        Returns: Json
      }
      admin_set_launch_switch: {
        Args: { _key: string; _reason?: string; _value: boolean }
        Returns: Json
      }
      admin_set_launch_target: {
        Args: { _key: string; _notes?: string; _target: number }
        Returns: Json
      }
      admin_set_opportunity_status: {
        Args: {
          _assigned_to?: string
          _business_id: string
          _next_follow_up_at?: string
          _status?: string
        }
        Returns: Json
      }
      admin_support_queue: { Args: { _status?: string }; Returns: Json }
      admin_transfer_business_ownership: {
        Args: {
          _business_id: string
          _claim_id?: string
          _new_owner_id: string
          _reason: string
        }
        Returns: {
          address: string | null
          admin_notes: string | null
          category: string
          city: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          email: string | null
          entity_id: string | null
          featured: boolean
          featured_ends_at: string | null
          featured_source: string | null
          featured_starts_at: string | null
          formatted_address: string | null
          gallery: NonNullable<Json>
          geocode_precision: string | null
          geocode_status: string
          geocoded_at: string | null
          hours: NonNullable<Json>
          id: string
          latitude: number | null
          logo: string | null
          longitude: number | null
          name: string
          neighborhood: string | null
          owner_id: string | null
          phone: string | null
          plan: Database["public"]["Enums"]["plan_tier"]
          plan_expires_at: string | null
          plan_source: Database["public"]["Enums"]["commercial_source"]
          plan_started_at: string | null
          price_range: string | null
          primary_category_id: string | null
          rating: number | null
          reviews_count: number | null
          sales_notes: string | null
          search_vector: unknown
          slug: string
          social_links: NonNullable<Json>
          state: string | null
          status: Database["public"]["Enums"]["listing_status"]
          subcategory: string | null
          tags: string[]
          updated_at: string
          verified: boolean
          website: string | null
          zip: string | null
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_update_support_ticket: {
        Args: {
          _assigned_to?: string
          _id: string
          _priority?: string
          _resolution?: string
          _status?: string
        }
        Returns: Json
      }
      admin_video_apply_provider_metadata: {
        Args: { _meta: Json; _video_id: string }
        Returns: Json
      }
      admin_video_approve: {
        Args: { _publish_at?: string; _video_id: string }
        Returns: undefined
      }
      admin_video_editorial_update: {
        Args: { _payload: Json; _video_id: string }
        Returns: string
      }
      admin_video_mark_provider_sync_failed: {
        Args: { _error: string; _status?: string; _video_id: string }
        Returns: Json
      }
      admin_video_reject: {
        Args: { _reason: string; _video_id: string }
        Returns: undefined
      }
      admin_video_set_featured: {
        Args: {
          _end?: string
          _featured: boolean
          _start?: string
          _video_id: string
        }
        Returns: undefined
      }
      admin_video_set_sponsored: {
        Args: { _label?: string; _sponsored: boolean; _video_id: string }
        Returns: undefined
      }
      admin_webhook_failures: { Args: { _limit?: number }; Returns: Json }
      analytics_is_internal_v1: { Args: { _uid: string }; Returns: boolean }
      analytics_is_measurement_staff_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      analytics_set_ingest_v1: { Args: { _enabled: boolean }; Returns: boolean }
      analytics_settings_get_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      billing_apply_subscription_state: {
        Args: {
          _billing_interval: Database["public"]["Enums"]["billing_interval"]
          _billing_status: Database["public"]["Enums"]["billing_state"]
          _business_id: string
          _cancel_at_period_end: boolean
          _canceled_at: string
          _current_period_end: string
          _current_period_start: string
          _environment: Database["public"]["Enums"]["billing_environment"]
          _grace_days?: number
          _payer_user_id: string
          _plan_code: string
          _provider: string
          _provider_customer_id: string
          _provider_price_id: string
          _provider_subscription_id: string
          _state_at: string
        }
        Returns: string
      }
      billing_abandon_directory_checkout_v1: { Args: { _id: string }; Returns: boolean }
      billing_authorize_checkout: {
        Args: {
          _billing_interval: Database["public"]["Enums"]["billing_interval"]
          _business_id: string
          _environment?: Database["public"]["Enums"]["billing_environment"]
          _plan_code: string
          _user_id: string
        }
        Returns: Json
      }
      billing_authorize_checkout_delegated_v1: {
        Args: {
          _billing_interval: Database["public"]["Enums"]["billing_interval"]
          _business_id: string
          _environment: Database["public"]["Enums"]["billing_environment"]
          _plan_code: string
        }
        Returns: Json
      }
      billing_authorize_portal: {
        Args: { _business_id: string; _user_id: string }
        Returns: Json
      }
      billing_authorize_portal_payer_v1: {
        Args: {
          _business_id: string
          _environment: Database["public"]["Enums"]["billing_environment"]
          _user_id: string
        }
        Returns: Json
      }
      billing_claim_webhook_event: {
        Args: {
          _environment: Database["public"]["Enums"]["billing_environment"]
          _event_created_at: string
          _event_type: string
          _object_id: string
          _provider_event_id: string
        }
        Returns: boolean
      }
      billing_delegate_checkout_options_v1: { Args: never; Returns: Json }
      billing_expire_subscriptions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      billing_finish_directory_checkout_v1: {
        Args: { _id: string; _provider_customer_id: string; _provider_session_id: string }
        Returns: boolean
      }
      billing_finish_webhook_event: {
        Args: { _error?: string; _provider_event_id: string; _status: string }
        Returns: undefined
      }
      billing_my_payer_subscriptions_v1: { Args: never; Returns: Json }
      billing_provision_business_featured: {
        Args: { _business_id: string }
        Returns: boolean
      }
      billing_provision_business_plan: {
        Args: { _business_id: string }
        Returns: string
      }
      billing_reserve_directory_checkout_v1: {
        Args: {
          _billing_interval: Database["public"]["Enums"]["billing_interval"]
          _business_id: string
          _environment: Database["public"]["Enums"]["billing_environment"]
          _plan_code: string
          _provider_price_id: string
          _user_id: string
        }
        Returns: Json
      }
      billing_upsert_customer: {
        Args: {
          _email: string
          _environment?: Database["public"]["Enums"]["billing_environment"]
          _provider_customer_id: string
          _user_id: string
        }
        Returns: string
      }
      business_completeness: { Args: { _business_id: string }; Returns: number }
      business_effective_plan: {
        Args: { _business_id: string }
        Returns: string
      }
      business_entitlement: {
        Args: { _business_id: string; _key: string }
        Returns: Json
      }
      business_entitlement_bool: {
        Args: { _business_id: string; _key: string }
        Returns: boolean
      }
      business_entitlement_int: {
        Args: { _business_id: string; _fallback?: number; _key: string }
        Returns: number
      }
      business_featured_effective: {
        Args: { _business_id: string }
        Returns: boolean
      }
      business_market: {
        Args: { _business_id: string }
        Returns: {
          category_id: string
          city_id: string
        }[]
      }
      business_open_now: {
        Args: { _hours: Json; _tz?: string }
        Returns: boolean
      }
      can_act_for_business: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_event: {
        Args: { _event_id: string; _user_id: string }
        Returns: boolean
      }
      can_read_business_metrics: {
        Args: { _business_id: string }
        Returns: boolean
      }
      can_view_candidate_pii: { Args: { _user_id: string }; Returns: boolean }
      cancel_featured_campaign: {
        Args: { _campaign_id: string; _immediate?: boolean; _reason?: string }
        Returns: Json
      }
      cancel_own_claim: {
        Args: { _claim_id: string; _reason?: string }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      compute_claim_risk_flags: { Args: { _claim_id: string }; Returns: Json }
      deals_accept_invitation: { Args: { _token: string }; Returns: Json }
      deals_activation_audit: {
        Args: {
          _action: string
          _actor: string
          _business_id: string
          _meta?: Json
        }
        Returns: undefined
      }
      deals_archive_own: { Args: { _deal_id: string }; Returns: undefined }
      deals_audit: {
        Args: {
          _action: string
          _actor: string
          _business_id: string
          _deal_id: string
          _meta?: Json
          _new: string
          _old: string
          _reason?: string
        }
        Returns: undefined
      }
      deals_business_phone: { Args: { _business_id: string }; Returns: string }
      deals_can_manage_media: {
        Args: { _business_id: string }
        Returns: boolean
      }
      deals_claim: {
        Args: { _deal_id: string }
        Returns: {
          business_id: string | null
          claim_code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          redeemed_at: string | null
          status: string
          user_id: string
          voucher_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "deal_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deals_clear_image: { Args: { _deal_id: string }; Returns: string }
      deals_expire_due: { Args: Record<PropertyKey, never>; Returns: number }
      deals_has_review_photo_v1: {
        Args: { _approved?: boolean; _deal: string; _owner: string }
        Returns: boolean
      }
      deals_invitation_preview: { Args: { _token: string }; Returns: Json }
      deals_is_publicly_live: { Args: { _deal_id: string }; Returns: boolean }
      deals_is_staff: { Args: { _user_id: string }; Returns: boolean }
      deals_is_test_record: {
        Args: { _business_name: string; _title: string }
        Returns: boolean
      }
      deals_log_event: {
        Args: {
          _business_id: string
          _deal_id: string
          _meta?: Json
          _surface?: string
          _type: Database["public"]["Enums"]["deal_event_type"]
          _user_id: string
        }
        Returns: undefined
      }
      deals_lookup_voucher: {
        Args: { _code: string }
        Returns: {
          business_id: string
          business_name: string
          code: string
          deal_id: string
          deal_slug: string
          deal_title: string
          expires_at: string
          issued_at: string
          redeemed_at: string
          status: string
          voucher_id: string
        }[]
      }
      deals_my_saves: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_name: string
          business_slug: string
          city: string
          deal_id: string
          discount_label: string
          ends_at: string
          image: string
          saved_at: string
          slug: string
          state: string
          status: string
          title: string
        }[]
      }
      deals_owner_performance: {
        Args: { _business_id?: string; _days?: number }
        Returns: {
          business_id: string
          claims: number
          deal_id: string
          detail_views: number
          directions_clicks: number
          impressions: number
          phone_clicks: number
          promo_copies: number
          redemptions: number
          saves: number
          slug: string
          status: string
          title: string
          vouchers_issued: number
          website_clicks: number
        }[]
      }
      deals_owns_business: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      deals_public_detail: {
        Args: { _slug: string }
        Returns: {
          address: string
          business_address: string
          business_city: string
          business_id: string
          business_logo: string
          business_name: string
          business_phone: string
          business_slug: string
          business_state: string
          business_verified: boolean
          business_website: string
          category_name: string
          category_slug: string
          city: string
          coupon_code: string
          deal_type: string
          description: string
          discount_label: string
          discount_pct: number
          editorial_pick: boolean
          ends_at: string
          fine_print: string
          id: string
          image: string
          image_path: string
          images: Json
          neighborhood: string
          original_price_cents: number
          price_cents: number
          published_at: string
          savings_cents: number
          savings_pct: number
          slug: string
          starts_at: string
          state: string
          summary: string
          terms: string
          title: string
        }[]
      }
      deals_require_staff: { Args: Record<PropertyKey, never>; Returns: string }
      deals_save_draft: {
        Args: { _deal_id: string; _payload: Json }
        Returns: string
      }
      deals_search: {
        Args: {
          _category?: string
          _city?: string
          _deal_type?: string
          _ending_soon?: boolean
          _lat?: number
          _lng?: number
          _neighborhood?: string
          _page?: number
          _page_size?: number
          _q?: string
          _radius_mi?: number
          _sort?: string
          _state?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          business_name: string
          business_slug: string
          business_verified: boolean
          category_name: string
          category_slug: string
          city: string
          deal_type: string
          discount_label: string
          discount_pct: number
          distance_mi: number
          editorial_pick: boolean
          ends_at: string
          has_coupon: boolean
          id: string
          image: string
          image_path: string
          neighborhood: string
          original_price_cents: number
          price_cents: number
          published_at: string
          relevance: number
          savings_cents: number
          savings_pct: number
          slug: string
          starts_at: string
          state: string
          summary: string
          title: string
          total_count: number
        }[]
      }
      deals_search_discovery_v2: {
        Args: {
          _category?: string
          _city?: string
          _deal_type?: string
          _ending_soon?: boolean
          _lat?: number
          _lng?: number
          _neighborhood?: string
          _page?: number
          _page_size?: number
          _q?: string
          _radius_mi?: number
          _sort?: string
          _state?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          business_name: string
          business_slug: string
          business_verified: boolean
          category_name: string
          category_slug: string
          city: string
          deal_type: string
          discount_label: string
          discount_pct: number
          distance_mi: number
          editorial_pick: boolean
          ends_at: string
          has_coupon: boolean
          id: string
          image: string
          image_path: string
          neighborhood: string
          original_price_cents: number
          price_cents: number
          published_at: string
          relevance: number
          savings_cents: number
          savings_pct: number
          slug: string
          starts_at: string
          state: string
          summary: string
          title: string
          total_count: number
        }[]
      }
      deals_set_image: {
        Args: { _deal_id: string; _path: string; _url?: string }
        Returns: string
      }
      deals_slugify: { Args: { _t: string }; Returns: string }
      deals_stage_rank: {
        Args: { _s: Database["public"]["Enums"]["deals_activation_stage"] }
        Returns: number
      }
      deals_submit: { Args: { _deal_id: string }; Returns: undefined }
      deals_sync_activation: {
        Args: { _business_id: string }
        Returns: undefined
      }
      deals_toggle_save: { Args: { _deal_id: string }; Returns: boolean }
      deals_void_voucher: {
        Args: { _reason?: string; _voucher_id: string }
        Returns: {
          code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          issued_at: string
          notes: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_location: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "deal_vouchers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deals_withdraw: { Args: { _deal_id: string }; Returns: undefined }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      directory_analytics_started_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      directory_category_counts: {
        Args: { _city?: string; _state?: string }
        Returns: {
          category: string
          icon: string
          listing_count: number
          slug: string
        }[]
      }
      directory_checkout_gate: {
        Args: {
          _environment: Database["public"]["Enums"]["billing_environment"]
          _plan_code: string
        }
        Returns: Json
      }
      directory_city_counts: {
        Args: { _limit?: number; _state?: string }
        Returns: {
          city: string
          listing_count: number
          slug: string
          state: string
        }[]
      }
      directory_commercial_snapshot: { Args: { _days?: number }; Returns: Json }
      directory_location_suggest: {
        Args: { _limit?: number; _q: string }
        Returns: {
          city: string
          city_slug: string
          kind: string
          label: string
          latitude: number
          longitude: number
          neighborhood: string
          state: string
          zip: string
        }[]
      }
      directory_nearest_city: {
        Args: { _lat: number; _lng: number }
        Returns: {
          city: string
          city_slug: string
          distance_mi: number
          state: string
        }[]
      }
      directory_suggest: {
        Args: { _limit?: number; _q: string }
        Returns: {
          kind: string
          label: string
          slug: string
          state: string
          sublabel: string
        }[]
      }
      directory_upgrade_score: {
        Args: { _business_id: string; _days?: number }
        Returns: Json
      }
      discovery_canary_abort_v1: { Args: { _run_id: string }; Returns: Json }
      discovery_canary_begin_v1: {
        Args: {
          _anonymous_entity: string
          _anonymous_module: string
          _authenticated_entity: string
          _authenticated_module: string
          _origin_id: string
          _ttl_seconds?: number
          _verified_user_id: string
        }
        Returns: Json
      }
      discovery_canary_close_v1: {
        Args: { _abort?: boolean; _run_id: string }
        Returns: Json
      }
      discovery_canary_runner_finish_v1: {
        Args: { _abort: boolean; _run_id: string; _verified_user_id: string }
        Returns: Json
      }
      discovery_canary_runner_finish_v2: {
        Args: { _abort: boolean; _run_id: string; _verified_user_id: string }
        Returns: Json
      }
      discovery_canary_runner_prepare_v1: {
        Args: { _verified_user_id: string }
        Returns: Json
      }
      discovery_canary_runner_prepare_v2: {
        Args: { _verified_user_id: string }
        Returns: Json
      }
      discovery_event_valid_v1: { Args: { e: Json }; Returns: boolean }
      discovery_events_retention_v1: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      discovery_ingest_live_service_v1: {
        Args: {
          _bot_heuristic: boolean
          _events: Json
          _origin_id: string
          _verified_user_id: string
        }
        Returns: Json
      }
      discovery_ingest_service_v1: {
        Args: {
          _bot_heuristic: boolean
          _events: Json
          _origin_id: string
          _verified_user_id: string
        }
        Returns: Json
      }
      discovery_ingestion_readiness_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      discovery_lexical_v2: {
        Args: {
          category: string
          query: string
          summary: string
          tags: string[]
          title: string
        }
        Returns: number
      }
      discovery_measurement_summary_v1: {
        Args: { _days?: number }
        Returns: {
          event_name: string
          events: number
          module: string
          sessions: number
          traffic_class: string
        }[]
      }
      discovery_normalize_v2: { Args: { value: string }; Returns: string }
      discovery_operational_monitoring_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      discovery_track_v1: { Args: { _events: Json }; Returns: Json }
      discovery_weekly_leads_v1: {
        Args: { _weeks?: number }
        Returns: {
          contact_intent: number
          module: string
          owner_kind: string
          owner_ref: string
          qualified_leads: number
          week_start: string
        }[]
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      entity_transfer_v1: {
        Args: {
          _business_id: string
          _entity_id: string
          _expected_owner_id: string
          _expected_version: number
          _new_owner_id: string
          _organizer_id: string
          _reason: string
        }
        Returns: Json
      }
      event_admin_review: {
        Args: { _decision: string; _event_id: string; _notes?: string }
        Returns: {
          moderation_status: string
          status: string
        }[]
      }
      event_cancel: {
        Args: { _event_id: string; _reason: string }
        Returns: {
          moderation_status: string
          status: string
        }[]
      }
      event_featured_active: {
        Args: { _from: string; _is_featured: boolean; _until: string }
        Returns: boolean
      }
      event_organizer_contact: {
        Args: { _organizer_id: string }
        Returns: {
          email: string
          id: string
          phone: string
        }[]
      }
      event_submit_for_review: {
        Args: { _event_id: string }
        Returns: {
          moderation_status: string
          status: string
        }[]
      }
      event_venue_contact: {
        Args: { _venue_id: string }
        Returns: {
          email: string
          id: string
          phone: string
        }[]
      }
      events_accept_invitation: { Args: { _token: string }; Returns: Json }
      events_confirm_organizer_event: {
        Args: { _event_id: string }
        Returns: boolean
      }
      events_duplicate_candidates: {
        Args: {
          _city?: string
          _exclude_id?: string
          _starts_at: string
          _title: string
        }
        Returns: {
          city: string
          id: string
          is_public: boolean
          location: string
          moderation_status: string
          organizer_name: string
          reason: string
          score: number
          slug: string
          starts_at: string
          title: string
        }[]
      }
      events_eligible_businesses: {
        Args: Record<PropertyKey, never>
        Returns: {
          already_linked: boolean
          city: string
          id: string
          logo: string
          name: string
          state: string
        }[]
      }
      events_email_delivery_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      events_enqueue_notification: {
        Args: {
          _event_id?: string
          _invitation_id?: string
          _kind: string
          _organizer_id?: string
          _payload?: Json
          _recipient: string
          _subject: string
        }
        Returns: string
      }
      events_facets: {
        Args: { _city?: string; _state?: string }
        Returns: Json
      }
      events_invitation_lookup: { Args: { _token: string }; Returns: Json }
      events_location_suggest: {
        Args: { _limit?: number; _q: string }
        Returns: {
          city: string
          event_count: number
          kind: string
          label: string
          state: string
          zip: string
        }[]
      }
      events_log: {
        Args: { _action: string; _event_id: string; _notes: string }
        Returns: undefined
      }
      events_my_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          cancellation_reason: string
          cancelled_at: string
          category: string
          city: string
          correction_notes: string
          cover_image: string
          ends_at: string
          external_url: string
          id: string
          is_test: boolean
          location: string
          moderation_status: string
          organizer_id: string
          organizer_name: string
          rejection_reason: string
          reviewed_at: string
          slug: string
          starts_at: string
          state: string
          status: string
          submitted_at: string
          title: string
          view_count: number
        }[]
      }
      events_my_organizers: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          bio: string
          business_id: string
          business_name: string
          email: string
          event_count: number
          id: string
          is_active: boolean
          name: string
          phone: string
          slug: string
          social_links: Json
          source: string
          verified: boolean
          website: string
        }[]
      }
      events_organizer_performance: {
        Args: { _days?: number; _organizer_id: string }
        Returns: Json
      }
      events_public_organizer: {
        Args: { _slug: string }
        Returns: {
          avatar_url: string
          bio: string
          business_id: string
          business_slug: string
          id: string
          name: string
          slug: string
          social_links: Json
          verified: boolean
          website: string
        }[]
      }
      events_search: {
        Args: {
          _category?: string
          _city?: string
          _date_from?: string
          _date_to?: string
          _featured_only?: boolean
          _free_only?: boolean
          _include_virtual?: boolean
          _lat?: number
          _lng?: number
          _page?: number
          _page_size?: number
          _q?: string
          _radius_km?: number
          _sort?: string
          _state?: string
          _virtual_only?: boolean
          _when?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          category: Database["public"]["Enums"]["event_category"]
          city: string
          cover_image: string
          description: string
          distance_km: number
          ends_at: string
          external_url: string
          id: string
          is_featured: boolean
          is_free: boolean
          is_hybrid: boolean
          is_sponsored: boolean
          is_virtual: boolean
          latitude: number
          location: string
          longitude: number
          organizer_id: string
          organizer_name: string
          organizer_slug: string
          organizer_verified: boolean
          price_from_cents: number
          price_to_cents: number
          registration_required: boolean
          relevance: number
          slug: string
          sponsor_label: string
          starts_at: string
          state: string
          tags: string[]
          timezone: string
          title: string
          total_count: number
          view_count: number
          zip: string
        }[]
      }
      events_search_discovery_v2: {
        Args: {
          _category?: string
          _city?: string
          _date_from?: string
          _date_to?: string
          _featured_only?: boolean
          _free_only?: boolean
          _include_virtual?: boolean
          _lat?: number
          _lng?: number
          _page?: number
          _page_size?: number
          _q?: string
          _radius_km?: number
          _sort?: string
          _state?: string
          _virtual_only?: boolean
          _when?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          category: Database["public"]["Enums"]["event_category"]
          city: string
          cover_image: string
          description: string
          distance_km: number
          ends_at: string
          external_url: string
          id: string
          is_featured: boolean
          is_free: boolean
          is_hybrid: boolean
          is_sponsored: boolean
          is_virtual: boolean
          latitude: number
          location: string
          longitude: number
          organizer_id: string
          organizer_name: string
          organizer_slug: string
          organizer_verified: boolean
          price_from_cents: number
          price_to_cents: number
          registration_required: boolean
          relevance: number
          slug: string
          sponsor_label: string
          starts_at: string
          state: string
          tags: string[]
          timezone: string
          title: string
          total_count: number
          view_count: number
          zip: string
        }[]
      }
      events_slugify: { Args: { _text: string }; Returns: string }
      events_submit_promotion_interest: {
        Args: {
          _contact_email?: string
          _event_id?: string
          _notes?: string
          _package?: string
        }
        Returns: string
      }
      events_upsert_organizer: {
        Args: {
          _avatar_url?: string
          _bio?: string
          _business_id?: string
          _email?: string
          _name?: string
          _organizer_id?: string
          _phone?: string
          _social_links?: Json
          _website?: string
        }
        Returns: string
      }
      events_validate_for_review: {
        Args: {
          _event: Omit<
            Database["public"]["Tables"]["events"]["Row"],
            Database["public"]["Tables"]["events"]["ComputedFields"]
          >
        }
        Returns: string
      }
      expire_featured_campaigns: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      featured_campaign_report: {
        Args: { _campaign_id: string }
        Returns: Json
      }
      get_effective_business_entitlements: {
        Args: { _business_id: string }
        Returns: Json
      }
      get_featured_inventory: {
        Args: {
          _category_id: string
          _city_id: string
          _ends_at?: string
          _starts_at?: string
        }
        Returns: Json
      }
      has_claim_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_commercial_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      identity_assignment_revoke_v1: {
        Args: { _assignee_member_id: string; _event_id: string }
        Returns: number
      }
      identity_bootstrap_v1: { Args: Record<PropertyKey, never>; Returns: Json }
      identity_capability_manifest_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      identity_decision_v1: {
        Args: { _capability: string; _scope_id: string; _scope_kind: string }
        Returns: Json
      }
      identity_event_assignment_revoke_v2: {
        Args: { _assignment_id: string; _event_id: string }
        Returns: number
      }
      identity_invite_accept_v1: { Args: { _token: string }; Returns: Json }
      identity_invite_create_v1: {
        Args: {
          _assignment_ends_at?: string
          _assignment_starts_at?: string
          _event_id?: string
          _facet_id: string
          _facet_kind: string
          _recipient_email: string
          _role_template: string
        }
        Returns: string
      }
      identity_invite_revoke_v1: {
        Args: { _invitation_id: string }
        Returns: undefined
      }
      identity_invites_expire_v1: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      identity_member_revoke_v1: {
        Args: { _facet_id: string; _facet_kind: string; _member_id: string }
        Returns: undefined
      }
      identity_member_role_change_v1: {
        Args: {
          _facet_id: string
          _facet_kind: string
          _member_id: string
          _new_template: string
        }
        Returns: string
      }
      identity_my_access_v1: { Args: Record<PropertyKey, never>; Returns: Json }
      identity_roster_v1: {
        Args: { _facet_id: string; _facet_kind: string }
        Returns: Json
      }
      increment_deal_click: { Args: { _deal_id: string }; Returns: undefined }
      increment_deal_view: { Args: { _deal_id: string }; Returns: undefined }
      increment_event_view: { Args: { _event_id: string }; Returns: undefined }
      increment_job_view: { Args: { _job_id: string }; Returns: undefined }
      increment_listing_click: {
        Args: { _kind: string; _listing_id: string }
        Returns: undefined
      }
      increment_listing_view: {
        Args: { _listing_id: string }
        Returns: undefined
      }
      increment_reel_view: { Args: { _reel_id: string }; Returns: undefined }
      increment_tier_sold: {
        Args: { _qty: number; _tier_id: string }
        Returns: undefined
      }
      is_admin_user: { Args: { _user_id: string }; Returns: boolean }
      is_crm_user: { Args: { _user_id: string }; Returns: boolean }
      is_deal_owner: {
        Args: { _deal_id: string; _user_id: string }
        Returns: boolean
      }
      is_event_organizer: {
        Args: { _event_id: string; _user_id: string }
        Returns: boolean
      }
      is_events_staff: { Args: { _user_id: string }; Returns: boolean }
      is_internal_ops_user: { Args: { _user_id: string }; Returns: boolean }
      is_job_employer: {
        Args: { _job_id: string; _user_id: string }
        Returns: boolean
      }
      is_staff_user: { Args: { _user_id: string }; Returns: boolean }
      issue_deal_voucher: {
        Args: { _deal_id: string }
        Returns: {
          code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          issued_at: string
          notes: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_location: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "deal_vouchers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      jobs_accept_invitation: {
        Args: { _payload?: Json; _token: string }
        Returns: string
      }
      jobs_activation_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      jobs_admin_clear_featured: {
        Args: { _job_id: string }
        Returns: undefined
      }
      jobs_admin_create_draft_for_employer: {
        Args: { _employer_id: string; _payload: Json }
        Returns: string
      }
      jobs_admin_directory_opportunities: {
        Args: { _limit?: number }
        Returns: {
          already_employer: boolean
          already_prospect: boolean
          business_id: string
          category_slug: string
          city: string
          email: string
          name: string
          phone: string
          state: string
        }[]
      }
      jobs_admin_invitations: {
        Args: { _status?: string }
        Returns: {
          accepted_at: string
          city: string
          company_name: string
          created_at: string
          delivery_state: string
          email: string
          employer_id: string
          expires_at: string
          id: string
          invited_by: string
          state: string
          status: Database["public"]["Enums"]["job_invitation_status"]
          token: string
        }[]
      }
      jobs_admin_invite_employer: {
        Args: { _payload: Json }
        Returns: {
          delivery_state: string
          expires_at: string
          id: string
          token: string
        }[]
      }
      jobs_admin_prospect_board: {
        Args: { _category?: string; _city?: string; _signal?: string }
        Returns: {
          accepted_at: string
          assigned_to: string
          business_id: string
          category_slug: string
          city: string
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone: string
          employer_id: string
          founding_pilot: boolean
          id: string
          invitation_epoch: string
          invitation_id: string
          invitation_status: string
          invitation_token: string
          invited_at: string
          jobs_active: number
          jobs_draft: number
          jobs_expiring: number
          jobs_pending: number
          jobs_total: number
          last_activity: string
          last_contacted_at: string
          link_shared_at: string
          needs_reinvite: boolean
          next_action: string
          notes: string
          outreach_channel: string
          outreach_state: string
          signals: string[]
          source: string
          stage: string
          state: string
        }[]
      }
      jobs_admin_prospect_duplicates: {
        Args: { _payload: Json }
        Returns: {
          detail: string
          kind: string
          label: string
          match_on: string
          ref: string
        }[]
      }
      jobs_admin_prospects: {
        Args: { _stage?: string }
        Returns: {
          accepted_at: string
          assigned_to: string
          business_id: string
          category_slug: string
          city: string
          company_name: string
          contact_email: string
          contact_name: string
          created_at: string
          employer_id: string
          id: string
          invitation_status: Database["public"]["Enums"]["job_invitation_status"]
          invitation_token: string
          invited_at: string
          jobs_count: number
          notes: string
          published_count: number
          source: string
          stage: Database["public"]["Enums"]["job_prospect_stage"]
          state: string
        }[]
      }
      jobs_admin_queue: {
        Args: { _status?: string }
        Returns: {
          application_method: Database["public"]["Enums"]["job_application_method"]
          application_target: string
          category_slug: string
          city: string
          created_at: string
          description: string
          employer_email: string
          employer_id: string
          employer_name: string
          employer_verified: boolean
          id: string
          slug: string
          state: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
        }[]
      }
      jobs_admin_record_outreach: {
        Args: {
          _channel?: string
          _contacted?: boolean
          _id: string
          _link_shared?: boolean
          _note?: string
          _stage?: string
        }
        Returns: undefined
      }
      jobs_admin_reports: {
        Args: { _status?: string }
        Returns: {
          created_at: string
          details: string
          employer_id: string
          employer_name: string
          id: string
          job_id: string
          job_slug: string
          job_status: Database["public"]["Enums"]["job_status"]
          job_title: string
          reason: string
          reported_by: string
          resolution: string
          resolved_at: string
          status: string
        }[]
      }
      jobs_admin_resolve_report: {
        Args: { _action?: string; _report_id: string; _resolution: string }
        Returns: undefined
      }
      jobs_admin_review: {
        Args: { _action: string; _job_id: string; _notes?: string }
        Returns: undefined
      }
      jobs_admin_revoke_invitation: {
        Args: { _id: string }
        Returns: undefined
      }
      jobs_admin_set_featured: {
        Args: { _end: string; _job_id: string; _start: string }
        Returns: undefined
      }
      jobs_admin_set_founding_pilot: {
        Args: { _employer_id: string; _on: boolean }
        Returns: undefined
      }
      jobs_admin_set_pilot_state: { Args: { _state: string }; Returns: string }
      jobs_admin_upsert_prospect: {
        Args: { _id?: string; _payload: Json }
        Returns: string
      }
      jobs_apply: { Args: { _job_id: string; _payload: Json }; Returns: string }
      jobs_can_read_personal_applicants_v1: {
        Args: { _job_id: string }
        Returns: boolean
      }
      jobs_close: { Args: { _job_id: string }; Returns: undefined }
      jobs_delete_alert: { Args: { _id: string }; Returns: undefined }
      jobs_duplicate_check: {
        Args: {
          _city: string
          _employer_id: string
          _exclude?: string
          _title: string
        }
        Returns: {
          city: string
          expires_at: string
          id: string
          posted_at: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
        }[]
      }
      jobs_employer_applications: {
        Args: { _job_id?: string }
        Returns: {
          applicant_email: string
          applicant_name: string
          applicant_phone: string
          applied_at: string
          cover_letter: string
          id: string
          job_id: string
          job_title: string
          resume_name: string
          resume_url: string
          status: Database["public"]["Enums"]["job_application_status"]
        }[]
      }
      jobs_employer_applications_v2: {
        Args: { _job_id: string }
        Returns: {
          applicant_email: string
          applicant_name: string
          applicant_phone: string
          applied_at: string
          cover_letter: string
          id: string
          job_id: string
          job_title: string
          personal_job: boolean
          resume_name: string
          resume_url: string
          status: Database["public"]["Enums"]["job_application_status"]
        }[]
      }
      jobs_employer_performance: {
        Args: Record<PropertyKey, never>
        Returns: {
          applications: number
          apply_clicks: number
          expires_at: string
          job_id: string
          slug: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          views: number
        }[]
      }
      jobs_expire_due: { Args: Record<PropertyKey, never>; Returns: number }
      jobs_featured_active: {
        Args: { _end: string; _is_featured: boolean; _start: string }
        Returns: boolean
      }
      jobs_get_draft: {
        Args: { _job_id: string }
        Returns: {
          application_count: number
          application_method: Database["public"]["Enums"]["job_application_method"]
          application_target: string | null
          benefits: string | null
          business_id: string | null
          category_slug: string
          city: string | null
          created_at: string
          created_by_staff: boolean
          currency: string
          description: string | null
          employer_id: string | null
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string | null
          featured_end_at: string | null
          featured_start_at: string | null
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_sponsored: boolean
          is_test: boolean
          languages: string[]
          latitude: number | null
          location: string | null
          longitude: number | null
          moderation_status: string
          posted_at: string | null
          qualifications: string | null
          rejection_reason: string | null
          renew_count: number
          renewed_at: string | null
          reposted_from: string | null
          responsibilities: string | null
          salary_max_cents: number | null
          salary_min_cents: number | null
          salary_period: string | null
          schedule: string | null
          slug: string
          sponsor_label: string | null
          state: string | null
          status: Database["public"]["Enums"]["job_status"]
          submitter_id: string | null
          tags: string[]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          updated_at: string
          urgent: boolean
          view_count: number
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
          zip: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      jobs_invitation_preview: {
        Args: { _token: string }
        Returns: {
          city: string
          company_name: string
          email: string
          expires_at: string
          note: string
          state: string
          status: string
        }[]
      }
      jobs_is_qualifying_supply: { Args: { _job_id: string }; Returns: boolean }
      jobs_is_staff: { Args: { _uid: string }; Returns: boolean }
      jobs_moderation_log: {
        Args: { _job_id: string }
        Returns: {
          action: string
          actor_id: string
          created_at: string
          id: string
          notes: string
        }[]
      }
      jobs_my_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_slug: string
          city: string
          created_at: string
          frequency: Database["public"]["Enums"]["job_alert_frequency"]
          id: string
          is_active: boolean
          keyword: string
        }[]
      }
      jobs_my_applications: {
        Args: Record<PropertyKey, never>
        Returns: {
          applied_at: string
          employer_name: string
          id: string
          job_id: string
          job_slug: string
          job_title: string
          status: Database["public"]["Enums"]["job_application_status"]
          updated_at: string
        }[]
      }
      jobs_my_employer: {
        Args: Record<PropertyKey, never>
        Returns: {
          about: string
          email: string
          id: string
          logo: string
          name: string
          phone: string
          slug: string
          verified: boolean
          website: string
        }[]
      }
      jobs_my_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_count: number
          category_slug: string
          city: string
          created_at: string
          expires_at: string
          id: string
          location: string
          moderation_status: string
          posted_at: string
          rejection_reason: string
          slug: string
          state: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          updated_at: string
          view_count: number
          work_mode: Database["public"]["Enums"]["job_work_mode"]
        }[]
      }
      jobs_notify: {
        Args: {
          _employer?: string
          _invitation?: string
          _job?: string
          _kind: string
          _payload?: Json
          _recipient: string
          _recipient_user: string
          _subject: string
        }
        Returns: string
      }
      jobs_notify_expiring: { Args: { _days?: number }; Returns: number }
      jobs_owns_employer: {
        Args: { _employer_id: string; _uid: string }
        Returns: boolean
      }
      jobs_pilot_readiness: { Args: Record<PropertyKey, never>; Returns: Json }
      jobs_process_lifecycle: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      jobs_public_detail: {
        Args: { _slug: string }
        Returns: {
          application_method: Database["public"]["Enums"]["job_application_method"]
          application_target: string
          benefits: string
          category_slug: string
          city: string
          currency: string
          description: string
          employer_about: string
          employer_id: string
          employer_logo: string
          employer_name: string
          employer_slug: string
          employer_website: string
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_preview: boolean
          is_sponsored: boolean
          languages: string[]
          location: string
          posted_at: string
          qualifications: string
          responsibilities: string
          salary_max_cents: number
          salary_min_cents: number
          salary_period: string
          schedule: string
          slug: string
          state: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          urgent: boolean
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
          zip: string
        }[]
      }
      jobs_readiness_demand: { Args: Record<PropertyKey, never>; Returns: Json }
      jobs_register_view: { Args: { _job_id: string }; Returns: undefined }
      jobs_renew: { Args: { _days?: number; _job_id: string }; Returns: string }
      jobs_report: {
        Args: { _details?: string; _job_id: string; _reason: string }
        Returns: string
      }
      jobs_repost: { Args: { _job_id: string }; Returns: string }
      jobs_save_alert: { Args: { _payload: Json }; Returns: string }
      jobs_save_draft: {
        Args: { _job_id: string; _payload: Json }
        Returns: string
      }
      jobs_saved_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      jobs_saved_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_slug: string
          city: string
          employer_name: string
          expires_at: string
          job_id: string
          posted_at: string
          salary_max_cents: number
          salary_min_cents: number
          salary_period: string
          saved_at: string
          slug: string
          state: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          work_mode: Database["public"]["Enums"]["job_work_mode"]
        }[]
      }
      jobs_search: {
        Args: {
          _category?: string
          _experience?: string
          _halal?: boolean
          _language?: string
          _limit?: number
          _location?: string
          _min_salary_cents?: number
          _offset?: number
          _q?: string
          _type?: string
          _urgent?: boolean
          _visa?: boolean
          _work_mode?: string
        }
        Returns: {
          category_slug: string
          city: string
          currency: string
          description: string
          employer_id: string
          employer_logo: string
          employer_name: string
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_sponsored: boolean
          languages: string[]
          location: string
          posted_at: string
          salary_max_cents: number
          salary_min_cents: number
          salary_period: string
          slug: string
          state: string
          title: string
          total_count: number
          type: Database["public"]["Enums"]["job_type"]
          urgent: boolean
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
        }[]
      }
      jobs_search_geo: {
        Args: {
          _category?: string
          _city?: string
          _experience?: string
          _halal?: boolean
          _language?: string
          _limit?: number
          _location?: string
          _min_salary_cents?: number
          _offset?: number
          _q?: string
          _state?: string
          _type?: string
          _urgent?: boolean
          _visa?: boolean
          _work_mode?: string
        }
        Returns: {
          category_slug: string
          city: string
          currency: string
          description: string
          employer_id: string
          employer_logo: string
          employer_name: string
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_sponsored: boolean
          languages: string[]
          location: string
          posted_at: string
          salary_max_cents: number
          salary_min_cents: number
          salary_period: string
          slug: string
          state: string
          title: string
          total_count: number
          type: Database["public"]["Enums"]["job_type"]
          urgent: boolean
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
        }[]
      }
      jobs_search_geo_discovery_v2: {
        Args: {
          _category?: string
          _city?: string
          _experience?: string
          _halal?: boolean
          _language?: string
          _limit?: number
          _location?: string
          _min_salary_cents?: number
          _offset?: number
          _q?: string
          _state?: string
          _type?: string
          _urgent?: boolean
          _visa?: boolean
          _work_mode?: string
        }
        Returns: {
          category_slug: string
          city: string
          currency: string
          description: string
          employer_id: string
          employer_logo: string
          employer_name: string
          experience_level: Database["public"]["Enums"]["job_experience"]
          expires_at: string
          halal_employer: boolean
          id: string
          is_featured: boolean
          is_sponsored: boolean
          languages: string[]
          location: string
          posted_at: string
          salary_max_cents: number
          salary_min_cents: number
          salary_period: string
          slug: string
          state: string
          title: string
          total_count: number
          type: Database["public"]["Enums"]["job_type"]
          urgent: boolean
          visa_friendly: boolean
          work_mode: Database["public"]["Enums"]["job_work_mode"]
        }[]
      }
      jobs_slugify: { Args: { _t: string }; Returns: string }
      jobs_submit_for_review: { Args: { _job_id: string }; Returns: undefined }
      jobs_toggle_save: { Args: { _job_id: string }; Returns: boolean }
      jobs_update_application_status: {
        Args: { _application_id: string; _status: string }
        Returns: undefined
      }
      jobs_upsert_employer: { Args: { _payload: Json }; Returns: string }
      log_deal_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      log_directory_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      log_event_discovery_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      log_job_discovery_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      log_marketplace_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      log_news_events: {
        Args: {
          _environment?: string
          _events: Json
          _session_id: string
          _user_agent?: string
        }
        Returns: number
      }
      lookup_ticket_by_code: {
        Args: { _code: string }
        Returns: {
          attendee_email: string | null
          attendee_name: string | null
          check_in_status: Database["public"]["Enums"]["ticket_checkin_status"]
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          event_id: string
          id: string
          order_id: string
          ticket_code: string
          tier_id: string
        }
        SetofOptions: {
          from: "*"
          to: "event_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      marketplace_action_allowed: {
        Args: { _action: string }
        Returns: boolean
      }
      marketplace_activate_promotion: {
        Args: { _promotion_id: string; _provider_payment_id?: string }
        Returns: Json
      }
      marketplace_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketplace_apply_publication_expiry: {
        Args: { _listing_id: string }
        Returns: string
      }
      marketplace_authorize_promotion_checkout: {
        Args: {
          _environment: string
          _listing_id: string
          _product_code: string
          _user_id: string
        }
        Returns: Json
      }
      marketplace_cancel_promotion: {
        Args: { _promotion_id: string; _reason?: string }
        Returns: Json
      }
      marketplace_category_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_id: string
          listing_count: number
          name: string
          slug: string
        }[]
      }
      marketplace_city_counts: {
        Args: { _limit?: number }
        Returns: {
          city: string
          listing_count: number
          state: string
        }[]
      }
      marketplace_cleanup_orphan_media: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketplace_create_inquiry: {
        Args: {
          _email: string
          _inquiry_type?: string
          _listing_id: string
          _message: string
          _name: string
          _phone?: string
          _source?: string
        }
        Returns: Json
      }
      marketplace_event_is_test_listing: {
        Args: { _listing_id: string }
        Returns: boolean
      }
      marketplace_expire_listings: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketplace_expire_promotions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      marketplace_get_public_listing: { Args: { _id: string }; Returns: Json }
      marketplace_get_public_seller: { Args: { _ref: string }; Returns: Json }
      marketplace_guest_inquiries_allowed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      marketplace_in_pilot_scope: {
        Args: { _category_slug: string; _city: string }
        Returns: boolean
      }
      marketplace_is_staff: { Args: { _permission?: string }; Returns: boolean }
      marketplace_launch_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      marketplace_launch_transition_allowed: {
        Args: { _from: string; _to: string }
        Returns: boolean
      }
      marketplace_listing_duration_days: {
        Args: { _listing_id: string }
        Returns: number
      }
      marketplace_listing_insights: {
        Args: { _days?: number; _environment?: string; _listing_id: string }
        Returns: {
          day: string
          impressions: number
          inquiries: number
          listing_views: number
          saves: number
        }[]
      }
      marketplace_listing_promotions: {
        Args: { _listing_id: string }
        Returns: {
          effective: boolean
          ends_at: string
          id: string
          kind: string
          price_cents: number
          product_code: string
          source: string
          starts_at: string
          status: string
        }[]
      }
      marketplace_market_capacity: {
        Args: { _category_id: string; _city: string; _state: string }
        Returns: {
          available: number
          capacity: number
          sellable: boolean
          used: number
        }[]
      }
      marketplace_moderate_listing: {
        Args: {
          _action: string
          _expected_status?: string
          _listing_id: string
          _reason?: string
        }
        Returns: Json
      }
      marketplace_norm_state: { Args: { _s: string }; Returns: string }
      marketplace_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      marketplace_promotion_effective: {
        Args: { _listing_id: string }
        Returns: {
          ends_at: string
          kind: string
          product_code: string
          promotion_id: string
        }[]
      }
      marketplace_promotion_offers: {
        Args: { _listing_id: string }
        Returns: Json
      }
      marketplace_public_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      marketplace_public_recent_listings: {
        Args: { _limit?: number }
        Returns: {
          city: string
          currency: string
          id: string
          images: Json
          is_featured: boolean
          price_cents: number
          title: string
        }[]
      }
      marketplace_public_sitemap_listings: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_id: string
          city: string
          description: string
          id: string
          state: string
          subcategory_id: string
          title: string
          updated_at: string
        }[]
      }
      marketplace_renew_listing: {
        Args: { _listing_id: string }
        Returns: Json
      }
      marketplace_report_listing: {
        Args: {
          _details?: string
          _listing_id: string
          _reason: string
          _reporter_email?: string
        }
        Returns: Json
      }
      marketplace_reserve_promotion: {
        Args: {
          _environment?: string
          _listing_id: string
          _product_code: string
        }
        Returns: string
      }
      marketplace_reset_report_count: {
        Args: { _listing_id: string }
        Returns: Json
      }
      marketplace_resolve_listing_reports: {
        Args: { _action: string; _listing_id: string; _note?: string }
        Returns: Json
      }
      marketplace_resolve_report: {
        Args: {
          _action: string
          _listing_action?: string
          _note?: string
          _report_id: string
        }
        Returns: Json
      }
      marketplace_search: {
        Args: {
          _category?: string
          _city?: string
          _condition?: string
          _featured_only?: boolean
          _free_only?: boolean
          _include_remote?: boolean
          _listing_type?: string
          _max_price?: number
          _min_price?: number
          _neighborhood?: string
          _page?: number
          _page_size?: number
          _q?: string
          _remote_only?: boolean
          _seller_type?: string
          _sort?: string
          _state?: string
          _subcategory?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          business_name: string
          category_name: string
          category_slug: string
          city: string
          condition: string
          created_at: string
          currency: string
          description: string
          id: string
          images: Json
          is_featured: boolean
          is_negotiable: boolean
          is_promoted: boolean
          is_urgent: boolean
          listing_type: string
          location_mode: string
          neighborhood: string
          placement: string
          price_cents: number
          published_at: string
          relevance: number
          seller_id: string
          state: string
          subcategory_name: string
          subcategory_slug: string
          tags: string[]
          title: string
          total_count: number
          views_count: number
          zip: string
        }[]
      }
      marketplace_search_discovery_v2: {
        Args: {
          _category?: string
          _city?: string
          _condition?: string
          _featured_only?: boolean
          _free_only?: boolean
          _include_remote?: boolean
          _listing_type?: string
          _max_price?: number
          _min_price?: number
          _neighborhood?: string
          _page?: number
          _page_size?: number
          _q?: string
          _remote_only?: boolean
          _seller_type?: string
          _sort?: string
          _state?: string
          _subcategory?: string
          _zip?: string
        }
        Returns: {
          business_id: string
          business_name: string
          category_name: string
          category_slug: string
          city: string
          condition: string
          created_at: string
          currency: string
          description: string
          id: string
          images: Json
          is_featured: boolean
          is_negotiable: boolean
          is_promoted: boolean
          is_urgent: boolean
          listing_type: string
          location_mode: string
          neighborhood: string
          placement: string
          price_cents: number
          published_at: string
          relevance: number
          seller_id: string
          state: string
          subcategory_name: string
          subcategory_slug: string
          tags: string[]
          title: string
          total_count: number
          views_count: number
          zip: string
        }[]
      }
      marketplace_seller_listing_performance: {
        Args: { _days?: number; _environment?: string; _limit?: number }
        Returns: {
          expires_at: string
          impressions: number
          inquiries: number
          inquiry_rate: number
          last_activity_at: string
          listing_id: string
          listing_views: number
          saves: number
          status: Database["public"]["Enums"]["classified_status"]
          title: string
          view_rate: number
        }[]
      }
      marketplace_seller_overview: {
        Args: { _days?: number; _environment?: string }
        Returns: {
          active_listings: number
          expired_listings: number
          expiring_soon: number
          impressions: number
          inquiries: number
          listing_views: number
          median_reply_minutes: number
          prev_impressions: number
          prev_inquiries: number
          prev_listing_views: number
          prev_saves: number
          replied_inquiries: number
          saves: number
        }[]
      }
      marketplace_set_category_duration: {
        Args: { _category_id: string; _days: number }
        Returns: Json
      }
      marketplace_set_featured: {
        Args: {
          _ends_at?: string
          _featured: boolean
          _listing_id: string
          _source?: string
          _starts_at?: string
          _tier?: Database["public"]["Enums"]["featured_tier"]
        }
        Returns: Json
      }
      marketplace_set_inquiry_status: {
        Args: { _inquiry_id: string; _status: string }
        Returns: Json
      }
      marketplace_set_seller_trust: {
        Args: {
          _badge?: string
          _business_verified?: boolean
          _identity_verified?: boolean
          _note?: string
          _user_id: string
        }
        Returns: Json
      }
      marketplace_sync_listing_promotion: {
        Args: { _listing_id: string }
        Returns: undefined
      }
      marketplace_viewer_is_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      media_attach_v1: {
        Args: { _asset: string; _record: string }
        Returns: string
      }
      media_can_manage_record_v1: {
        Args: { _id: string; _module: string }
        Returns: boolean
      }
      media_cleanup_candidates_v1: {
        Args: Record<PropertyKey, never>
        Returns: {
          asset_version: number
          id: string
          storage_path: string
        }[]
      }
      media_cleanup_orphans_v1: {
        Args: { _dry_run?: boolean }
        Returns: {
          asset_version: number
          id: string
          storage_path: string
          tombstoned: boolean
        }[]
      }
      media_contract_direct_read_v1: {
        Args: { _asset: string }
        Returns: boolean
      }
      media_manual_v1: {
        Args: { _asset: string; _choice: Json; _version: number }
        Returns: number
      }
      media_public_asset_v1: {
        Args: { _module: string; _record: string; _role: string }
        Returns: string
      }
      media_public_eligible_v1: {
        Args: { _module: string; _record: string; _role: string }
        Returns: boolean
      }
      media_public_variant_v1: {
        Args: {
          _module: string
          _record: string
          _role: string
          _variant: string
        }
        Returns: string
      }
      media_recommendation_decide_v1: {
        Args: {
          _asset: string
          _choice?: Json
          _decision: string
          _version: number
        }
        Returns: number
      }
      media_remove_v1: {
        Args: { _asset: string; _version: number }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      news_accept_contributor_invitation: {
        Args: { _token: string }
        Returns: Json
      }
      news_add_note: {
        Args: { _article_id: string; _body: string; _internal?: boolean }
        Returns: {
          article_id: string
          author_id: string | null
          body: string
          created_at: string
          id: string
          is_internal: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "news_editorial_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_admin_subscriber_action: {
        Args: { _action: string; _id: string; _reason?: string }
        Returns: Json
      }
      news_analytics_articles: {
        Args: {
          _from?: string
          _limit?: number
          _offset?: number
          _to?: string
        }
        Returns: {
          article_id: string
          article_views: number
          author: string
          category: string
          completions: number
          cross_module_clicks: number
          engaged_reads: number
          impressions: number
          published_at: string
          related_clicks: number
          share_clicks: number
          slug: string
          title: string
          total: number
          unique_readers: number
        }[]
      }
      news_analytics_dimension: {
        Args: {
          _dimension: string
          _from?: string
          _limit?: number
          _to?: string
        }
        Returns: {
          article_views: number
          completions: number
          engaged_reads: number
          impressions: number
          key: string
          label: string
          unique_readers: number
        }[]
      }
      news_analytics_overview: {
        Args: { _from?: string; _to?: string }
        Returns: Json
      }
      news_analytics_referrers: {
        Args: { _from?: string; _to?: string }
        Returns: {
          article_views: number
          engaged_reads: number
          referrer_kind: string
          unique_readers: number
        }[]
      }
      news_analytics_search: {
        Args: {
          _from?: string
          _limit?: number
          _to?: string
          _zero_only?: boolean
        }
        Returns: {
          avg_results: number
          executions: number
          last_seen: string
          query: string
          result_clicks: number
          sessions: number
          zero_results: number
        }[]
      }
      news_approve: {
        Args: { _article_id: string; _note?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_archive: {
        Args: { _article_id: string; _reason?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_article_activity: {
        Args: { _article_id: string; _limit?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          created_at: string
          diff: Json
          id: string
        }[]
      }
      news_article_preview: {
        Args: { _article_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_article_revisions: {
        Args: { _article_id: string; _limit?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          changed_fields: Json
          created_at: string
          from_state: Database["public"]["Enums"]["news_editorial_state"]
          id: string
          note: string
          revision_number: number
          to_state: Database["public"]["Enums"]["news_editorial_state"]
        }[]
      }
      news_article_taxonomy: {
        Args: { _article_id: string }
        Returns: {
          extra_city_ids: string[]
          extra_state_codes: string[]
          geo_scope: string
          primary_city_id: string
          primary_city_name: string
          primary_country: string
          primary_state_code: string
          topic_slugs: string[]
        }[]
      }
      news_assign_editor: {
        Args: { _article_id: string; _editor_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_audience_audit: {
        Args: { _action: string; _entity: string; _meta?: Json }
        Returns: undefined
      }
      news_audience_ids: {
        Args: { _audience: Json; _include_canary?: boolean }
        Returns: {
          subscriber_id: string
        }[]
      }
      news_audience_overview: {
        Args: { _from: string; _to: string }
        Returns: Json
      }
      news_audience_preference_distribution: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          label: string
          subscribers: number
          value: string
        }[]
      }
      news_audience_preview: {
        Args: { _audience: Json; _include_canary?: boolean }
        Returns: Json
      }
      news_audience_sources: {
        Args: { _from: string; _to: string }
        Returns: {
          active: number
          signups: number
          source: string
        }[]
      }
      news_audience_subscribers: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _source?: string
          _status?: string
        }
        Returns: {
          created_at: string
          email: string
          id: string
          is_canary: boolean
          preferences: Json
          source: string
          status: string
          total_count: number
          unsubscribed_at: string
          verified_at: string
        }[]
      }
      news_audit: {
        Args: {
          _action: string
          _actor: string
          _article_id: string
          _meta?: Json
          _new?: string
          _old?: string
        }
        Returns: undefined
      }
      news_build_search_doc: { Args: { _article_id: string }; Returns: unknown }
      news_campaign_begin: { Args: { _id: string }; Returns: Json }
      news_campaign_claim: {
        Args: { _id: string; _limit?: number }
        Returns: {
          email: string
          manage_token: string
          recipient_id: number
          subscriber_id: string
        }[]
      }
      news_campaign_detail: { Args: { _id: string }; Returns: Json }
      news_campaign_finalize: { Args: { _id: string }; Returns: Json }
      news_campaign_list: {
        Args: { _limit?: number; _offset?: number; _status?: string }
        Returns: {
          articles: number
          audience: Json
          created_at: string
          failed_count: number
          id: string
          name: string
          recipients: number
          scheduled_at: string
          sent_at: string
          sent_count: number
          status: string
          subject: string
        }[]
      }
      news_campaign_mark: {
        Args: {
          _error?: string
          _provider_message_id?: string
          _recipient_id: number
          _status: string
        }
        Returns: undefined
      }
      news_campaign_preflight: { Args: { _id: string }; Returns: Json }
      news_campaign_prepare: { Args: { _id: string }; Returns: Json }
      news_campaign_render: { Args: { _id: string }; Returns: Json }
      news_campaign_send: { Args: { _id: string }; Returns: Json }
      news_campaign_set_articles: {
        Args: { _article_ids: string[]; _id: string }
        Returns: Json
      }
      news_campaign_set_status: {
        Args: { _id: string; _scheduled_at?: string; _status: string }
        Returns: Json
      }
      news_campaign_upsert: { Args: { _payload: Json }; Returns: string }
      news_campaign_validate: { Args: { _id: string }; Returns: Json }
      news_campaigns_due: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
        }[]
      }
      news_can_view_article: {
        Args: { _article_id: string; _uid: string }
        Returns: boolean
      }
      news_cancel_schedule: {
        Args: { _article_id: string; _reason?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_contributor_invitation_preview: {
        Args: { _token: string }
        Returns: Json
      }
      news_delivery_report: { Args: Record<PropertyKey, never>; Returns: Json }
      news_delivery_state: { Args: Record<PropertyKey, never>; Returns: Json }
      news_editorial_queue: {
        Args: {
          _assigned?: string
          _limit?: number
          _offset?: number
          _search?: string
          _state?: string
        }
        Returns: {
          age_hours: number
          assigned_editor_id: string
          assigned_editor_name: string
          author_name: string
          category: string
          content_class: string
          created_at: string
          created_by: string
          editorial_state: string
          id: string
          note_count: number
          published_at: string
          scheduled_at: string
          slug: string
          submitted_at: string
          title: string
          total_count: number
          updated_at: string
        }[]
      }
      news_editors: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      news_events_purge: { Args: Record<PropertyKey, never>; Returns: number }
      news_hard_delete: {
        Args: { _article_id: string; _reason: string }
        Returns: boolean
      }
      news_is_admin: { Args: { _uid: string }; Returns: boolean }
      news_is_bot_ua: { Args: { _ua: string }; Returns: boolean }
      news_is_contributor: { Args: { _uid: string }; Returns: boolean }
      news_is_editor: { Args: { _uid: string }; Returns: boolean }
      news_is_staff: { Args: { _uid: string }; Returns: boolean }
      news_issue_verify_token: { Args: { _email: string }; Returns: Json }
      news_lock: {
        Args: { _id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_manage_token: { Args: { _sid: string }; Returns: string }
      news_my_article_performance: {
        Args: { _from?: string; _limit?: number; _to?: string }
        Returns: {
          article_id: string
          article_views: number
          completions: number
          engaged_reads: number
          impressions: number
          published_at: string
          share_clicks: number
          slug: string
          title: string
          unique_readers: number
        }[]
      }
      news_my_articles: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _state?: string
        }
        Returns: {
          assigned_editor_id: string
          assigned_editor_name: string
          category: string
          content_class: string
          cover_image: string
          created_at: string
          editorial_state: string
          excerpt: string
          id: string
          last_note: string
          note_count: number
          published_at: string
          scheduled_at: string
          slug: string
          submitted_at: string
          title: string
          total_count: number
          updated_at: string
        }[]
      }
      news_my_assignments: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_id: string
          brief: string
          category_slug: string
          created_at: string
          due_date: string
          editor_name: string
          id: string
          status: string
          working_title: string
        }[]
      }
      news_my_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      news_my_submissions: { Args: Record<PropertyKey, never>; Returns: Json }
      news_new_token: { Args: Record<PropertyKey, never>; Returns: string }
      news_norm_email: { Args: { _email: string }; Returns: string }
      news_notes: {
        Args: { _article_id: string }
        Returns: {
          author_id: string
          author_is_staff: boolean
          author_name: string
          body: string
          created_at: string
          id: string
          is_internal: boolean
        }[]
      }
      news_ops_activation_funnel: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      news_ops_add_contributor_note: {
        Args: { _body: string; _id: string }
        Returns: undefined
      }
      news_ops_aging: {
        Args: { _bucket: string; _limit?: number }
        Returns: {
          age_hours: number
          author_name: string
          category: string
          editor_name: string
          editorial_state: string
          id: string
          scheduled_at: string
          title: string
          updated_at: string
        }[]
      }
      news_ops_assignments: {
        Args: {
          _contributor?: string
          _limit?: number
          _offset?: number
          _search?: string
          _section?: string
          _status?: string
        }
        Returns: {
          age_days: number
          article_id: string
          article_state: string
          article_title: string
          brief: string
          category_slug: string
          city_name: string
          contributor_id: string
          contributor_name: string
          created_at: string
          due_date: string
          editor_id: string
          editor_name: string
          id: string
          notes: string
          source_kind: string
          source_query: string
          state_code: string
          status: string
          topic_slug: string
          total_count: number
          working_title: string
        }[]
      }
      news_ops_audit: {
        Args: {
          _action: string
          _actor: string
          _entity_id: string
          _meta: Json
        }
        Returns: undefined
      }
      news_ops_cadence: {
        Args: { _days?: number }
        Returns: {
          day: string
          published: number
        }[]
      }
      news_ops_cancel_assignment: {
        Args: { _id: string; _reason?: string }
        Returns: undefined
      }
      news_ops_contributor_detail: { Args: { _id: string }; Returns: Json }
      news_ops_contributor_write_state: {
        Args: { _uid: string }
        Returns: string
      }
      news_ops_contributors: {
        Args: {
          _editor?: string
          _inactive_only?: boolean
          _limit?: number
          _offset?: number
          _search?: string
          _section?: string
          _state?: string
          _status?: string
        }
        Returns: {
          activated_at: string
          author_id: string
          byline: string
          cities: string[]
          city_id: string
          contact_email: string
          display_name: string
          draft_count: number
          first_published_at: string
          id: string
          in_review_count: number
          is_inactive_signal: boolean
          last_activity_at: string
          open_assignments: number
          primary_editor_id: string
          primary_editor_name: string
          published_count: number
          sections: string[]
          state_code: string
          states: string[]
          status: string
          topics: string[]
          total_count: number
          user_id: string
        }[]
      }
      news_ops_convert_assignment: {
        Args: { _article_id: string; _id: string }
        Returns: undefined
      }
      news_ops_coverage: {
        Args: { _days?: number; _dimension?: string }
        Returns: {
          active_contributors: number
          approved: number
          demand_searches: number
          demand_views: number
          drafts: number
          in_review: number
          key: string
          label: string
          open_assignments: number
          published_recent: number
          scheduled: number
          status: string
        }[]
      }
      news_ops_create_assignment: {
        Args: { _force?: boolean; _payload: Json }
        Returns: string
      }
      news_ops_editor_workload: {
        Args: Record<PropertyKey, never>
        Returns: {
          awaiting_review: number
          contributors: number
          editor_id: string
          editor_name: string
          published_30d: number
          returned: number
          scheduled: number
        }[]
      }
      news_ops_invitations: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          accepted_at: string
          contributor_id: string
          created_at: string
          display_name: string
          email: string
          expires_at: string
          id: string
          invited_by_name: string
          status: string
        }[]
      }
      news_ops_invite_contributor: {
        Args: {
          _contributor_id: string
          _editor_id?: string
          _email?: string
          _expires_days?: number
        }
        Returns: Json
      }
      news_ops_log_outreach: {
        Args: {
          _channel: string
          _id: string
          _note?: string
          _outcome?: string
        }
        Returns: undefined
      }
      news_ops_person_name: { Args: { _uid: string }; Returns: string }
      news_ops_pipeline: { Args: Record<PropertyKey, never>; Returns: Json }
      news_ops_require_admin: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      news_ops_require_staff: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      news_ops_revoke_invitation: {
        Args: { _id: string; _reason?: string }
        Returns: undefined
      }
      news_ops_search_gaps: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          executions: number
          has_assignment: boolean
          last_searched: string
          matching_articles: number
          query: string
          sessions: number
          zero_results: number
        }[]
      }
      news_ops_set_contributor_status: {
        Args: { _id: string; _reason?: string; _status: string }
        Returns: undefined
      }
      news_ops_set_coverage: {
        Args: {
          _city_ids?: string[]
          _id: string
          _sections?: string[]
          _state_codes?: string[]
          _topic_slugs?: string[]
        }
        Returns: undefined
      }
      news_ops_set_primary_editor: {
        Args: { _editor_id: string; _id: string }
        Returns: undefined
      }
      news_ops_settings_get: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_unscheduled_days: number
          contributor_inactive_days: number
          gap_min_searches: number
          id: boolean
          min_location_contributors: number
          min_section_contributors: number
          returned_stale_days: number
          review_wait_hours: number
          stale_draft_days: number
          target_active_contributors: number
          target_stories_per_week: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "news_ops_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_ops_settings_update: {
        Args: { _patch: Json }
        Returns: {
          approved_unscheduled_days: number
          contributor_inactive_days: number
          gap_min_searches: number
          id: boolean
          min_location_contributors: number
          min_section_contributors: number
          returned_stale_days: number
          review_wait_hours: number
          stale_draft_days: number
          target_active_contributors: number
          target_stories_per_week: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "news_ops_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_ops_throughput: { Args: { _days?: number }; Returns: Json }
      news_ops_update_assignment: {
        Args: { _id: string; _payload: Json }
        Returns: undefined
      }
      news_ops_upsert_contributor: { Args: { _payload: Json }; Returns: string }
      news_prefs_json: { Args: { _sid: string }; Returns: Json }
      news_public_article: {
        Args: { _category: string; _slug: string }
        Returns: {
          author_avatar: string
          author_bio: string
          author_name: string
          body: string
          business_id: string
          category: string
          category_label: string
          content_class: string
          correction_note: string
          cover_image: string
          excerpt: string
          first_published_at: string
          id: string
          is_breaking: boolean
          is_featured: boolean
          published_at: string
          related_deal_id: string
          related_event_id: string
          seo_description: string
          seo_title: string
          slug: string
          source: string
          source_url: string
          subheadline: string
          tags: string[]
          title: string
          updated_at: string
        }[]
      }
      news_public_cards: {
        Args: {
          _breaking?: boolean
          _category?: string
          _exclude?: string
          _featured?: boolean
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: {
          author_name: string
          category: string
          category_label: string
          content_class: string
          cover_image: string
          excerpt: string
          id: string
          is_breaking: boolean
          is_featured: boolean
          published_at: string
          slug: string
          subheadline: string
          tags: string[]
          title: string
          total_count: number
          updated_at: string
        }[]
      }
      news_public_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_count: number
          description: string
          icon: string
          kicker: string
          label: string
          slug: string
          sort_order: number
          tagline: string
        }[]
      }
      news_public_location: {
        Args: { _slug: string }
        Returns: {
          kind: string
          name: string
          slug: string
          state_code: string
          state_name: string
        }[]
      }
      news_public_locations: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_count: number
          kind: string
          name: string
          slug: string
          state_code: string
        }[]
      }
      news_public_recent_for_news_sitemap: {
        Args: { _hours?: number }
        Returns: {
          category: string
          published_at: string
          slug: string
          title: string
        }[]
      }
      news_public_redirect: {
        Args: { _category: string; _slug: string }
        Returns: {
          category: string
          slug: string
        }[]
      }
      news_public_related: {
        Args: { _article_id: string; _limit?: number }
        Returns: {
          author_name: string
          category: string
          category_label: string
          content_class: string
          cover_image: string
          excerpt: string
          id: string
          published_at: string
          slug: string
          title: string
        }[]
      }
      news_public_search: {
        Args: {
          _breaking?: boolean
          _category?: string
          _city?: string
          _exclude?: string
          _featured?: boolean
          _limit?: number
          _offset?: number
          _q?: string
          _scope?: string
          _since?: string
          _sort?: string
          _state?: string
          _topic?: string
        }
        Returns: {
          author_name: string
          category: string
          category_label: string
          city_name: string
          city_slug: string
          content_class: string
          cover_image: string
          excerpt: string
          geo_scope: string
          id: string
          is_breaking: boolean
          is_featured: boolean
          place_label: string
          published_at: string
          relevance: number
          slug: string
          state_code: string
          state_name: string
          subheadline: string
          tags: string[]
          title: string
          topics: Json
          total_count: number
          updated_at: string
        }[]
      }
      news_public_search_discovery_v2: {
        Args: {
          _breaking?: boolean
          _category?: string
          _city?: string
          _exclude?: string
          _featured?: boolean
          _limit?: number
          _offset?: number
          _q?: string
          _scope?: string
          _since?: string
          _sort?: string
          _state?: string
          _topic?: string
        }
        Returns: {
          author_name: string
          category: string
          category_label: string
          city_name: string
          city_slug: string
          content_class: string
          cover_image: string
          excerpt: string
          geo_scope: string
          id: string
          is_breaking: boolean
          is_featured: boolean
          place_label: string
          published_at: string
          relevance: number
          slug: string
          state_code: string
          state_name: string
          subheadline: string
          tags: string[]
          title: string
          topics: Json
          total_count: number
          updated_at: string
        }[]
      }
      news_public_sitemap_articles: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          lastmod: string
          slug: string
        }[]
      }
      news_public_sitemap_taxonomy: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_count: number
          kind: string
          lastmod: string
          slug: string
        }[]
      }
      news_public_suggest: {
        Args: { _limit?: number; _q: string }
        Returns: {
          category: string
          kind: string
          label: string
          slug: string
          sublabel: string
        }[]
      }
      news_public_topics: {
        Args: Record<PropertyKey, never>
        Returns: {
          article_count: number
          description: string
          name: string
          slug: string
        }[]
      }
      news_publish: {
        Args: { _article_id: string; _note?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_publish_due: { Args: Record<PropertyKey, never>; Returns: number }
      news_queue_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      news_record_content_save: {
        Args: { _article_id: string; _note?: string }
        Returns: number
      }
      news_record_revision: {
        Args: {
          _action: string
          _actor: string
          _article_id: string
          _from?: Database["public"]["Enums"]["news_editorial_state"]
          _note?: string
          _to?: Database["public"]["Enums"]["news_editorial_state"]
        }
        Returns: number
      }
      news_refresh_search_doc: {
        Args: { _article_id: string }
        Returns: undefined
      }
      news_reject: {
        Args: { _article_id: string; _note: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_report_window: {
        Args: { _from: string; _to: string }
        Returns: unknown
      }
      news_require_publishable: {
        Args: {
          _a: Omit<
            Database["public"]["Tables"]["news_articles"]["Row"],
            Database["public"]["Tables"]["news_articles"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      news_resubscribe: {
        Args: { _consent?: boolean; _token: string }
        Returns: Json
      }
      news_return_to_draft: {
        Args: { _article_id: string; _note?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_schedule: {
        Args: { _article_id: string; _publish_at: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_set_article_topics: {
        Args: { _article_id: string; _topic_slugs: string[] }
        Returns: undefined
      }
      news_set_author: {
        Args: { _article_id: string; _author_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_set_category_active: {
        Args: { _active: boolean; _slug: string }
        Returns: undefined
      }
      news_set_classification: {
        Args: {
          _article_id: string
          _class: Database["public"]["Enums"]["news_content_class"]
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_set_geography: {
        Args: {
          _article_id: string
          _city_id?: string
          _country?: string
          _extra_city_ids?: string[]
          _extra_state_codes?: string[]
          _scope: string
          _state_code?: string
        }
        Returns: undefined
      }
      news_set_prefs: {
        Args: {
          _cities: string[]
          _sections: string[]
          _sid: string
          _states: string[]
          _topics: string[]
        }
        Returns: undefined
      }
      news_since_window: { Args: { _since: string }; Returns: string }
      news_slugify: { Args: { _s: string }; Returns: string }
      news_snapshot: {
        Args: {
          _a: Omit<
            Database["public"]["Tables"]["news_articles"]["Row"],
            Database["public"]["Tables"]["news_articles"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      news_submission_get: { Args: { _id: string }; Returns: Json }
      news_submission_public_row: {
        Args: {
          s: Omit<
            Database["public"]["Tables"]["news_story_submissions"]["Row"],
            Database["public"]["Tables"]["news_story_submissions"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      news_submission_save: {
        Args: {
          _body?: string
          _category?: string
          _city?: string
          _email?: string
          _id?: string
          _media_paths?: string[]
          _name?: string
          _phone?: string
          _rights_attested?: boolean
          _source_url?: string
          _state_code?: string
          _summary?: string
          _title?: string
          _topic?: string
        }
        Returns: Json
      }
      news_submission_submit: { Args: { _id: string }; Returns: Json }
      news_submit_for_review: {
        Args: { _article_id: string; _note?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_subscribe: {
        Args: {
          _cities?: string[]
          _consent?: boolean
          _email: string
          _sections?: string[]
          _source?: string
          _states?: string[]
          _topics?: string[]
        }
        Returns: Json
      }
      news_subscriber_by_token: { Args: { _token: string }; Returns: Json }
      news_token_hash: { Args: { _t: string }; Returns: string }
      news_unsubscribe: {
        Args: { _source?: string; _token: string }
        Returns: Json
      }
      news_update_preferences: {
        Args: {
          _cities?: string[]
          _sections?: string[]
          _states?: string[]
          _token: string
          _topics?: string[]
        }
        Returns: Json
      }
      news_update_published: {
        Args: { _article_id: string; _correction_note?: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_at: string | null
          assigned_editor_id: string | null
          author: string | null
          author_id: string | null
          body: string | null
          business_id: string | null
          canonical_url: string | null
          category: string | null
          category_id: string | null
          content_class: Database["public"]["Enums"]["news_content_class"]
          correction_note: string | null
          cover_image: string | null
          created_at: string
          created_by: string | null
          editorial_state: Database["public"]["Enums"]["news_editorial_state"]
          excerpt: string | null
          first_published_at: string | null
          geo_scope: Database["public"]["Enums"]["news_geo_scope"]
          id: string
          is_breaking: boolean
          is_featured: boolean
          is_sponsored: boolean
          primary_city_id: string | null
          primary_country: string | null
          primary_state_code: string | null
          published_at: string | null
          published_by: string | null
          related_deal_id: string | null
          related_event_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision_count: number
          scheduled_at: string | null
          scheduled_by: string | null
          search_doc: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_submission_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["content_status"]
          subcategory: string | null
          subheadline: string | null
          submitted_at: string | null
          submitted_by: string | null
          tags: string[]
          title: string
          updated_at: string
          updated_by: string | null
          wordpress_imported: boolean
        }
        SetofOptions: {
          from: "*"
          to: "news_articles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_upsert_category: {
        Args: {
          _description?: string
          _is_active?: boolean
          _kicker?: string
          _label: string
          _slug: string
          _sort_order?: number
          _tagline?: string
        }
        Returns: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_active: boolean
          kicker: string | null
          label: string
          slug: string
          sort_order: number
          tagline: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "news_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_upsert_topic: {
        Args: {
          _description?: string
          _is_active?: boolean
          _name: string
          _slug: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "news_topics"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      news_valid_email: { Args: { _email: string }; Returns: boolean }
      news_verify_subscription: { Args: { _token: string }; Returns: Json }
      normalize_search_query: { Args: { _q: string }; Returns: string }
      owner_business_billing: { Args: { _business_id: string }; Returns: Json }
      owner_business_commercial: {
        Args: { _business_id: string }
        Returns: Json
      }
      owner_checkout_availability: {
        Args: { _plan_code?: string }
        Returns: Json
      }
      owner_directory_daily: {
        Args: { _business_id: string; _days?: number; _environment?: string }
        Returns: {
          actions: number
          day: string
          impressions: number
          leads: number
          profile_views: number
        }[]
      }
      owner_directory_metrics: {
        Args: { _business_id: string; _days?: number; _environment?: string }
        Returns: {
          directions_clicks: number
          impressions: number
          lead_forms_opened: number
          leads: number
          other_actions: number
          phone_clicks: number
          prev_actions: number
          prev_impressions: number
          prev_leads: number
          prev_profile_views: number
          profile_views: number
          reviews: number
          started_at: string
          unique_sessions: number
          website_clicks: number
        }[]
      }
      owner_directory_top_queries: {
        Args: {
          _business_id: string
          _days?: number
          _environment?: string
          _limit?: number
        }
        Returns: {
          impressions: number
          profile_views: number
          query: string
        }[]
      }
      owner_featured_availability: {
        Args: { _business_id: string }
        Returns: Json
      }
      owner_weekly_leads_v1: {
        Args: { _weeks?: number }
        Returns: {
          module: string
          qualified_leads: number
          week_start: string
        }[]
      }
      parse_clock_minutes: { Args: { _t: string }; Returns: number }
      public_profile_names: {
        Args: { _user_ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
        }[]
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      recalc_business_rating: {
        Args: { _business_id: string }
        Returns: undefined
      }
      redeem_voucher: {
        Args: { _code: string; _location?: string; _notes?: string }
        Returns: {
          code: string
          created_at: string
          deal_id: string
          expires_at: string | null
          id: string
          issued_at: string
          notes: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_location: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "deal_vouchers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reel_poster_cancel_v1: {
        Args: {
          _asset: string
          _moderation: string
          _reel: string
          _version: number
        }
        Returns: undefined
      }
      reel_poster_provenance_set_v1: {
        Args: {
          _asset: string
          _reel: string
          _seconds?: number
          _source: string
          _version: number
        }
        Returns: undefined
      }
      reel_poster_ready_v1: { Args: { _asset: string }; Returns: boolean }
      reel_poster_state_v1: { Args: { _reel: string }; Returns: Json }
      reels_accept_invitation: { Args: { _token: string }; Returns: Json }
      reels_activate_promotion: {
        Args: { _promotion_id: string }
        Returns: undefined
      }
      reels_admin_capabilities: {
        Args: Record<PropertyKey, never>
        Returns: {
          can_commercial: boolean
          can_review: boolean
          can_view: boolean
        }[]
      }
      reels_audit: {
        Args: {
          _action: string
          _actor: string
          _meta?: Json
          _new?: string
          _old?: string
          _reason?: string
          _reel_id: string
        }
        Returns: undefined
      }
      reels_authorize_promotion_checkout: {
        Args: {
          _environment: string
          _product_code: string
          _reel_id: string
          _user_id: string
        }
        Returns: Json
      }
      reels_build_slug: {
        Args: { _id: string; _title: string }
        Returns: string
      }
      reels_can_commercial: { Args: { _uid: string }; Returns: boolean }
      reels_can_link_deal: {
        Args: { _deal_id: string; _uid: string }
        Returns: boolean
      }
      reels_can_link_event: {
        Args: { _event_id: string; _uid: string }
        Returns: boolean
      }
      reels_can_link_news: {
        Args: { _news_id: string; _uid: string }
        Returns: boolean
      }
      reels_can_review: { Args: { _uid: string }; Returns: boolean }
      reels_can_view: { Args: { _uid: string }; Returns: boolean }
      reels_cancel_promotion: {
        Args: { _promotion_id: string; _reason?: string }
        Returns: undefined
      }
      reels_creator_archive: { Args: { _reel_id: string }; Returns: undefined }
      reels_creator_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      reels_creator_delete_draft: {
        Args: { _reel_id: string }
        Returns: string[]
      }
      reels_creator_engagement: {
        Args: { _days?: number; _environment?: string }
        Returns: Json
      }
      reels_creator_list: {
        Args: { _limit?: number; _offset?: number; _status?: string }
        Returns: {
          archived_at: string
          business_id: string
          caption: string
          category: string
          city: string
          created_at: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          news_article_id: string
          published_at: string
          rejection_reason: string
          slug: string
          source_type: string
          state: string
          status: string
          submitted_at: string
          thumbnail_path: string
          title: string
          total_count: number
          updated_at: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_creator_performance: {
        Args: { _days?: number; _environment?: string }
        Returns: Json
      }
      reels_creator_reel_performance: {
        Args: { _days?: number; _environment?: string; _reel_id: string }
        Returns: Json
      }
      reels_expire_promotions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      reels_for_entity: {
        Args: { _entity_id: string; _kind: string; _limit?: number }
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          published_at: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          thumbnail_path: string
          title: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_interaction_state: {
        Args: { _reel_ids: string[] }
        Returns: {
          liked: boolean
          reel_id: string
          saved: boolean
        }[]
      }
      reels_is_staff: { Args: { _uid: string }; Returns: boolean }
      reels_linkable_entities: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      reels_market_for: {
        Args: { _reel_id: string }
        Returns: {
          capacity: number
          category: string
          city: string
          inventory_id: string
          sellable: boolean
          state: string
        }[]
      }
      reels_market_used: {
        Args: { _category: string; _city: string; _state: string }
        Returns: number
      }
      reels_metrics_core: {
        Args: {
          _env: Database["public"]["Enums"]["analytics_environment"]
          _reel_ids: string[]
          _since: string
        }
        Returns: {
          completions: number
          cta_clicks: number
          impressions: number
          play_starts: number
          qualified_views: number
          reel_id: string
          replays: number
          shares: number
          unique_sessions: number
          w25: number
          w50: number
          w75: number
          watch_seconds: number
        }[]
      }
      reels_my_promotions: {
        Args: Record<PropertyKey, never>
        Returns: {
          effective: boolean
          ends_at: string
          kind: string
          promotion_id: string
          reel_id: string
          status: string
        }[]
      }
      reels_my_reels: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          created_at: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          published_at: string
          rejection_reason: string
          slug: string
          source_type: string
          state: string
          status: string
          submitted_at: string
          thumbnail_path: string
          title: string
          updated_at: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_my_saved: {
        Args: { _limit?: number; _offset?: number }
        Returns: Json
      }
      reels_normalize_surface: { Args: { _surface: string }; Returns: string }
      reels_owns_business: {
        Args: { _business_id: string; _uid: string }
        Returns: boolean
      }
      reels_owns_media: {
        Args: { _kind: string; _path: string; _uid: string }
        Returns: boolean
      }
      reels_pilot_readiness: { Args: Record<PropertyKey, never>; Returns: Json }
      reels_placement_of: { Args: { _reel_id: string }; Returns: string }
      reels_promotion_effective: {
        Args: {
          _ends_at: string
          _reel_status: Database["public"]["Enums"]["reel_status"]
          _starts_at: string
          _status: Database["public"]["Enums"]["reel_promotion_status"]
        }
        Returns: boolean
      }
      reels_promotion_offers: { Args: { _reel_id: string }; Returns: Json }
      reels_public_detail: {
        Args: { _slug: string }
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          published_at: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          thumbnail_path: string
          title: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_public_feed: {
        Args: {
          _category?: string
          _city?: string
          _cursor?: string
          _cursor_id?: string
          _limit?: number
          _state?: string
        }
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          placement: string
          promotion_kind: string
          published_at: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          thumbnail_path: string
          title: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_public_links: {
        Args: { _reel_ids: string[] }
        Returns: {
          entity_id: string
          kind: string
          label: string
          reel_id: string
          slug: string
          subtitle: string
        }[]
      }
      reels_public_search: {
        Args: { _limit?: number; _q: string }
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          published_at: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          thumbnail_path: string
          title: string
          video_path: string
          youtube_id: string
        }[]
      }
      reels_public_search_discovery_v2: {
        Args: {
          _city?: string
          _limit?: number
          _offset?: number
          _q?: string
          _state?: string
        }
        Returns: {
          business_id: string
          caption: string
          category: string
          city: string
          deal_id: string
          duration_seconds: number
          embed_url: string
          event_id: string
          hashtags: string[]
          id: string
          is_featured: boolean
          is_sponsored: boolean
          location: string
          published_at: string
          slug: string
          source_type: string
          sponsor_label: string
          state: string
          thumbnail_path: string
          title: string
          total_count: number
          video_path: string
          youtube_id: string
        }[]
      }
      reels_reel_promotions: {
        Args: { _reel_id: string }
        Returns: {
          advertiser_name: string
          created_at: string
          currency: string
          effective: boolean
          ends_at: string
          id: string
          kind: string
          price_cents: number
          product_code: string
          product_name: string
          source: string
          sponsor_label: string
          starts_at: string
          status: string
        }[]
      }
      reels_refresh_engagement_counts: {
        Args: { _reel_id: string }
        Returns: undefined
      }
      reels_report_submit: {
        Args: { _details?: string; _reason: string; _reel_id: string }
        Returns: string
      }
      reels_require_commercial: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reels_require_review: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reels_require_staff: { Args: Record<PropertyKey, never>; Returns: string }
      reels_require_view: { Args: Record<PropertyKey, never>; Returns: string }
      reels_reserve_promotion: {
        Args: {
          _advertiser?: string
          _label?: string
          _product_code: string
          _reason?: string
          _reel_id: string
          _source?: Database["public"]["Enums"]["reel_promotion_source"]
        }
        Returns: string
      }
      reels_revise: { Args: { _reel_id: string }; Returns: undefined }
      reels_save_draft: {
        Args: { _payload: Json; _reel_id: string }
        Returns: string
      }
      reels_set_like: {
        Args: { _liked: boolean; _reel_id: string }
        Returns: Json
      }
      reels_set_media: {
        Args: {
          _duration_seconds?: number
          _reel_id: string
          _thumbnail_path?: string
          _video_mime?: string
          _video_path?: string
        }
        Returns: undefined
      }
      reels_set_save: {
        Args: { _reel_id: string; _saved: boolean }
        Returns: Json
      }
      reels_slugify: { Args: { _t: string }; Returns: string }
      reels_submit: {
        Args: { _reel_id: string; _rights_attested?: boolean }
        Returns: undefined
      }
      reels_surface_is_preview: { Args: { _surface: string }; Returns: boolean }
      reels_sync_placement: { Args: { _reel_id: string }; Returns: undefined }
      reels_track_events: {
        Args: { _environment?: string; _events: Json; _session_id: string }
        Returns: number
      }
      reserve_featured_campaign: {
        Args: {
          _business_id: string
          _category_id?: string
          _city_id?: string
          _days?: number
          _offer_code?: string
          _reason?: string
          _require_sellable?: boolean
          _source?: string
          _starts_at?: string
          _subscription_id?: string
        }
        Returns: Json
      }
      respond_to_verification_request: {
        Args: {
          _claim_id: string
          _evidence_paths?: string[]
          _response: string
        }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rollup_business_metrics: {
        Args: { _from?: string; _to?: string }
        Returns: number
      }
      saved_list_v1: {
        Args: { _limit?: number; _module: string; _offset?: number }
        Returns: Json
      }
      saved_own_rows_v1: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          entity_id: string
          module: string
        }[]
      }
      saved_public_details_v1: {
        Args: { _id: string; _module: string }
        Returns: Json
      }
      saved_public_eligible_v1: {
        Args: { _id: string; _module: string }
        Returns: boolean
      }
      saved_set_v1: {
        Args: { _id: string; _module: string; _saved: boolean }
        Returns: boolean
      }
      saved_state_v1: {
        Args: { _targets: Json }
        Returns: {
          entity_id: string
          module: string
          saved: boolean
        }[]
      }
      search_businesses: {
        Args: {
          _category?: string
          _city?: string
          _featured_only?: boolean
          _lat?: number
          _limit?: number
          _lng?: number
          _min_rating?: number
          _neighborhood?: string
          _offset?: number
          _open_now?: boolean
          _price_ranges?: string[]
          _q?: string
          _radius_mi?: number
          _sort?: string
          _state?: string
          _verified_only?: boolean
        }
        Returns: {
          address: string
          category: string
          city: string
          cover_image: string
          description: string
          distance_mi: number
          featured: boolean
          has_phone: boolean
          id: string
          latitude: number
          logo: string
          longitude: number
          name: string
          neighborhood: string
          open_now: boolean
          plan: string
          price_range: string
          rating: number
          relevance: number
          reviews_count: number
          slug: string
          state: string
          subcategory: string
          tags: string[]
          total_count: number
          verified: boolean
          website: string
        }[]
      }
      search_businesses_discovery_v2: {
        Args: {
          _category?: string
          _city?: string
          _featured_only?: boolean
          _lat?: number
          _limit?: number
          _lng?: number
          _min_rating?: number
          _neighborhood?: string
          _offset?: number
          _open_now?: boolean
          _price_ranges?: string[]
          _q?: string
          _radius_mi?: number
          _sort?: string
          _state?: string
          _verified_only?: boolean
        }
        Returns: {
          address: string
          category: string
          city: string
          cover_image: string
          description: string
          distance_mi: number
          featured: boolean
          has_phone: boolean
          id: string
          latitude: number
          logo: string
          longitude: number
          name: string
          neighborhood: string
          open_now: boolean
          plan: string
          price_range: string
          rating: number
          relevance: number
          reviews_count: number
          slug: string
          state: string
          subcategory: string
          tags: string[]
          total_count: number
          verified: boolean
          website: string
        }[]
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      storage_business_media_readable: {
        Args: { _name: string }
        Returns: boolean
      }
      storage_marketplace_media_readable: {
        Args: { _name: string }
        Returns: boolean
      }
      storage_reels_object_is_public: {
        Args: { _name: string }
        Returns: boolean
      }
      submit_business_claim: {
        Args: {
          _business_id: string
          _email: string
          _evidence_paths?: string[]
          _full_name: string
          _message?: string
          _phone: string
          _proof_url?: string
          _relationship: Database["public"]["Enums"]["claim_relationship"]
          _verification_method?: Database["public"]["Enums"]["claim_verification_method"]
        }
        Returns: {
          admin_notes: string | null
          business_id: string
          created_at: string
          decision_reason: string | null
          email: string
          evidence_paths: string[]
          existing_owner_id: string | null
          expires_at: string | null
          full_name: string
          id: string
          is_transfer_request: boolean
          message: string | null
          phone: string
          proof_url: string | null
          relationship: Database["public"]["Enums"]["claim_relationship"]
          review_started_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: NonNullable<Json>
          role_at_business: string
          staff_findings: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
          user_id: string
          verification_method:
            | Database["public"]["Enums"]["claim_verification_method"]
            | null
          verification_request_reason: string | null
          verification_requested_at: string | null
          verification_responded_at: string | null
          verification_response: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sync_business_featured_from_campaigns: {
        Args: { _business_id: string }
        Returns: boolean
      }
      unaccent: { Args: { "": string }; Returns: string }
      video_archive: { Args: { _video_id: string }; Returns: undefined }
      video_audit: {
        Args: {
          _action: string
          _actor: string
          _meta?: Json
          _new: string
          _old: string
          _reason?: string
          _video_id: string
        }
        Returns: undefined
      }
      video_is_staff: { Args: { _user_id: string }; Returns: boolean }
      video_owns_business: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      video_parse_source: {
        Args: { _url: string }
        Returns: {
          canonical_url: string
          embed_url: string
          external_id: string
          provider: string
          thumbnail_url: string
        }[]
      }
      video_public_detail: {
        Args: { _ref: string }
        Returns: {
          business_id: string | null
          canonical_url: string | null
          category: string | null
          channel_name: string | null
          city: string | null
          deal_id: string | null
          description: string | null
          duration_seconds: number | null
          embed_url: string | null
          event_id: string | null
          external_video_id: string | null
          id: string | null
          is_featured: boolean | null
          is_sponsored: boolean | null
          location: string | null
          news_article_id: string | null
          provider: string | null
          published_at: string | null
          publisher_name: string | null
          slug: string | null
          sort_weight: number | null
          source_type: string | null
          sponsor_label: string | null
          state: string | null
          tags: string[] | null
          thumbnail: string | null
          title: string | null
          view_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "videos_public_v"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      video_save_draft: {
        Args: { _payload: Json; _video_id: string }
        Returns: string
      }
      video_slugify: { Args: { _t: string }; Returns: string }
      video_submit: { Args: { _video_id: string }; Returns: undefined }
      video_unique_slug: {
        Args: { _id: string; _title: string }
        Returns: string
      }
      videos_public_discovery_v2: {
        Args: { _limit?: number; _offset?: number; _q?: string }
        Returns: {
          category: string
          city: string
          description: string
          id: string
          is_featured: boolean
          is_sponsored: boolean
          published_at: string
          slug: string
          sponsor_label: string
          state: string
          tags: string[]
          thumbnail: string
          title: string
          total_count: number
        }[]
      }
      videos_public_related: {
        Args: { _limit?: number; _video_id: string }
        Returns: {
          business_id: string | null
          canonical_url: string | null
          category: string | null
          channel_name: string | null
          city: string | null
          deal_id: string | null
          description: string | null
          duration_seconds: number | null
          embed_url: string | null
          event_id: string | null
          external_video_id: string | null
          id: string | null
          is_featured: boolean | null
          is_sponsored: boolean | null
          location: string | null
          news_article_id: string | null
          provider: string | null
          published_at: string | null
          publisher_name: string | null
          slug: string | null
          sort_weight: number | null
          source_type: string | null
          sponsor_label: string | null
          state: string | null
          tags: string[] | null
          thumbnail: string | null
          title: string | null
          view_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "videos_public_v"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      videos_workspace: {
        Args: { _limit?: number; _scope?: string; _status?: string }
        Returns: {
          archived_at: string | null
          business_id: string | null
          canonical_url: string | null
          category: Database["public"]["Enums"]["video_category"]
          channel_id: string | null
          channel_name: string | null
          city: string | null
          created_at: string
          deal_id: string | null
          description: string | null
          duration_seconds: number | null
          editor_id: string | null
          embed_url: string | null
          event_id: string | null
          external_video_id: string | null
          featured_end_at: string | null
          featured_start_at: string | null
          id: string
          is_featured: boolean
          is_sponsored: boolean
          last_synced_at: string | null
          location: string | null
          news_article_id: string | null
          original_url: string | null
          provider: string
          provider_channel_name: string | null
          provider_description: string | null
          provider_duration_seconds: number | null
          provider_published_at: string | null
          provider_sync_error: string | null
          provider_sync_status: string
          provider_synced_at: string | null
          provider_thumbnail: string | null
          provider_title: string | null
          published_at: string | null
          publisher_name: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          slug: string | null
          sort_weight: number
          source: string
          source_type: Database["public"]["Enums"]["video_source_type"]
          sponsor_label: string | null
          state: string | null
          status: Database["public"]["Enums"]["video_status"]
          submitted_at: string | null
          submitter_email: string | null
          submitter_id: string | null
          submitter_name: string | null
          submitter_phone: string | null
          tags: string[]
          thumbnail: string | null
          title: string
          updated_at: string
          url: string | null
          view_count: number
          youtube_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "videos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      admin_priority: "low" | "normal" | "high" | "urgent"
      admin_workflow_status:
        | "to_review"
        | "in_progress"
        | "waiting_on_client"
        | "ready_to_publish"
        | "published"
        | "needs_follow_up"
      analytics_environment: "production" | "preview" | "development"
      app_role:
        | "visitor"
        | "business_owner"
        | "advertiser"
        | "admin"
        | "editor"
        | "sales_admin"
        | "moderator"
        | "contributor"
        | "super_admin"
        | "content_manager"
        | "event_organizer"
        | "employer"
      billing_environment: "test" | "live"
      billing_interval: "monthly" | "annual"
      billing_state:
        | "incomplete"
        | "trialing"
        | "active"
        | "past_due"
        | "grace"
        | "unpaid"
        | "canceled"
        | "expired"
      claim_relationship:
        | "owner"
        | "co_owner"
        | "manager"
        | "employee"
        | "marketing_rep"
        | "other"
      claim_status:
        | "pending"
        | "under_review"
        | "verification_required"
        | "approved"
        | "rejected"
        | "cancelled"
        | "revoked"
      claim_verification_method:
        | "business_email"
        | "business_phone"
        | "website"
        | "document"
        | "manual"
        | "existing_relationship"
      classified_status:
        | "active"
        | "sold"
        | "expired"
        | "draft"
        | "removed"
        | "pending"
        | "rejected"
        | "suspended"
        | "archived"
        | "spam"
      classified_type: "sale" | "wanted" | "job" | "rental" | "service" | "free"
      commercial_source:
        | "free_default"
        | "stripe_subscription"
        | "manual_comp"
        | "temporary_override"
        | "promotion"
      content_status: "draft" | "published" | "archived"
      deal_event_type:
        | "deals_search"
        | "deals_impression"
        | "deals_detail_view"
        | "deals_website_click"
        | "deals_phone_click"
        | "deals_directions_click"
        | "deals_promo_code_copy"
        | "deals_save"
        | "deals_unsave"
        | "deals_claim"
        | "deals_voucher_issued"
        | "deals_voucher_redeemed"
      deal_status:
        | "scheduled"
        | "active"
        | "expired"
        | "archived"
        | "draft"
        | "pending"
        | "approved"
        | "featured"
        | "sponsored"
        | "paused"
        | "rejected"
      deal_type:
        | "percent"
        | "dollar"
        | "bogo"
        | "free"
        | "coupon"
        | "gift_card"
        | "package"
        | "event_ticket"
        | "flash"
        | "daily"
        | "weekly"
        | "monthly"
        | "seasonal"
        | "limited"
      deals_activation_stage:
        | "identified"
        | "qualified"
        | "contacted"
        | "invited"
        | "accepted"
        | "deal_started"
        | "deal_submitted"
        | "activated"
        | "not_interested"
        | "unresponsive"
        | "paused"
        | "disqualified"
      deals_invitation_status: "pending" | "accepted" | "expired" | "revoked"
      deals_launch_stage:
        | "internal_testing"
        | "supply_building"
        | "limited_pilot"
        | "public_launch"
      deals_outreach_channel:
        | "phone"
        | "email"
        | "message"
        | "in_person"
        | "other"
      deals_outreach_outcome:
        | "reached"
        | "interested"
        | "follow_up"
        | "no_answer"
        | "not_interested"
        | "invalid_contact"
      directory_event_type:
        | "directory_view"
        | "search_performed"
        | "category_viewed"
        | "city_viewed"
        | "filter_applied"
        | "business_impression"
        | "business_profile_view"
        | "phone_clicked"
        | "website_clicked"
        | "directions_clicked"
        | "email_clicked"
        | "social_clicked"
        | "share_clicked"
        | "save_clicked"
        | "lead_form_opened"
        | "lead_submitted"
        | "review_submitted"
        | "claim_clicked"
        | "location_selected"
        | "current_location_requested"
        | "current_location_success"
        | "current_location_denied"
        | "location_autocomplete_selected"
        | "popular_search_clicked"
        | "radius_filter_applied"
      email_log_status: "scheduled" | "sent" | "failed" | "cancelled"
      event_category:
        | "community"
        | "religious"
        | "cultural"
        | "food"
        | "business"
        | "networking"
        | "concerts"
        | "festivals"
        | "family"
        | "classes"
        | "fundraisers"
      event_discovery_event_type:
        | "events_view"
        | "events_search"
        | "events_zero_result"
        | "events_category_viewed"
        | "events_city_viewed"
        | "events_filter_applied"
        | "events_date_window_applied"
        | "events_location_selected"
        | "events_near_me_requested"
        | "events_near_me_success"
        | "events_near_me_denied"
        | "event_impression"
        | "event_detail_view"
        | "event_save_clicked"
        | "event_share_clicked"
        | "event_calendar_added"
        | "event_directions_clicked"
        | "event_registration_clicked"
        | "event_organizer_clicked"
      event_import_source: "csv" | "gcal" | "ical" | "facebook"
      event_import_status: "pending" | "processing" | "completed" | "failed"
      event_invitation_status:
        | "sent"
        | "opened"
        | "accepted"
        | "expired"
        | "revoked"
      event_payment_provider: "stripe" | "paypal" | "square" | "free" | "manual"
      event_payment_status:
        | "pending"
        | "paid"
        | "failed"
        | "refunded"
        | "cancelled"
      event_source:
        | "organizer_self_service"
        | "invited_organizer"
        | "business_owner"
        | "staff_assisted"
        | "approved_import"
      event_status:
        | "draft"
        | "pending"
        | "published"
        | "featured"
        | "sponsored"
        | "rejected"
        | "archived"
      featured_tier: "free" | "featured" | "premium" | "spotlight"
      job_alert_frequency: "instant" | "daily" | "weekly"
      job_application_method: "easy_apply" | "external" | "email" | "phone"
      job_application_status:
        | "applied"
        | "viewed"
        | "shortlisted"
        | "interview"
        | "rejected"
        | "hired"
        | "withdrawn"
      job_discovery_event_type:
        | "search"
        | "zero_result"
        | "job_impression"
        | "job_view"
        | "apply_click"
        | "application_started"
        | "application_submitted"
        | "save"
        | "alert_created"
      job_experience: "entry" | "mid" | "senior" | "manager" | "executive"
      job_invitation_status: "pending" | "accepted" | "expired" | "revoked"
      job_package_kind:
        | "free"
        | "featured"
        | "sponsored"
        | "urgent"
        | "employer_upgrade"
        | "resume_access"
        | "newsletter_blast"
        | "homepage_placement"
        | "social_promo"
      job_payment_status: "pending" | "paid" | "failed" | "refunded" | "mock"
      job_prospect_stage:
        | "prospect"
        | "contacted"
        | "interested"
        | "follow_up"
        | "invited"
        | "registered"
        | "employer_created"
        | "job_drafted"
        | "job_submitted"
        | "job_published"
        | "application_received"
        | "declined"
      job_status:
        | "draft"
        | "pending"
        | "approved"
        | "rejected"
        | "archived"
        | "expired"
      job_type: "full_time" | "part_time" | "contract" | "temp" | "internship"
      job_work_mode: "onsite" | "remote" | "hybrid"
      lead_status: "new" | "seen" | "closed"
      lead_type: "contact" | "quote" | "consultation"
      listing_condition:
        | "new"
        | "like_new"
        | "good"
        | "fair"
        | "used"
        | "for_parts"
      listing_status:
        | "pending"
        | "approved"
        | "rejected"
        | "draft"
        | "submitted"
        | "pending_review"
        | "published"
        | "suspended"
        | "archived"
      marketplace_event_type:
        | "marketplace_search"
        | "marketplace_category_view"
        | "marketplace_subcategory_view"
        | "marketplace_location_search"
        | "marketplace_search_result_impression"
        | "marketplace_listing_view"
        | "marketplace_listing_save"
        | "marketplace_listing_unsave"
        | "marketplace_inquiry_started"
      marketplace_inquiry_status: "new" | "read" | "replied" | "closed" | "spam"
      marketplace_inquiry_type: "general" | "availability" | "quote" | "service"
      marketplace_launch_state:
        | "development"
        | "internal_testing"
        | "pilot"
        | "live"
        | "paused"
      moderation_status: "pending" | "approved" | "rejected" | "cancelled"
      news_assignment_status:
        | "open"
        | "assigned"
        | "in_progress"
        | "converted"
        | "completed"
        | "cancelled"
      news_campaign_status:
        | "draft"
        | "ready"
        | "scheduled"
        | "sending"
        | "sent"
        | "failed"
        | "cancelled"
        | "blocked"
      news_content_class: "editorial" | "sponsored" | "press_release"
      news_contributor_status:
        | "prospect"
        | "invited"
        | "active"
        | "inactive"
        | "suspended"
        | "archived"
      news_editorial_state:
        | "draft"
        | "in_review"
        | "approved"
        | "scheduled"
        | "published"
        | "rejected"
        | "archived"
      news_event_type:
        | "news_impression"
        | "news_article_view"
        | "news_read_engaged"
        | "news_read_complete"
        | "news_related_click"
        | "news_share_click"
        | "news_search"
        | "news_search_result_click"
        | "news_category_view"
        | "news_topic_view"
        | "news_location_view"
        | "news_cross_module_click"
        | "news_subscribe_attempt"
        | "news_subscribe_success"
        | "news_verify_success"
        | "news_preference_update"
        | "news_unsubscribe"
        | "news_newsletter_click"
      news_geo_scope:
        | "local"
        | "state"
        | "regional"
        | "national"
        | "international"
      news_invitation_status: "pending" | "accepted" | "revoked" | "expired"
      news_outreach_channel:
        | "email"
        | "phone"
        | "referral"
        | "in_person"
        | "other"
      news_pref_kind: "section" | "topic" | "state" | "city"
      news_recipient_status:
        | "queued"
        | "sending"
        | "sent"
        | "failed"
        | "bounced"
        | "skipped"
      news_submission_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "accepted"
        | "rejected"
        | "converted"
      news_subscriber_status:
        | "pending_verification"
        | "active"
        | "unsubscribed"
        | "suppressed"
      organizer_verification_state: "unverified" | "verified" | "suspended"
      payment_status: "pending" | "succeeded" | "failed" | "refunded"
      payout_status: "pending" | "processing" | "paid" | "failed"
      plan_tier: "free" | "featured" | "premium"
      promo_code_kind: "percent" | "fixed"
      reel_category: "Food" | "Events" | "Deals" | "Business" | "Community"
      reel_event_type:
        | "reel_impression"
        | "reel_play_start"
        | "reel_qualified_view"
        | "reel_watch_25"
        | "reel_watch_50"
        | "reel_watch_75"
        | "reel_complete"
        | "reel_replay"
        | "reel_watch_time"
        | "reel_share"
        | "reel_cta_click"
        | "reel_save"
        | "reel_unsave"
        | "reel_like"
        | "reel_unlike"
      reel_invitation_status: "pending" | "accepted" | "expired" | "revoked"
      reel_promotion_kind: "featured_feed" | "sponsored" | "spotlight"
      reel_promotion_source:
        | "stripe"
        | "admin"
        | "complimentary"
        | "service_recovery"
        | "founding"
      reel_promotion_status:
        | "reserved"
        | "active"
        | "completed"
        | "cancelled"
        | "refunded"
      reel_prospect_stage:
        | "prospect"
        | "contacted"
        | "invited"
        | "activated"
        | "first_draft"
        | "submitted"
        | "published"
        | "repeat_publisher"
        | "declined"
      reel_source: "upload" | "youtube"
      reel_status: "draft" | "pending" | "approved" | "rejected" | "archived"
      seller_badge:
        | "none"
        | "verified_seller"
        | "verified_business"
        | "trusted_member"
      subscription_status:
        | "trialing"
        | "active"
        | "past_due"
        | "canceled"
        | "incomplete"
      ticket_checkin_status: "unchecked" | "checked_in"
      ticket_tier_kind:
        | "free_rsvp"
        | "paid"
        | "early_bird"
        | "vip"
        | "family_group"
      video_category:
        | "community_events"
        | "food_restaurants"
        | "business_professionals"
        | "lifestyle_culture"
        | "travel_back_home"
        | "interviews_podcasts"
        | "sponsored"
        | "shorts"
      video_source_type:
        | "external_embed"
        | "desiherald_original"
        | "partner_contributor"
      video_status: "draft" | "pending" | "published" | "rejected" | "archived"
      voucher_status: "issued" | "redeemed" | "expired" | "void"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      admin_priority: ["low", "normal", "high", "urgent"],
      admin_workflow_status: [
        "to_review",
        "in_progress",
        "waiting_on_client",
        "ready_to_publish",
        "published",
        "needs_follow_up",
      ],
      analytics_environment: ["production", "preview", "development"],
      app_role: [
        "visitor",
        "business_owner",
        "advertiser",
        "admin",
        "editor",
        "sales_admin",
        "moderator",
        "contributor",
        "super_admin",
        "content_manager",
        "event_organizer",
        "employer",
      ],
      billing_environment: ["test", "live"],
      billing_interval: ["monthly", "annual"],
      billing_state: [
        "incomplete",
        "trialing",
        "active",
        "past_due",
        "grace",
        "unpaid",
        "canceled",
        "expired",
      ],
      claim_relationship: [
        "owner",
        "co_owner",
        "manager",
        "employee",
        "marketing_rep",
        "other",
      ],
      claim_status: [
        "pending",
        "under_review",
        "verification_required",
        "approved",
        "rejected",
        "cancelled",
        "revoked",
      ],
      claim_verification_method: [
        "business_email",
        "business_phone",
        "website",
        "document",
        "manual",
        "existing_relationship",
      ],
      classified_status: [
        "active",
        "sold",
        "expired",
        "draft",
        "removed",
        "pending",
        "rejected",
        "suspended",
        "archived",
        "spam",
      ],
      classified_type: ["sale", "wanted", "job", "rental", "service", "free"],
      commercial_source: [
        "free_default",
        "stripe_subscription",
        "manual_comp",
        "temporary_override",
        "promotion",
      ],
      content_status: ["draft", "published", "archived"],
      deal_event_type: [
        "deals_search",
        "deals_impression",
        "deals_detail_view",
        "deals_website_click",
        "deals_phone_click",
        "deals_directions_click",
        "deals_promo_code_copy",
        "deals_save",
        "deals_unsave",
        "deals_claim",
        "deals_voucher_issued",
        "deals_voucher_redeemed",
      ],
      deal_status: [
        "scheduled",
        "active",
        "expired",
        "archived",
        "draft",
        "pending",
        "approved",
        "featured",
        "sponsored",
        "paused",
        "rejected",
      ],
      deal_type: [
        "percent",
        "dollar",
        "bogo",
        "free",
        "coupon",
        "gift_card",
        "package",
        "event_ticket",
        "flash",
        "daily",
        "weekly",
        "monthly",
        "seasonal",
        "limited",
      ],
      deals_activation_stage: [
        "identified",
        "qualified",
        "contacted",
        "invited",
        "accepted",
        "deal_started",
        "deal_submitted",
        "activated",
        "not_interested",
        "unresponsive",
        "paused",
        "disqualified",
      ],
      deals_invitation_status: ["pending", "accepted", "expired", "revoked"],
      deals_launch_stage: [
        "internal_testing",
        "supply_building",
        "limited_pilot",
        "public_launch",
      ],
      deals_outreach_channel: [
        "phone",
        "email",
        "message",
        "in_person",
        "other",
      ],
      deals_outreach_outcome: [
        "reached",
        "interested",
        "follow_up",
        "no_answer",
        "not_interested",
        "invalid_contact",
      ],
      directory_event_type: [
        "directory_view",
        "search_performed",
        "category_viewed",
        "city_viewed",
        "filter_applied",
        "business_impression",
        "business_profile_view",
        "phone_clicked",
        "website_clicked",
        "directions_clicked",
        "email_clicked",
        "social_clicked",
        "share_clicked",
        "save_clicked",
        "lead_form_opened",
        "lead_submitted",
        "review_submitted",
        "claim_clicked",
        "location_selected",
        "current_location_requested",
        "current_location_success",
        "current_location_denied",
        "location_autocomplete_selected",
        "popular_search_clicked",
        "radius_filter_applied",
      ],
      email_log_status: ["scheduled", "sent", "failed", "cancelled"],
      event_category: [
        "community",
        "religious",
        "cultural",
        "food",
        "business",
        "networking",
        "concerts",
        "festivals",
        "family",
        "classes",
        "fundraisers",
      ],
      event_discovery_event_type: [
        "events_view",
        "events_search",
        "events_zero_result",
        "events_category_viewed",
        "events_city_viewed",
        "events_filter_applied",
        "events_date_window_applied",
        "events_location_selected",
        "events_near_me_requested",
        "events_near_me_success",
        "events_near_me_denied",
        "event_impression",
        "event_detail_view",
        "event_save_clicked",
        "event_share_clicked",
        "event_calendar_added",
        "event_directions_clicked",
        "event_registration_clicked",
        "event_organizer_clicked",
      ],
      event_import_source: ["csv", "gcal", "ical", "facebook"],
      event_import_status: ["pending", "processing", "completed", "failed"],
      event_invitation_status: [
        "sent",
        "opened",
        "accepted",
        "expired",
        "revoked",
      ],
      event_payment_provider: ["stripe", "paypal", "square", "free", "manual"],
      event_payment_status: [
        "pending",
        "paid",
        "failed",
        "refunded",
        "cancelled",
      ],
      event_source: [
        "organizer_self_service",
        "invited_organizer",
        "business_owner",
        "staff_assisted",
        "approved_import",
      ],
      event_status: [
        "draft",
        "pending",
        "published",
        "featured",
        "sponsored",
        "rejected",
        "archived",
      ],
      featured_tier: ["free", "featured", "premium", "spotlight"],
      job_alert_frequency: ["instant", "daily", "weekly"],
      job_application_method: ["easy_apply", "external", "email", "phone"],
      job_application_status: [
        "applied",
        "viewed",
        "shortlisted",
        "interview",
        "rejected",
        "hired",
        "withdrawn",
      ],
      job_discovery_event_type: [
        "search",
        "zero_result",
        "job_impression",
        "job_view",
        "apply_click",
        "application_started",
        "application_submitted",
        "save",
        "alert_created",
      ],
      job_experience: ["entry", "mid", "senior", "manager", "executive"],
      job_invitation_status: ["pending", "accepted", "expired", "revoked"],
      job_package_kind: [
        "free",
        "featured",
        "sponsored",
        "urgent",
        "employer_upgrade",
        "resume_access",
        "newsletter_blast",
        "homepage_placement",
        "social_promo",
      ],
      job_payment_status: ["pending", "paid", "failed", "refunded", "mock"],
      job_prospect_stage: [
        "prospect",
        "contacted",
        "interested",
        "follow_up",
        "invited",
        "registered",
        "employer_created",
        "job_drafted",
        "job_submitted",
        "job_published",
        "application_received",
        "declined",
      ],
      job_status: [
        "draft",
        "pending",
        "approved",
        "rejected",
        "archived",
        "expired",
      ],
      job_type: ["full_time", "part_time", "contract", "temp", "internship"],
      job_work_mode: ["onsite", "remote", "hybrid"],
      lead_status: ["new", "seen", "closed"],
      lead_type: ["contact", "quote", "consultation"],
      listing_condition: [
        "new",
        "like_new",
        "good",
        "fair",
        "used",
        "for_parts",
      ],
      listing_status: [
        "pending",
        "approved",
        "rejected",
        "draft",
        "submitted",
        "pending_review",
        "published",
        "suspended",
        "archived",
      ],
      marketplace_event_type: [
        "marketplace_search",
        "marketplace_category_view",
        "marketplace_subcategory_view",
        "marketplace_location_search",
        "marketplace_search_result_impression",
        "marketplace_listing_view",
        "marketplace_listing_save",
        "marketplace_listing_unsave",
        "marketplace_inquiry_started",
      ],
      marketplace_inquiry_status: ["new", "read", "replied", "closed", "spam"],
      marketplace_inquiry_type: ["general", "availability", "quote", "service"],
      marketplace_launch_state: [
        "development",
        "internal_testing",
        "pilot",
        "live",
        "paused",
      ],
      moderation_status: ["pending", "approved", "rejected", "cancelled"],
      news_assignment_status: [
        "open",
        "assigned",
        "in_progress",
        "converted",
        "completed",
        "cancelled",
      ],
      news_campaign_status: [
        "draft",
        "ready",
        "scheduled",
        "sending",
        "sent",
        "failed",
        "cancelled",
        "blocked",
      ],
      news_content_class: ["editorial", "sponsored", "press_release"],
      news_contributor_status: [
        "prospect",
        "invited",
        "active",
        "inactive",
        "suspended",
        "archived",
      ],
      news_editorial_state: [
        "draft",
        "in_review",
        "approved",
        "scheduled",
        "published",
        "rejected",
        "archived",
      ],
      news_event_type: [
        "news_impression",
        "news_article_view",
        "news_read_engaged",
        "news_read_complete",
        "news_related_click",
        "news_share_click",
        "news_search",
        "news_search_result_click",
        "news_category_view",
        "news_topic_view",
        "news_location_view",
        "news_cross_module_click",
        "news_subscribe_attempt",
        "news_subscribe_success",
        "news_verify_success",
        "news_preference_update",
        "news_unsubscribe",
        "news_newsletter_click",
      ],
      news_geo_scope: [
        "local",
        "state",
        "regional",
        "national",
        "international",
      ],
      news_invitation_status: ["pending", "accepted", "revoked", "expired"],
      news_outreach_channel: [
        "email",
        "phone",
        "referral",
        "in_person",
        "other",
      ],
      news_pref_kind: ["section", "topic", "state", "city"],
      news_recipient_status: [
        "queued",
        "sending",
        "sent",
        "failed",
        "bounced",
        "skipped",
      ],
      news_submission_status: [
        "draft",
        "submitted",
        "under_review",
        "accepted",
        "rejected",
        "converted",
      ],
      news_subscriber_status: [
        "pending_verification",
        "active",
        "unsubscribed",
        "suppressed",
      ],
      organizer_verification_state: ["unverified", "verified", "suspended"],
      payment_status: ["pending", "succeeded", "failed", "refunded"],
      payout_status: ["pending", "processing", "paid", "failed"],
      plan_tier: ["free", "featured", "premium"],
      promo_code_kind: ["percent", "fixed"],
      reel_category: ["Food", "Events", "Deals", "Business", "Community"],
      reel_event_type: [
        "reel_impression",
        "reel_play_start",
        "reel_qualified_view",
        "reel_watch_25",
        "reel_watch_50",
        "reel_watch_75",
        "reel_complete",
        "reel_replay",
        "reel_watch_time",
        "reel_share",
        "reel_cta_click",
        "reel_save",
        "reel_unsave",
        "reel_like",
        "reel_unlike",
      ],
      reel_invitation_status: ["pending", "accepted", "expired", "revoked"],
      reel_promotion_kind: ["featured_feed", "sponsored", "spotlight"],
      reel_promotion_source: [
        "stripe",
        "admin",
        "complimentary",
        "service_recovery",
        "founding",
      ],
      reel_promotion_status: [
        "reserved",
        "active",
        "completed",
        "cancelled",
        "refunded",
      ],
      reel_prospect_stage: [
        "prospect",
        "contacted",
        "invited",
        "activated",
        "first_draft",
        "submitted",
        "published",
        "repeat_publisher",
        "declined",
      ],
      reel_source: ["upload", "youtube"],
      reel_status: ["draft", "pending", "approved", "rejected", "archived"],
      seller_badge: [
        "none",
        "verified_seller",
        "verified_business",
        "trusted_member",
      ],
      subscription_status: [
        "trialing",
        "active",
        "past_due",
        "canceled",
        "incomplete",
      ],
      ticket_checkin_status: ["unchecked", "checked_in"],
      ticket_tier_kind: [
        "free_rsvp",
        "paid",
        "early_bird",
        "vip",
        "family_group",
      ],
      video_category: [
        "community_events",
        "food_restaurants",
        "business_professionals",
        "lifestyle_culture",
        "travel_back_home",
        "interviews_podcasts",
        "sponsored",
        "shorts",
      ],
      video_source_type: [
        "external_embed",
        "desiherald_original",
        "partner_contributor",
      ],
      video_status: ["draft", "pending", "published", "rejected", "archived"],
      voucher_status: ["issued", "redeemed", "expired", "void"],
    },
  },
} as const
