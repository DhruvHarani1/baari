export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_profile_id: string | null;
          after: Json | null;
          before: Json | null;
          created_at: string;
          entity: string;
          entity_id: string | null;
          id: number;
          organization_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_profile_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity: string;
          entity_id?: string | null;
          id?: never;
          organization_id?: string | null;
        };
        Update: {
          action?: string;
          actor_profile_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity?: string;
          entity_id?: string | null;
          id?: never;
          organization_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_profile_id_fkey';
            columns: ['actor_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'audit_logs_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      billing_events: {
        Row: {
          event: string;
          id: string;
          razorpay_subscription_id: string | null;
          received_at: string;
        };
        ComputedFields: never;
        Insert: {
          event: string;
          id: string;
          razorpay_subscription_id?: string | null;
          received_at?: string;
        };
        Update: {
          event?: string;
          id?: string;
          razorpay_subscription_id?: string | null;
          received_at?: string;
        };
        Relationships: [];
      };
      clinic_secrets: {
        Row: {
          clinic_id: string;
          created_at: string;
          desk_qr_code: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          desk_qr_code?: string;
          updated_at?: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          desk_qr_code?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'clinic_secrets_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: true;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
        ];
      };
      clinics: {
        Row: {
          address_line: string | null;
          city: string | null;
          created_at: string;
          deleted_at: string | null;
          id: string;
          is_active: boolean;
          lat: number | null;
          lng: number | null;
          name: string;
          organization_id: string;
          phone: string | null;
          pincode: string | null;
          settings: NonNullable<Json>;
          slug: string;
          state: string | null;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address_line?: string | null;
          city?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_active?: boolean;
          lat?: number | null;
          lng?: number | null;
          name: string;
          organization_id: string;
          phone?: string | null;
          pincode?: string | null;
          settings?: NonNullable<Json>;
          slug?: string;
          state?: string | null;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          address_line?: string | null;
          city?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_active?: boolean;
          lat?: number | null;
          lng?: number | null;
          name?: string;
          organization_id?: string;
          phone?: string | null;
          pincode?: string | null;
          settings?: NonNullable<Json>;
          slug?: string;
          state?: string | null;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'clinics_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_doctor_stats: {
        Row: {
          avg_consult_minutes: number | null;
          avg_wait_minutes: number | null;
          cancelled: number;
          date: string;
          doctor_id: string;
          no_shows: number;
          seen: number;
          tokens_total: number;
        };
        ComputedFields: never;
        Insert: {
          avg_consult_minutes?: number | null;
          avg_wait_minutes?: number | null;
          cancelled?: number;
          date: string;
          doctor_id: string;
          no_shows?: number;
          seen?: number;
          tokens_total?: number;
        };
        Update: {
          avg_consult_minutes?: number | null;
          avg_wait_minutes?: number | null;
          cancelled?: number;
          date?: string;
          doctor_id?: string;
          no_shows?: number;
          seen?: number;
          tokens_total?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_doctor_stats_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
        ];
      };
      devices: {
        Row: {
          created_at: string;
          id: string;
          last_seen_at: string;
          platform: string;
          profile_id: string;
          push_token: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform: string;
          profile_id: string;
          push_token: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform?: string;
          profile_id?: string;
          push_token?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'devices_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      display_screens: {
        Row: {
          clinic_id: string;
          created_at: string;
          doctor_ids: string[];
          id: string;
          language: string;
          last_seen_at: string | null;
          name: string;
          secret_code: string;
          updated_at: string;
          voice_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          doctor_ids?: string[];
          id?: string;
          language?: string;
          last_seen_at?: string | null;
          name?: string;
          secret_code?: string;
          updated_at?: string;
          voice_enabled?: boolean;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          doctor_ids?: string[];
          id?: string;
          language?: string;
          last_seen_at?: string | null;
          name?: string;
          secret_code?: string;
          updated_at?: string;
          voice_enabled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'display_screens_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
        ];
      };
      doctor_sessions: {
        Row: {
          allow_remote_booking: boolean;
          booking_opens_minutes_before: number;
          calling_mode: Database['public']['Enums']['calling_mode'];
          created_at: string;
          doctor_id: string;
          end_time: string;
          id: string;
          is_active: boolean;
          max_tokens: number;
          name: string;
          start_time: string;
          updated_at: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          allow_remote_booking?: boolean;
          booking_opens_minutes_before?: number;
          calling_mode?: Database['public']['Enums']['calling_mode'];
          created_at?: string;
          doctor_id: string;
          end_time: string;
          id?: string;
          is_active?: boolean;
          max_tokens?: number;
          name?: string;
          start_time: string;
          updated_at?: string;
          weekday: number;
        };
        Update: {
          allow_remote_booking?: boolean;
          booking_opens_minutes_before?: number;
          calling_mode?: Database['public']['Enums']['calling_mode'];
          created_at?: string;
          doctor_id?: string;
          end_time?: string;
          id?: string;
          is_active?: boolean;
          max_tokens?: number;
          name?: string;
          start_time?: string;
          updated_at?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'doctor_sessions_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
        ];
      };
      doctors: {
        Row: {
          avg_consult_minutes: number;
          clinic_id: string;
          created_at: string;
          display_name: string;
          id: string;
          is_active: boolean;
          profile_id: string | null;
          qualification: string | null;
          registration_council: string | null;
          registration_number: string | null;
          speciality: string | null;
          updated_at: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          avg_consult_minutes?: number;
          clinic_id: string;
          created_at?: string;
          display_name: string;
          id?: string;
          is_active?: boolean;
          profile_id?: string | null;
          qualification?: string | null;
          registration_council?: string | null;
          registration_number?: string | null;
          speciality?: string | null;
          updated_at?: string;
          verified_at?: string | null;
        };
        Update: {
          avg_consult_minutes?: number;
          clinic_id?: string;
          created_at?: string;
          display_name?: string;
          id?: string;
          is_active?: boolean;
          profile_id?: string | null;
          qualification?: string | null;
          registration_council?: string | null;
          registration_number?: string | null;
          speciality?: string | null;
          updated_at?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'doctors_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'doctors_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invites: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          email: string | null;
          expires_at: string;
          id: string;
          invited_by: string;
          organization_id: string;
          phone: string | null;
          role: Database['public']['Enums']['member_role'];
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string | null;
          expires_at?: string;
          id?: string;
          invited_by: string;
          organization_id: string;
          phone?: string | null;
          role: Database['public']['Enums']['member_role'];
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string | null;
          expires_at?: string;
          id?: string;
          invited_by?: string;
          organization_id?: string;
          phone?: string | null;
          role?: Database['public']['Enums']['member_role'];
        };
        Relationships: [
          {
            foreignKeyName: 'invites_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invites_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      invoice_counters: {
        Row: {
          financial_year: string;
          last_no: number;
        };
        ComputedFields: never;
        Insert: {
          financial_year: string;
          last_no?: number;
        };
        Update: {
          financial_year?: string;
          last_no?: number;
        };
        Relationships: [];
      };
      manual_payments: {
        Row: {
          amount_paise: number;
          billing_interval: string;
          created_at: string;
          id: string;
          organization_id: string;
          paid_until: string | null;
          payment_id: string | null;
          plan_id: string;
          reference: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database['public']['Enums']['manual_payment_status'];
          submitted_by: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          billing_interval: string;
          created_at?: string;
          id?: string;
          organization_id: string;
          paid_until?: string | null;
          payment_id?: string | null;
          plan_id: string;
          reference: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database['public']['Enums']['manual_payment_status'];
          submitted_by: string;
          updated_at?: string;
        };
        Update: {
          amount_paise?: number;
          billing_interval?: string;
          created_at?: string;
          id?: string;
          organization_id?: string;
          paid_until?: string | null;
          payment_id?: string | null;
          plan_id?: string;
          reference?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database['public']['Enums']['manual_payment_status'];
          submitted_by?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'manual_payments_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'manual_payments_payment_id_fkey';
            columns: ['payment_id'];
            isOneToOne: false;
            referencedRelation: 'payments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'manual_payments_plan_id_fkey';
            columns: ['plan_id'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'manual_payments_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'manual_payments_submitted_by_fkey';
            columns: ['submitted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          id: string;
          organization_id: string;
          profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status: Database['public']['Enums']['membership_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          organization_id: string;
          profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['membership_status'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          organization_id?: string;
          profile_id?: string;
          role?: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['membership_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memberships_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memberships_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      message_usage: {
        Row: {
          month: string;
          organization_id: string;
          sms_count: number;
          whatsapp_count: number;
        };
        ComputedFields: never;
        Insert: {
          month: string;
          organization_id: string;
          sms_count?: number;
          whatsapp_count?: number;
        };
        Update: {
          month?: string;
          organization_id?: string;
          sms_count?: number;
          whatsapp_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'message_usage_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          channel: Database['public']['Enums']['notification_channel'];
          created_at: string;
          dedupe_key: string;
          error: string | null;
          id: string;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          phone: string | null;
          profile_id: string | null;
          sent_at: string | null;
          status: Database['public']['Enums']['notification_status'];
          template: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel: Database['public']['Enums']['notification_channel'];
          created_at?: string;
          dedupe_key: string;
          error?: string | null;
          id?: string;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          phone?: string | null;
          profile_id?: string | null;
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_status'];
          template: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          channel?: Database['public']['Enums']['notification_channel'];
          created_at?: string;
          dedupe_key?: string;
          error?: string | null;
          id?: string;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          phone?: string | null;
          profile_id?: string | null;
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_status'];
          template?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_outbox_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          created_at: string;
          default_thresholds: number[];
          profile_id: string;
          push_enabled: boolean;
          updated_at: string;
          whatsapp_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_thresholds?: number[];
          profile_id: string;
          push_enabled?: boolean;
          updated_at?: string;
          whatsapp_enabled?: boolean;
        };
        Update: {
          created_at?: string;
          default_thresholds?: number[];
          profile_id?: string;
          push_enabled?: boolean;
          updated_at?: string;
          whatsapp_enabled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      organizations: {
        Row: {
          billing_email: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          gstin: string | null;
          id: string;
          name: string;
          status: Database['public']['Enums']['org_status'];
          type: Database['public']['Enums']['org_type'];
          updated_at: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          billing_email?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          gstin?: string | null;
          id?: string;
          name: string;
          status?: Database['public']['Enums']['org_status'];
          type?: Database['public']['Enums']['org_type'];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          billing_email?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          gstin?: string | null;
          id?: string;
          name?: string;
          status?: Database['public']['Enums']['org_status'];
          type?: Database['public']['Enums']['org_type'];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'organizations_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organizations_verified_by_fkey';
            columns: ['verified_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      patient_people: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          full_name: string;
          id: string;
          owner_profile_id: string;
          relation: Database['public']['Enums']['relation_type'];
          updated_at: string;
          year_of_birth: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          full_name: string;
          id?: string;
          owner_profile_id: string;
          relation?: Database['public']['Enums']['relation_type'];
          updated_at?: string;
          year_of_birth?: number | null;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          full_name?: string;
          id?: string;
          owner_profile_id?: string;
          relation?: Database['public']['Enums']['relation_type'];
          updated_at?: string;
          year_of_birth?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'patient_people_owner_profile_id_fkey';
            columns: ['owner_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          amount_paise: number;
          created_at: string;
          gst_paise: number;
          id: string;
          invoice_number: string | null;
          invoice_url: string | null;
          paid_at: string | null;
          razorpay_payment_id: string | null;
          status: Database['public']['Enums']['payment_status'];
          subscription_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          created_at?: string;
          gst_paise?: number;
          id?: string;
          invoice_number?: string | null;
          invoice_url?: string | null;
          paid_at?: string | null;
          razorpay_payment_id?: string | null;
          status: Database['public']['Enums']['payment_status'];
          subscription_id: string;
          updated_at?: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          gst_paise?: number;
          id?: string;
          invoice_number?: string | null;
          invoice_url?: string | null;
          paid_at?: string | null;
          razorpay_payment_id?: string | null;
          status?: Database['public']['Enums']['payment_status'];
          subscription_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_subscription_id_fkey';
            columns: ['subscription_id'];
            isOneToOne: false;
            referencedRelation: 'subscriptions';
            referencedColumns: ['id'];
          },
        ];
      };
      plans: {
        Row: {
          code: string;
          created_at: string;
          features: NonNullable<Json>;
          id: string;
          included_messages: number;
          is_active: boolean;
          max_doctors: number;
          max_staff: number;
          name: string;
          price_paise_monthly: number;
          price_paise_yearly: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          features?: NonNullable<Json>;
          id?: string;
          included_messages?: number;
          is_active?: boolean;
          max_doctors: number;
          max_staff: number;
          name: string;
          price_paise_monthly: number;
          price_paise_yearly: number;
          updated_at?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          features?: NonNullable<Json>;
          id?: string;
          included_messages?: number;
          is_active?: boolean;
          max_doctors?: number;
          max_staff?: number;
          name?: string;
          price_paise_monthly?: number;
          price_paise_yearly?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_settings: {
        Row: {
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'platform_settings_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          full_name: string | null;
          id: string;
          is_platform_admin: boolean;
          phone: string | null;
          preferred_language: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          full_name?: string | null;
          id: string;
          is_platform_admin?: boolean;
          phone?: string | null;
          preferred_language?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          full_name?: string | null;
          id?: string;
          is_platform_admin?: boolean;
          phone?: string | null;
          preferred_language?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      queue_action_requests: {
        Row: {
          actor_profile_id: string | null;
          created_at: string;
          queue_id: string | null;
          request_id: string;
          result: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          actor_profile_id?: string | null;
          created_at?: string;
          queue_id?: string | null;
          request_id: string;
          result: NonNullable<Json>;
        };
        Update: {
          actor_profile_id?: string | null;
          created_at?: string;
          queue_id?: string | null;
          request_id?: string;
          result?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'queue_action_requests_actor_profile_id_fkey';
            columns: ['actor_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'queue_action_requests_queue_id_fkey';
            columns: ['queue_id'];
            isOneToOne: false;
            referencedRelation: 'queues';
            referencedColumns: ['id'];
          },
        ];
      };
      queues: {
        Row: {
          bookings_closed: boolean;
          clinic_id: string;
          closed_at: string | null;
          created_at: string;
          current_token_id: string | null;
          current_token_no: number | null;
          date: string;
          doctor_id: string;
          doctor_session_id: string;
          id: string;
          last_token_no: number;
          opened_at: string;
          paused_message: string | null;
          status: Database['public']['Enums']['queue_status'];
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          bookings_closed?: boolean;
          clinic_id: string;
          closed_at?: string | null;
          created_at?: string;
          current_token_id?: string | null;
          current_token_no?: number | null;
          date: string;
          doctor_id: string;
          doctor_session_id: string;
          id?: string;
          last_token_no?: number;
          opened_at?: string;
          paused_message?: string | null;
          status?: Database['public']['Enums']['queue_status'];
          updated_at?: string;
          version?: number;
        };
        Update: {
          bookings_closed?: boolean;
          clinic_id?: string;
          closed_at?: string | null;
          created_at?: string;
          current_token_id?: string | null;
          current_token_no?: number | null;
          date?: string;
          doctor_id?: string;
          doctor_session_id?: string;
          id?: string;
          last_token_no?: number;
          opened_at?: string;
          paused_message?: string | null;
          status?: Database['public']['Enums']['queue_status'];
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'queues_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'queues_current_token_fk';
            columns: ['current_token_id'];
            isOneToOne: false;
            referencedRelation: 'tokens';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'queues_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'queues_doctor_session_id_fkey';
            columns: ['doctor_session_id'];
            isOneToOne: false;
            referencedRelation: 'doctor_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      schedule_exceptions: {
        Row: {
          created_at: string;
          date: string;
          doctor_id: string;
          end_time: string | null;
          id: string;
          note: string | null;
          session_id: string | null;
          start_time: string | null;
          type: Database['public']['Enums']['exception_type'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          doctor_id: string;
          end_time?: string | null;
          id?: string;
          note?: string | null;
          session_id?: string | null;
          start_time?: string | null;
          type?: Database['public']['Enums']['exception_type'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          doctor_id?: string;
          end_time?: string | null;
          id?: string;
          note?: string | null;
          session_id?: string | null;
          start_time?: string | null;
          type?: Database['public']['Enums']['exception_type'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'schedule_exceptions_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'schedule_exceptions_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'doctor_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      subscriptions: {
        Row: {
          billing_interval: string;
          cancel_at_period_end: boolean;
          created_at: string;
          current_period_end: string | null;
          current_period_start: string | null;
          id: string;
          organization_id: string;
          override_note: string | null;
          override_until: string | null;
          pending_interval: string | null;
          pending_plan_id: string | null;
          plan_id: string;
          razorpay_subscription_id: string | null;
          status: Database['public']['Enums']['subscription_status'];
          trial_ends_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          billing_interval?: string;
          cancel_at_period_end?: boolean;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          organization_id: string;
          override_note?: string | null;
          override_until?: string | null;
          pending_interval?: string | null;
          pending_plan_id?: string | null;
          plan_id: string;
          razorpay_subscription_id?: string | null;
          status?: Database['public']['Enums']['subscription_status'];
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing_interval?: string;
          cancel_at_period_end?: boolean;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          organization_id?: string;
          override_note?: string | null;
          override_until?: string | null;
          pending_interval?: string | null;
          pending_plan_id?: string | null;
          plan_id?: string;
          razorpay_subscription_id?: string | null;
          status?: Database['public']['Enums']['subscription_status'];
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subscriptions_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: true;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subscriptions_pending_plan_id_fkey';
            columns: ['pending_plan_id'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subscriptions_plan_id_fkey';
            columns: ['plan_id'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['id'];
          },
        ];
      };
      token_events: {
        Row: {
          action_id: string;
          actor_profile_id: string | null;
          created_at: string;
          from_status: Database['public']['Enums']['token_status'] | null;
          id: number;
          metadata: NonNullable<Json>;
          queue_id: string;
          to_status: Database['public']['Enums']['token_status'] | null;
          token_id: string;
          type: Database['public']['Enums']['token_event_type'];
          undoable: boolean;
          undone_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          action_id: string;
          actor_profile_id?: string | null;
          created_at?: string;
          from_status?: Database['public']['Enums']['token_status'] | null;
          id?: never;
          metadata?: NonNullable<Json>;
          queue_id: string;
          to_status?: Database['public']['Enums']['token_status'] | null;
          token_id: string;
          type: Database['public']['Enums']['token_event_type'];
          undoable?: boolean;
          undone_at?: string | null;
        };
        Update: {
          action_id?: string;
          actor_profile_id?: string | null;
          created_at?: string;
          from_status?: Database['public']['Enums']['token_status'] | null;
          id?: never;
          metadata?: NonNullable<Json>;
          queue_id?: string;
          to_status?: Database['public']['Enums']['token_status'] | null;
          token_id?: string;
          type?: Database['public']['Enums']['token_event_type'];
          undoable?: boolean;
          undone_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'token_events_actor_profile_id_fkey';
            columns: ['actor_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'token_events_queue_id_fkey';
            columns: ['queue_id'];
            isOneToOne: false;
            referencedRelation: 'queues';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'token_events_token_id_fkey';
            columns: ['token_id'];
            isOneToOne: false;
            referencedRelation: 'tokens';
            referencedColumns: ['id'];
          },
        ];
      };
      tokens: {
        Row: {
          arrived_at: string | null;
          booked_by_profile_id: string | null;
          called_at: string | null;
          cancelled_at: string | null;
          created_at: string;
          done_at: string | null;
          id: string;
          is_priority: boolean;
          notify_thresholds: number[];
          patient_person_id: string | null;
          public_code: string;
          queue_id: string;
          request_id: string | null;
          sort_key: number;
          source: Database['public']['Enums']['token_source'];
          status: Database['public']['Enums']['token_status'];
          token_no: number;
          updated_at: string;
          walkin_name: string | null;
          walkin_phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          arrived_at?: string | null;
          booked_by_profile_id?: string | null;
          called_at?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          done_at?: string | null;
          id?: string;
          is_priority?: boolean;
          notify_thresholds?: number[];
          patient_person_id?: string | null;
          public_code?: string;
          queue_id: string;
          request_id?: string | null;
          sort_key: number;
          source: Database['public']['Enums']['token_source'];
          status?: Database['public']['Enums']['token_status'];
          token_no: number;
          updated_at?: string;
          walkin_name?: string | null;
          walkin_phone?: string | null;
        };
        Update: {
          arrived_at?: string | null;
          booked_by_profile_id?: string | null;
          called_at?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          done_at?: string | null;
          id?: string;
          is_priority?: boolean;
          notify_thresholds?: number[];
          patient_person_id?: string | null;
          public_code?: string;
          queue_id?: string;
          request_id?: string | null;
          sort_key?: number;
          source?: Database['public']['Enums']['token_source'];
          status?: Database['public']['Enums']['token_status'];
          token_no?: number;
          updated_at?: string;
          walkin_name?: string | null;
          walkin_phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'tokens_booked_by_profile_id_fkey';
            columns: ['booked_by_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tokens_patient_person_id_fkey';
            columns: ['patient_person_id'];
            isOneToOne: false;
            referencedRelation: 'patient_people';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tokens_queue_id_fkey';
            columns: ['queue_id'];
            isOneToOne: false;
            referencedRelation: 'queues';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_my_invites: { Args: Record<PropertyKey, never>; Returns: number };
      add_walkin: {
        Args: {
          p_name: string;
          p_phone?: string;
          p_priority?: boolean;
          p_request_id?: string;
          p_session_id: string;
        };
        Returns: Json;
      };
      admin_clinic_overview: { Args: { p_clinic: string }; Returns: Json };
      admin_get_settings: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_list_manual_payments: {
        Args: { p_status?: Database['public']['Enums']['manual_payment_status'] };
        Returns: Json;
      };
      admin_list_organizations: {
        Args: { p_search?: string; p_status?: Database['public']['Enums']['org_status'] };
        Returns: Json;
      };
      admin_metrics: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_override_subscription: {
        Args: { p_note: string; p_org: string; p_plan_code: string; p_until: string };
        Returns: undefined;
      };
      admin_review_manual_payment: {
        Args: { p_approve: boolean; p_id: string; p_note?: string };
        Returns: Json;
      };
      admin_set_upi: { Args: { p_payee: string; p_vpa: string }; Returns: undefined };
      billing_apply_event: {
        Args: { p_event: string; p_event_id: string; p_payment?: Json; p_subscription: Json };
        Returns: boolean;
      };
      billing_attach_subscription: {
        Args: { p_org: string; p_razorpay_subscription_id: string };
        Returns: undefined;
      };
      billing_claim_upi: {
        Args: { p_interval: string; p_org: string; p_plan_code: string; p_reference: string };
        Returns: string;
      };
      billing_mark_cancelling: { Args: { p_org: string }; Returns: undefined };
      billing_prepare: {
        Args: { p_interval: string; p_org: string; p_plan_code: string };
        Returns: Json;
      };
      book_token: {
        Args: { p_person_id: string; p_request_id?: string; p_session_id: string };
        Returns: Json;
      };
      call_next: {
        Args: { p_expected_version?: number; p_queue_id: string; p_request_id?: string };
        Returns: Json;
      };
      cancel_token: { Args: { p_token_id: string }; Returns: Json };
      check_in: { Args: { p_token_id: string }; Returns: Json };
      check_in_at_clinic: { Args: { p_desk_code: string }; Returns: number };
      claim_notifications: { Args: { p_limit?: number }; Returns: Json };
      close_queue: { Args: { p_queue_id: string }; Returns: Json };
      complete_notification: {
        Args: { p_error?: string; p_id: string; p_ok: boolean };
        Returns: undefined;
      };
      create_organization: {
        Args: { p_clinic?: Json; p_name: string; p_type?: Database['public']['Enums']['org_type'] };
        Returns: Json;
      };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      get_billing: { Args: { p_org: string }; Returns: Json };
      get_clinic_page: { Args: { p_slug: string }; Returns: Json };
      get_clinic_report: {
        Args: { p_clinic: string; p_from: string; p_to: string };
        Returns: Json;
      };
      get_display: { Args: { p_code: string }; Returns: Json };
      get_my_token: { Args: { p_token_id: string }; Returns: Json };
      get_my_tokens: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_visits: { Args: { p_limit?: number }; Returns: Json };
      get_org_members: { Args: { p_org: string }; Returns: Json };
      get_public_token_status: { Args: { p_code: string }; Returns: Json };
      get_queue_snapshot: { Args: { p_queue_id: string }; Returns: Json };
      invite_member: {
        Args: {
          p_org: string;
          p_phone: string;
          p_role: Database['public']['Enums']['member_role'];
        };
        Returns: string;
      };
      invite_member_by_email: {
        Args: {
          p_email: string;
          p_org: string;
          p_role: Database['public']['Enums']['member_role'];
        };
        Returns: string;
      };
      mark_arrived: { Args: { p_token_id: string }; Returns: Json };
      open_today_queue: { Args: { p_session_id: string }; Returns: Json };
      pause_queue: { Args: { p_message?: string; p_queue_id: string }; Returns: Json };
      prioritize_token: { Args: { p_token_id: string }; Returns: Json };
      recall_token: { Args: { p_token_id: string }; Returns: Json };
      register_device: { Args: { p_platform: string; p_push_token: string }; Returns: undefined };
      remove_member: { Args: { p_membership_id: string }; Returns: undefined };
      remove_push_tokens: { Args: { p_tokens: string[] }; Returns: undefined };
      resume_queue: { Args: { p_queue_id: string }; Returns: Json };
      set_bookings_closed: { Args: { p_closed: boolean; p_queue_id: string }; Returns: Json };
      set_organization_status: {
        Args: { p_org: string; p_status: Database['public']['Enums']['org_status'] };
        Returns: undefined;
      };
      set_token_thresholds: { Args: { p_thresholds: number[]; p_token_id: string }; Returns: Json };
      skip_token: { Args: { p_token_id: string }; Returns: Json };
      undo_last: { Args: { p_queue_id: string }; Returns: Json };
      unregister_device: { Args: { p_push_token: string }; Returns: undefined };
    };
    Enums: {
      calling_mode: 'arrived_only' | 'strict';
      exception_type: 'closed' | 'custom_hours';
      manual_payment_status: 'pending' | 'approved' | 'rejected';
      member_role: 'owner' | 'doctor' | 'receptionist';
      membership_status: 'invited' | 'active' | 'removed';
      notification_channel: 'push' | 'sms' | 'whatsapp';
      notification_status: 'pending' | 'sent' | 'failed';
      org_status: 'pending_verification' | 'active' | 'suspended';
      org_type: 'clinic' | 'hospital' | 'lab';
      payment_status: 'created' | 'captured' | 'failed' | 'refunded';
      queue_status: 'open' | 'paused' | 'closed';
      relation_type: 'self' | 'parent' | 'child' | 'spouse' | 'sibling' | 'other';
      subscription_status: 'trialing' | 'active' | 'past_due' | 'halted' | 'cancelled';
      token_event_type:
        | 'booked'
        | 'arrived'
        | 'called'
        | 'done'
        | 'skipped'
        | 'recalled'
        | 'prioritized'
        | 'cancelled'
        | 'no_show'
        | 'undo';
      token_source: 'app' | 'web' | 'walkin';
      token_status: 'booked' | 'arrived' | 'called' | 'done' | 'skipped' | 'cancelled' | 'no_show';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      calling_mode: ['arrived_only', 'strict'],
      exception_type: ['closed', 'custom_hours'],
      manual_payment_status: ['pending', 'approved', 'rejected'],
      member_role: ['owner', 'doctor', 'receptionist'],
      membership_status: ['invited', 'active', 'removed'],
      notification_channel: ['push', 'sms', 'whatsapp'],
      notification_status: ['pending', 'sent', 'failed'],
      org_status: ['pending_verification', 'active', 'suspended'],
      org_type: ['clinic', 'hospital', 'lab'],
      payment_status: ['created', 'captured', 'failed', 'refunded'],
      queue_status: ['open', 'paused', 'closed'],
      relation_type: ['self', 'parent', 'child', 'spouse', 'sibling', 'other'],
      subscription_status: ['trialing', 'active', 'past_due', 'halted', 'cancelled'],
      token_event_type: [
        'booked',
        'arrived',
        'called',
        'done',
        'skipped',
        'recalled',
        'prioritized',
        'cancelled',
        'no_show',
        'undo',
      ],
      token_source: ['app', 'web', 'walkin'],
      token_status: ['booked', 'arrived', 'called', 'done', 'skipped', 'cancelled', 'no_show'],
    },
  },
} as const;
