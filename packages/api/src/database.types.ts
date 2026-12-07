export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      admissions: {
        Row: {
          admission_no: string;
          admitted_at: string;
          attendant_name: string | null;
          attendant_phone: string | null;
          bed_id: string | null;
          bill_id: string | null;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          discharge_summary: Json | null;
          discharge_type: Database['public']['Enums']['discharge_type'] | null;
          discharged_at: string | null;
          discharged_by: string | null;
          doctor_id: string | null;
          final_diagnosis: string | null;
          id: string;
          organization_id: string;
          patient_id: string;
          provisional_diagnosis: string | null;
          reason: string | null;
          status: Database['public']['Enums']['admission_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admission_no: string;
          admitted_at?: string;
          attendant_name?: string | null;
          attendant_phone?: string | null;
          bed_id?: string | null;
          bill_id?: string | null;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          discharge_summary?: Json | null;
          discharge_type?: Database['public']['Enums']['discharge_type'] | null;
          discharged_at?: string | null;
          discharged_by?: string | null;
          doctor_id?: string | null;
          final_diagnosis?: string | null;
          id?: string;
          organization_id: string;
          patient_id: string;
          provisional_diagnosis?: string | null;
          reason?: string | null;
          status?: Database['public']['Enums']['admission_status'];
          updated_at?: string;
        };
        Update: {
          admission_no?: string;
          admitted_at?: string;
          attendant_name?: string | null;
          attendant_phone?: string | null;
          bed_id?: string | null;
          bill_id?: string | null;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          discharge_summary?: Json | null;
          discharge_type?: Database['public']['Enums']['discharge_type'] | null;
          discharged_at?: string | null;
          discharged_by?: string | null;
          doctor_id?: string | null;
          final_diagnosis?: string | null;
          id?: string;
          organization_id?: string;
          patient_id?: string;
          provisional_diagnosis?: string | null;
          reason?: string | null;
          status?: Database['public']['Enums']['admission_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admissions_bed_id_fkey';
            columns: ['bed_id'];
            isOneToOne: false;
            referencedRelation: 'beds';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_discharged_by_fkey';
            columns: ['discharged_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admissions_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
        ];
      };
      appointments: {
        Row: {
          appointment_no: string;
          cancel_reason: string | null;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          doctor_id: string | null;
          duration_minutes: number;
          encounter_id: string | null;
          id: string;
          notes: string | null;
          organization_id: string;
          patient_id: string;
          reason: string | null;
          starts_at: string;
          status: Database['public']['Enums']['appointment_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_no: string;
          cancel_reason?: string | null;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          doctor_id?: string | null;
          duration_minutes?: number;
          encounter_id?: string | null;
          id?: string;
          notes?: string | null;
          organization_id: string;
          patient_id: string;
          reason?: string | null;
          starts_at: string;
          status?: Database['public']['Enums']['appointment_status'];
          updated_at?: string;
        };
        Update: {
          appointment_no?: string;
          cancel_reason?: string | null;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          doctor_id?: string | null;
          duration_minutes?: number;
          encounter_id?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string;
          patient_id?: string;
          reason?: string | null;
          starts_at?: string;
          status?: Database['public']['Enums']['appointment_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'appointments_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'appointments_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
        ];
      };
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
      bed_stays: {
        Row: {
          admission_id: string;
          bed_id: string;
          daily_rate_paise: number;
          from_at: string;
          id: string;
          organization_id: string;
          to_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          admission_id: string;
          bed_id: string;
          daily_rate_paise: number;
          from_at?: string;
          id?: string;
          organization_id: string;
          to_at?: string | null;
        };
        Update: {
          admission_id?: string;
          bed_id?: string;
          daily_rate_paise?: number;
          from_at?: string;
          id?: string;
          organization_id?: string;
          to_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bed_stays_admission_id_fkey';
            columns: ['admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bed_stays_bed_id_fkey';
            columns: ['bed_id'];
            isOneToOne: false;
            referencedRelation: 'beds';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bed_stays_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      beds: {
        Row: {
          created_at: string;
          current_admission_id: string | null;
          daily_rate_paise: number | null;
          id: string;
          is_active: boolean;
          label: string;
          organization_id: string;
          status: Database['public']['Enums']['bed_status'];
          updated_at: string;
          ward_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_admission_id?: string | null;
          daily_rate_paise?: number | null;
          id?: string;
          is_active?: boolean;
          label: string;
          organization_id: string;
          status?: Database['public']['Enums']['bed_status'];
          updated_at?: string;
          ward_id: string;
        };
        Update: {
          created_at?: string;
          current_admission_id?: string | null;
          daily_rate_paise?: number | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          organization_id?: string;
          status?: Database['public']['Enums']['bed_status'];
          updated_at?: string;
          ward_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'beds_current_admission_fk';
            columns: ['current_admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'beds_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'beds_ward_id_fkey';
            columns: ['ward_id'];
            isOneToOne: false;
            referencedRelation: 'wards';
            referencedColumns: ['id'];
          },
        ];
      };
      bill_items: {
        Row: {
          amount_paise: number;
          bill_id: string;
          category: Database['public']['Enums']['service_category'];
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          organization_id: string;
          quantity: number;
          service_id: string | null;
          source_id: string | null;
          source_type: string | null;
          tax_paise: number;
          tax_rate: number;
          unit_price_paise: number;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          bill_id: string;
          category?: Database['public']['Enums']['service_category'];
          created_at?: string;
          created_by?: string | null;
          description: string;
          id?: string;
          organization_id: string;
          quantity?: number;
          service_id?: string | null;
          source_id?: string | null;
          source_type?: string | null;
          tax_paise?: number;
          tax_rate?: number;
          unit_price_paise: number;
        };
        Update: {
          amount_paise?: number;
          bill_id?: string;
          category?: Database['public']['Enums']['service_category'];
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          organization_id?: string;
          quantity?: number;
          service_id?: string | null;
          source_id?: string | null;
          source_type?: string | null;
          tax_paise?: number;
          tax_rate?: number;
          unit_price_paise?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'bill_items_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_items_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_items_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'services';
            referencedColumns: ['id'];
          },
        ];
      };
      bill_payments: {
        Row: {
          amount_paise: number;
          bill_id: string;
          clinic_id: string;
          id: string;
          method: Database['public']['Enums']['payment_method'];
          note: string | null;
          organization_id: string;
          received_at: string;
          received_by: string | null;
          reference: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          bill_id: string;
          clinic_id: string;
          id?: string;
          method: Database['public']['Enums']['payment_method'];
          note?: string | null;
          organization_id: string;
          received_at?: string;
          received_by?: string | null;
          reference?: string | null;
        };
        Update: {
          amount_paise?: number;
          bill_id?: string;
          clinic_id?: string;
          id?: string;
          method?: Database['public']['Enums']['payment_method'];
          note?: string | null;
          organization_id?: string;
          received_at?: string;
          received_by?: string | null;
          reference?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bill_payments_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_payments_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_payments_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_payments_received_by_fkey';
            columns: ['received_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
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
      bills: {
        Row: {
          admission_id: string | null;
          approved_paise: number | null;
          bill_no: string;
          cancel_reason: string | null;
          cancelled_at: string | null;
          claim_amount_paise: number | null;
          claim_no: string | null;
          claim_notes: string | null;
          claim_status: Database['public']['Enums']['claim_status'] | null;
          claim_updated_at: string | null;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          customer_name: string | null;
          discount_paise: number;
          discount_reason: string | null;
          encounter_id: string | null;
          finalized_at: string | null;
          finalized_by: string | null;
          id: string;
          insurer: string | null;
          notes: string | null;
          organization_id: string;
          paid_paise: number;
          patient_id: string | null;
          policy_no: string | null;
          status: Database['public']['Enums']['bill_status'];
          subtotal_paise: number;
          tax_paise: number;
          total_paise: number;
          tpa: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admission_id?: string | null;
          approved_paise?: number | null;
          bill_no: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          claim_amount_paise?: number | null;
          claim_no?: string | null;
          claim_notes?: string | null;
          claim_status?: Database['public']['Enums']['claim_status'] | null;
          claim_updated_at?: string | null;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          customer_name?: string | null;
          discount_paise?: number;
          discount_reason?: string | null;
          encounter_id?: string | null;
          finalized_at?: string | null;
          finalized_by?: string | null;
          id?: string;
          insurer?: string | null;
          notes?: string | null;
          organization_id: string;
          paid_paise?: number;
          patient_id?: string | null;
          policy_no?: string | null;
          status?: Database['public']['Enums']['bill_status'];
          subtotal_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          tpa?: string | null;
          updated_at?: string;
        };
        Update: {
          admission_id?: string | null;
          approved_paise?: number | null;
          bill_no?: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          claim_amount_paise?: number | null;
          claim_no?: string | null;
          claim_notes?: string | null;
          claim_status?: Database['public']['Enums']['claim_status'] | null;
          claim_updated_at?: string | null;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          customer_name?: string | null;
          discount_paise?: number;
          discount_reason?: string | null;
          encounter_id?: string | null;
          finalized_at?: string | null;
          finalized_by?: string | null;
          id?: string;
          insurer?: string | null;
          notes?: string | null;
          organization_id?: string;
          paid_paise?: number;
          patient_id?: string | null;
          policy_no?: string | null;
          status?: Database['public']['Enums']['bill_status'];
          subtotal_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          tpa?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bills_admission_fk';
            columns: ['admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_finalized_by_fkey';
            columns: ['finalized_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
        ];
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
      departments: {
        Row: {
          clinic_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          updated_at?: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'departments_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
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
      dispenses: {
        Row: {
          bill_id: string | null;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          dispense_no: string;
          encounter_id: string | null;
          id: string;
          organization_id: string;
          patient_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          bill_id?: string | null;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          dispense_no: string;
          encounter_id?: string | null;
          id?: string;
          organization_id: string;
          patient_id?: string | null;
        };
        Update: {
          bill_id?: string | null;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          dispense_no?: string;
          encounter_id?: string | null;
          id?: string;
          organization_id?: string;
          patient_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'dispenses_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dispenses_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dispenses_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dispenses_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dispenses_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dispenses_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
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
          department_id: string | null;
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
          department_id?: string | null;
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
          department_id?: string | null;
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
            foreignKeyName: 'doctors_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'departments';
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
      encounters: {
        Row: {
          advice: string | null;
          arrival_mode: Database['public']['Enums']['er_arrival'] | null;
          chief_complaint: string | null;
          clinic_id: string;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          diagnosis: string | null;
          disposition: Database['public']['Enums']['er_disposition'] | null;
          disposition_note: string | null;
          doctor_id: string | null;
          encounter_no: string;
          examination: string | null;
          follow_up_date: string | null;
          history: string | null;
          id: string;
          is_mlc: boolean;
          notes: string | null;
          organization_id: string;
          patient_id: string;
          started_at: string;
          status: Database['public']['Enums']['encounter_status'];
          token_id: string | null;
          triage: Database['public']['Enums']['er_triage'] | null;
          type: Database['public']['Enums']['encounter_type'];
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          advice?: string | null;
          arrival_mode?: Database['public']['Enums']['er_arrival'] | null;
          chief_complaint?: string | null;
          clinic_id: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          diagnosis?: string | null;
          disposition?: Database['public']['Enums']['er_disposition'] | null;
          disposition_note?: string | null;
          doctor_id?: string | null;
          encounter_no: string;
          examination?: string | null;
          follow_up_date?: string | null;
          history?: string | null;
          id?: string;
          is_mlc?: boolean;
          notes?: string | null;
          organization_id: string;
          patient_id: string;
          started_at?: string;
          status?: Database['public']['Enums']['encounter_status'];
          token_id?: string | null;
          triage?: Database['public']['Enums']['er_triage'] | null;
          type?: Database['public']['Enums']['encounter_type'];
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          advice?: string | null;
          arrival_mode?: Database['public']['Enums']['er_arrival'] | null;
          chief_complaint?: string | null;
          clinic_id?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          diagnosis?: string | null;
          disposition?: Database['public']['Enums']['er_disposition'] | null;
          disposition_note?: string | null;
          doctor_id?: string | null;
          encounter_no?: string;
          examination?: string | null;
          follow_up_date?: string | null;
          history?: string | null;
          id?: string;
          is_mlc?: boolean;
          notes?: string | null;
          organization_id?: string;
          patient_id?: string;
          started_at?: string;
          status?: Database['public']['Enums']['encounter_status'];
          token_id?: string | null;
          triage?: Database['public']['Enums']['er_triage'] | null;
          type?: Database['public']['Enums']['encounter_type'];
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'encounters_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_doctor_id_fkey';
            columns: ['doctor_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_token_id_fkey';
            columns: ['token_id'];
            isOneToOne: true;
            referencedRelation: 'tokens';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'encounters_updated_by_fkey';
            columns: ['updated_by'];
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
      lab_order_items: {
        Row: {
          completed_at: string | null;
          completed_by: string | null;
          id: string;
          is_done: boolean;
          name: string;
          order_id: string;
          organization_id: string;
          parameters: NonNullable<Json>;
          price_paise: number;
          result_note: string | null;
          results: Json | null;
          test_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          completed_by?: string | null;
          id?: string;
          is_done?: boolean;
          name: string;
          order_id: string;
          organization_id: string;
          parameters?: NonNullable<Json>;
          price_paise?: number;
          result_note?: string | null;
          results?: Json | null;
          test_id?: string | null;
        };
        Update: {
          completed_at?: string | null;
          completed_by?: string | null;
          id?: string;
          is_done?: boolean;
          name?: string;
          order_id?: string;
          organization_id?: string;
          parameters?: NonNullable<Json>;
          price_paise?: number;
          result_note?: string | null;
          results?: Json | null;
          test_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'lab_order_items_completed_by_fkey';
            columns: ['completed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_order_items_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'lab_orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_order_items_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_order_items_test_id_fkey';
            columns: ['test_id'];
            isOneToOne: false;
            referencedRelation: 'lab_tests';
            referencedColumns: ['id'];
          },
        ];
      };
      lab_orders: {
        Row: {
          bill_id: string | null;
          clinic_id: string;
          collected_at: string | null;
          collected_by: string | null;
          completed_at: string | null;
          encounter_id: string | null;
          id: string;
          is_urgent: boolean;
          notes: string | null;
          order_no: string;
          ordered_at: string;
          ordered_by: string | null;
          organization_id: string;
          patient_id: string;
          status: Database['public']['Enums']['lab_order_status'];
        };
        ComputedFields: never;
        Insert: {
          bill_id?: string | null;
          clinic_id: string;
          collected_at?: string | null;
          collected_by?: string | null;
          completed_at?: string | null;
          encounter_id?: string | null;
          id?: string;
          is_urgent?: boolean;
          notes?: string | null;
          order_no: string;
          ordered_at?: string;
          ordered_by?: string | null;
          organization_id: string;
          patient_id: string;
          status?: Database['public']['Enums']['lab_order_status'];
        };
        Update: {
          bill_id?: string | null;
          clinic_id?: string;
          collected_at?: string | null;
          collected_by?: string | null;
          completed_at?: string | null;
          encounter_id?: string | null;
          id?: string;
          is_urgent?: boolean;
          notes?: string | null;
          order_no?: string;
          ordered_at?: string;
          ordered_by?: string | null;
          organization_id?: string;
          patient_id?: string;
          status?: Database['public']['Enums']['lab_order_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'lab_orders_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_collected_by_fkey';
            columns: ['collected_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_ordered_by_fkey';
            columns: ['ordered_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lab_orders_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
        ];
      };
      lab_tests: {
        Row: {
          code: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          parameters: NonNullable<Json>;
          price_paise: number;
          sample_type: string | null;
          turnaround_hours: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          parameters?: NonNullable<Json>;
          price_paise?: number;
          sample_type?: string | null;
          turnaround_hours?: number | null;
          updated_at?: string;
        };
        Update: {
          code?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          parameters?: NonNullable<Json>;
          price_paise?: number;
          sample_type?: string | null;
          turnaround_hours?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lab_tests_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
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
      medicines: {
        Row: {
          created_at: string;
          form: Database['public']['Enums']['medicine_form'];
          generic_name: string | null;
          hsn: string | null;
          id: string;
          is_active: boolean;
          manufacturer: string | null;
          mrp_paise: number | null;
          name: string;
          organization_id: string;
          reorder_level: number;
          strength: string | null;
          tax_rate: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          form?: Database['public']['Enums']['medicine_form'];
          generic_name?: string | null;
          hsn?: string | null;
          id?: string;
          is_active?: boolean;
          manufacturer?: string | null;
          mrp_paise?: number | null;
          name: string;
          organization_id: string;
          reorder_level?: number;
          strength?: string | null;
          tax_rate?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          form?: Database['public']['Enums']['medicine_form'];
          generic_name?: string | null;
          hsn?: string | null;
          id?: string;
          is_active?: boolean;
          manufacturer?: string | null;
          mrp_paise?: number | null;
          name?: string;
          organization_id?: string;
          reorder_level?: number;
          strength?: string | null;
          tax_rate?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'medicines_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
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
      nursing_notes: {
        Row: {
          admission_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: Database['public']['Enums']['nursing_note_kind'];
          note: string;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          admission_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: Database['public']['Enums']['nursing_note_kind'];
          note: string;
          organization_id: string;
        };
        Update: {
          admission_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: Database['public']['Enums']['nursing_note_kind'];
          note?: string;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nursing_notes_admission_id_fkey';
            columns: ['admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nursing_notes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nursing_notes_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      operation_theatres: {
        Row: {
          clinic_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'operation_theatres_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'operation_theatres_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      org_counters: {
        Row: {
          kind: string;
          organization_id: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          organization_id: string;
          value?: number;
        };
        Update: {
          kind?: string;
          organization_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'org_counters_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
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
      patients: {
        Row: {
          address: string | null;
          allergies: string | null;
          blood_group: string | null;
          chronic_conditions: string | null;
          city: string | null;
          created_at: string;
          created_by: string | null;
          date_of_birth: string | null;
          deleted_at: string | null;
          dob_is_estimate: boolean;
          email: string | null;
          emergency_contact_name: string | null;
          emergency_contact_phone: string | null;
          full_name: string;
          guardian_name: string | null;
          id: string;
          notes: string | null;
          organization_id: string;
          phone: string | null;
          registered_clinic_id: string | null;
          sex: Database['public']['Enums']['sex'] | null;
          uhid: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          allergies?: string | null;
          blood_group?: string | null;
          chronic_conditions?: string | null;
          city?: string | null;
          created_at?: string;
          created_by?: string | null;
          date_of_birth?: string | null;
          deleted_at?: string | null;
          dob_is_estimate?: boolean;
          email?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          full_name: string;
          guardian_name?: string | null;
          id?: string;
          notes?: string | null;
          organization_id: string;
          phone?: string | null;
          registered_clinic_id?: string | null;
          sex?: Database['public']['Enums']['sex'] | null;
          uhid: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          allergies?: string | null;
          blood_group?: string | null;
          chronic_conditions?: string | null;
          city?: string | null;
          created_at?: string;
          created_by?: string | null;
          date_of_birth?: string | null;
          deleted_at?: string | null;
          dob_is_estimate?: boolean;
          email?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          full_name?: string;
          guardian_name?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string;
          phone?: string | null;
          registered_clinic_id?: string | null;
          sex?: Database['public']['Enums']['sex'] | null;
          uhid?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'patients_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'patients_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'patients_registered_clinic_id_fkey';
            columns: ['registered_clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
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
      prescription_items: {
        Row: {
          created_at: string;
          dose: string | null;
          duration_days: number | null;
          encounter_id: string;
          frequency: string | null;
          id: string;
          instructions: string | null;
          medicine_id: string | null;
          name: string;
          organization_id: string;
          quantity: number | null;
          sort: number;
          timing: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dose?: string | null;
          duration_days?: number | null;
          encounter_id: string;
          frequency?: string | null;
          id?: string;
          instructions?: string | null;
          medicine_id?: string | null;
          name: string;
          organization_id: string;
          quantity?: number | null;
          sort?: number;
          timing?: string | null;
        };
        Update: {
          created_at?: string;
          dose?: string | null;
          duration_days?: number | null;
          encounter_id?: string;
          frequency?: string | null;
          id?: string;
          instructions?: string | null;
          medicine_id?: string | null;
          name?: string;
          organization_id?: string;
          quantity?: number | null;
          sort?: number;
          timing?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'prescription_items_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'prescription_items_medicine_fk';
            columns: ['medicine_id'];
            isOneToOne: false;
            referencedRelation: 'medicines';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'prescription_items_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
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
      purchase_items: {
        Row: {
          amount_paise: number;
          batch_id: string | null;
          batch_no: string;
          cost_paise: number;
          expiry_date: string;
          id: string;
          medicine_id: string;
          mrp_paise: number | null;
          name: string;
          purchase_id: string;
          quantity: number;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          batch_id?: string | null;
          batch_no: string;
          cost_paise: number;
          expiry_date: string;
          id?: string;
          medicine_id: string;
          mrp_paise?: number | null;
          name: string;
          purchase_id: string;
          quantity: number;
        };
        Update: {
          amount_paise?: number;
          batch_id?: string | null;
          batch_no?: string;
          cost_paise?: number;
          expiry_date?: string;
          id?: string;
          medicine_id?: string;
          mrp_paise?: number | null;
          name?: string;
          purchase_id?: string;
          quantity?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_items_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'stock_batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_items_medicine_id_fkey';
            columns: ['medicine_id'];
            isOneToOne: false;
            referencedRelation: 'medicines';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_items_purchase_id_fkey';
            columns: ['purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchases';
            referencedColumns: ['id'];
          },
        ];
      };
      purchases: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          invoice_date: string | null;
          invoice_no: string | null;
          notes: string | null;
          organization_id: string;
          paid_paise: number;
          purchase_no: string;
          supplier_id: string;
          total_paise: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_date?: string | null;
          invoice_no?: string | null;
          notes?: string | null;
          organization_id: string;
          paid_paise?: number;
          purchase_no: string;
          supplier_id: string;
          total_paise?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_date?: string | null;
          invoice_no?: string | null;
          notes?: string | null;
          organization_id?: string;
          paid_paise?: number;
          purchase_no?: string;
          supplier_id?: string;
          total_paise?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'purchases_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_supplier_id_fkey';
            columns: ['supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['id'];
          },
        ];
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
      services: {
        Row: {
          category: Database['public']['Enums']['service_category'];
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          price_paise: number;
          tax_rate: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category?: Database['public']['Enums']['service_category'];
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          price_paise: number;
          tax_rate?: number;
          updated_at?: string;
        };
        Update: {
          category?: Database['public']['Enums']['service_category'];
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          price_paise?: number;
          tax_rate?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'services_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      staff_shifts: {
        Row: {
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          note: string | null;
          organization_id: string;
          profile_id: string;
          shift: Database['public']['Enums']['shift_kind'];
          shift_date: string;
          ward_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          organization_id: string;
          profile_id: string;
          shift: Database['public']['Enums']['shift_kind'];
          shift_date: string;
          ward_id?: string | null;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          organization_id?: string;
          profile_id?: string;
          shift?: Database['public']['Enums']['shift_kind'];
          shift_date?: string;
          ward_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'staff_shifts_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'staff_shifts_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'staff_shifts_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'staff_shifts_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'staff_shifts_ward_id_fkey';
            columns: ['ward_id'];
            isOneToOne: false;
            referencedRelation: 'wards';
            referencedColumns: ['id'];
          },
        ];
      };
      stock_batches: {
        Row: {
          batch_no: string;
          cost_paise: number | null;
          expiry_date: string;
          id: string;
          medicine_id: string;
          mrp_paise: number;
          organization_id: string;
          quantity: number;
          received_at: string;
          received_by: string | null;
          supplier: string | null;
        };
        ComputedFields: never;
        Insert: {
          batch_no: string;
          cost_paise?: number | null;
          expiry_date: string;
          id?: string;
          medicine_id: string;
          mrp_paise: number;
          organization_id: string;
          quantity: number;
          received_at?: string;
          received_by?: string | null;
          supplier?: string | null;
        };
        Update: {
          batch_no?: string;
          cost_paise?: number | null;
          expiry_date?: string;
          id?: string;
          medicine_id?: string;
          mrp_paise?: number;
          organization_id?: string;
          quantity?: number;
          received_at?: string;
          received_by?: string | null;
          supplier?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'stock_batches_medicine_id_fkey';
            columns: ['medicine_id'];
            isOneToOne: false;
            referencedRelation: 'medicines';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_batches_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_batches_received_by_fkey';
            columns: ['received_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      stock_movements: {
        Row: {
          batch_id: string | null;
          created_at: string;
          created_by: string | null;
          id: number;
          medicine_id: string;
          note: string | null;
          organization_id: string;
          quantity: number;
          reference_id: string | null;
          type: Database['public']['Enums']['stock_movement_type'];
        };
        ComputedFields: never;
        Insert: {
          batch_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: never;
          medicine_id: string;
          note?: string | null;
          organization_id: string;
          quantity: number;
          reference_id?: string | null;
          type: Database['public']['Enums']['stock_movement_type'];
        };
        Update: {
          batch_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: never;
          medicine_id?: string;
          note?: string | null;
          organization_id?: string;
          quantity?: number;
          reference_id?: string | null;
          type?: Database['public']['Enums']['stock_movement_type'];
        };
        Relationships: [
          {
            foreignKeyName: 'stock_movements_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'stock_batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_movements_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_movements_medicine_id_fkey';
            columns: ['medicine_id'];
            isOneToOne: false;
            referencedRelation: 'medicines';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_movements_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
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
      suppliers: {
        Row: {
          address: string | null;
          contact_name: string | null;
          created_at: string;
          drug_license_no: string | null;
          email: string | null;
          gstin: string | null;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          contact_name?: string | null;
          created_at?: string;
          drug_license_no?: string | null;
          email?: string | null;
          gstin?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          contact_name?: string | null;
          created_at?: string;
          drug_license_no?: string | null;
          email?: string | null;
          gstin?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'suppliers_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      surgeries: {
        Row: {
          admission_id: string | null;
          anaesthesia: string | null;
          anaesthetist: string | null;
          assistants: string | null;
          cancel_reason: string | null;
          clinic_id: string;
          created_at: string;
          created_by: string | null;
          duration_minutes: number;
          ended_at: string | null;
          id: string;
          operative_notes: string | null;
          organization_id: string;
          patient_id: string;
          pre_op_notes: string | null;
          procedure: string;
          scheduled_at: string;
          started_at: string | null;
          status: Database['public']['Enums']['surgery_status'];
          surgeon_id: string | null;
          surgery_no: string;
          theatre_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admission_id?: string | null;
          anaesthesia?: string | null;
          anaesthetist?: string | null;
          assistants?: string | null;
          cancel_reason?: string | null;
          clinic_id: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          ended_at?: string | null;
          id?: string;
          operative_notes?: string | null;
          organization_id: string;
          patient_id: string;
          pre_op_notes?: string | null;
          procedure: string;
          scheduled_at: string;
          started_at?: string | null;
          status?: Database['public']['Enums']['surgery_status'];
          surgeon_id?: string | null;
          surgery_no: string;
          theatre_id: string;
          updated_at?: string;
        };
        Update: {
          admission_id?: string | null;
          anaesthesia?: string | null;
          anaesthetist?: string | null;
          assistants?: string | null;
          cancel_reason?: string | null;
          clinic_id?: string;
          created_at?: string;
          created_by?: string | null;
          duration_minutes?: number;
          ended_at?: string | null;
          id?: string;
          operative_notes?: string | null;
          organization_id?: string;
          patient_id?: string;
          pre_op_notes?: string | null;
          procedure?: string;
          scheduled_at?: string;
          started_at?: string | null;
          status?: Database['public']['Enums']['surgery_status'];
          surgeon_id?: string | null;
          surgery_no?: string;
          theatre_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'surgeries_admission_id_fkey';
            columns: ['admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_surgeon_id_fkey';
            columns: ['surgeon_id'];
            isOneToOne: false;
            referencedRelation: 'doctors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'surgeries_theatre_id_fkey';
            columns: ['theatre_id'];
            isOneToOne: false;
            referencedRelation: 'operation_theatres';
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
      vitals: {
        Row: {
          admission_id: string | null;
          blood_sugar_mg_dl: number | null;
          bp_diastolic: number | null;
          bp_systolic: number | null;
          created_at: string;
          encounter_id: string | null;
          height_cm: number | null;
          id: string;
          note: string | null;
          organization_id: string;
          pain_score: number | null;
          patient_id: string;
          pulse: number | null;
          recorded_at: string;
          recorded_by: string | null;
          respiratory_rate: number | null;
          spo2: number | null;
          temperature_c: number | null;
          weight_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          admission_id?: string | null;
          blood_sugar_mg_dl?: number | null;
          bp_diastolic?: number | null;
          bp_systolic?: number | null;
          created_at?: string;
          encounter_id?: string | null;
          height_cm?: number | null;
          id?: string;
          note?: string | null;
          organization_id: string;
          pain_score?: number | null;
          patient_id: string;
          pulse?: number | null;
          recorded_at?: string;
          recorded_by?: string | null;
          respiratory_rate?: number | null;
          spo2?: number | null;
          temperature_c?: number | null;
          weight_kg?: number | null;
        };
        Update: {
          admission_id?: string | null;
          blood_sugar_mg_dl?: number | null;
          bp_diastolic?: number | null;
          bp_systolic?: number | null;
          created_at?: string;
          encounter_id?: string | null;
          height_cm?: number | null;
          id?: string;
          note?: string | null;
          organization_id?: string;
          pain_score?: number | null;
          patient_id?: string;
          pulse?: number | null;
          recorded_at?: string;
          recorded_by?: string | null;
          respiratory_rate?: number | null;
          spo2?: number | null;
          temperature_c?: number | null;
          weight_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vitals_admission_id_fkey';
            columns: ['admission_id'];
            isOneToOne: false;
            referencedRelation: 'admissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vitals_encounter_id_fkey';
            columns: ['encounter_id'];
            isOneToOne: false;
            referencedRelation: 'encounters';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vitals_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vitals_patient_id_fkey';
            columns: ['patient_id'];
            isOneToOne: false;
            referencedRelation: 'patients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vitals_recorded_by_fkey';
            columns: ['recorded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      wards: {
        Row: {
          clinic_id: string;
          created_at: string;
          daily_rate_paise: number;
          floor: string | null;
          id: string;
          is_active: boolean;
          name: string;
          organization_id: string;
          type: Database['public']['Enums']['ward_type'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          clinic_id: string;
          created_at?: string;
          daily_rate_paise?: number;
          floor?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          organization_id: string;
          type?: Database['public']['Enums']['ward_type'];
          updated_at?: string;
        };
        Update: {
          clinic_id?: string;
          created_at?: string;
          daily_rate_paise?: number;
          floor?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          organization_id?: string;
          type?: Database['public']['Enums']['ward_type'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wards_clinic_id_fkey';
            columns: ['clinic_id'];
            isOneToOne: false;
            referencedRelation: 'clinics';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wards_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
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
      add_bill_item: { Args: { p_bill: string; p_item: Json }; Returns: Json };
      add_bill_payment: {
        Args: {
          p_amount_paise: number;
          p_bill: string;
          p_method: Database['public']['Enums']['payment_method'];
          p_note?: string;
          p_reference?: string;
        };
        Returns: Json;
      };
      add_nursing_note: {
        Args: {
          p_admission: string;
          p_kind?: Database['public']['Enums']['nursing_note_kind'];
          p_note: string;
        };
        Returns: Json;
      };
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
      adjust_stock: {
        Args: {
          p_batch: string;
          p_delta: number;
          p_reason: string;
          p_type?: Database['public']['Enums']['stock_movement_type'];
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
      admit_patient: {
        Args: { p_bed: string; p_clinic: string; p_data?: Json; p_patient: string };
        Returns: Json;
      };
      begin_appointment: { Args: { p_id: string }; Returns: Json };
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
      cancel_admission: { Args: { p_admission: string }; Returns: Json };
      cancel_bill: { Args: { p_bill: string; p_reason: string }; Returns: Json };
      cancel_lab_order: { Args: { p_order: string }; Returns: Json };
      cancel_token: { Args: { p_token_id: string }; Returns: Json };
      check_in: { Args: { p_token_id: string }; Returns: Json };
      check_in_at_clinic: { Args: { p_desk_code: string }; Returns: number };
      claim_notifications: { Args: { p_limit?: number }; Returns: Json };
      close_emergency: {
        Args: {
          p_disposition: Database['public']['Enums']['er_disposition'];
          p_id: string;
          p_note?: string;
        };
        Returns: Json;
      };
      close_queue: { Args: { p_queue_id: string }; Returns: Json };
      collect_lab_sample: { Args: { p_order: string }; Returns: Json };
      complete_notification: {
        Args: { p_error?: string; p_id: string; p_ok: boolean };
        Returns: undefined;
      };
      create_bill: { Args: { p_clinic: string; p_data: Json; p_draft?: boolean }; Returns: Json };
      create_lab_order: {
        Args: {
          p_bill?: boolean;
          p_clinic: string;
          p_encounter?: string;
          p_notes?: string;
          p_patient: string;
          p_tests: string[];
          p_urgent?: boolean;
        };
        Returns: Json;
      };
      create_organization: {
        Args: { p_clinic?: Json; p_name: string; p_type?: Database['public']['Enums']['org_type'] };
        Returns: Json;
      };
      create_purchase: { Args: { p_data: Json; p_org: string }; Returns: Json };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      delete_shift: { Args: { p_id: string }; Returns: undefined };
      discharge_patient: {
        Args: { p_admission: string; p_data: Json; p_finalize_bill?: boolean };
        Returns: Json;
      };
      dispense_medicines: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      finalize_bill: { Args: { p_bill: string }; Returns: Json };
      get_admission: { Args: { p_admission: string }; Returns: Json };
      get_bed_board: { Args: { p_clinic: string }; Returns: Json };
      get_bill: { Args: { p_bill: string }; Returns: Json };
      get_billing: { Args: { p_org: string }; Returns: Json };
      get_clinic_page: { Args: { p_slug: string }; Returns: Json };
      get_clinic_report: {
        Args: { p_clinic: string; p_from: string; p_to: string };
        Returns: Json;
      };
      get_collection_report: {
        Args: { p_clinic: string; p_from?: string; p_to?: string };
        Returns: Json;
      };
      get_display: { Args: { p_code: string }; Returns: Json };
      get_encounter: { Args: { p_id: string }; Returns: Json };
      get_hospital_analytics: {
        Args: { p_clinic: string; p_from: string; p_to: string };
        Returns: Json;
      };
      get_hospital_dashboard: { Args: { p_clinic: string }; Returns: Json };
      get_lab_order: { Args: { p_order: string }; Returns: Json };
      get_medicine_detail: { Args: { p_medicine: string }; Returns: Json };
      get_my_token: { Args: { p_token_id: string }; Returns: Json };
      get_my_tokens: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_visits: { Args: { p_limit?: number }; Returns: Json };
      get_org_members: { Args: { p_org: string }; Returns: Json };
      get_patient_chart: { Args: { p_patient: string }; Returns: Json };
      get_pharmacy_overview: { Args: { p_clinic: string }; Returns: Json };
      get_public_token_status: { Args: { p_code: string }; Returns: Json };
      get_purchase: { Args: { p_id: string }; Returns: Json };
      get_queue_snapshot: { Args: { p_queue_id: string }; Returns: Json };
      get_surgery: { Args: { p_id: string }; Returns: Json };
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
      list_admissions: {
        Args: { p_clinic: string; p_status?: Database['public']['Enums']['admission_status'] };
        Returns: Json;
      };
      list_appointments: {
        Args: {
          p_clinic: string;
          p_doctor?: string;
          p_from: string;
          p_patient?: string;
          p_to?: string;
        };
        Returns: Json;
      };
      list_audit_logs: {
        Args: { p_before?: number; p_limit?: number; p_org: string };
        Returns: Json;
      };
      list_bills: {
        Args: {
          p_clinic: string;
          p_from?: string;
          p_patient?: string;
          p_to?: string;
          p_unpaid_only?: boolean;
        };
        Returns: Json;
      };
      list_claims: {
        Args: { p_clinic: string; p_status?: Database['public']['Enums']['claim_status'] };
        Returns: Json;
      };
      list_emergency: { Args: { p_clinic: string }; Returns: Json };
      list_encounters: {
        Args: { p_clinic: string; p_date?: string; p_doctor?: string };
        Returns: Json;
      };
      list_lab_orders: {
        Args: {
          p_clinic: string;
          p_date?: string;
          p_patient?: string;
          p_status?: Database['public']['Enums']['lab_order_status'];
        };
        Returns: Json;
      };
      list_purchases: {
        Args: { p_org: string; p_supplier?: string; p_unpaid_only?: boolean };
        Returns: Json;
      };
      list_shifts: { Args: { p_clinic: string; p_from: string; p_to: string }; Returns: Json };
      list_suppliers: { Args: { p_org: string }; Returns: Json };
      list_surgeries: { Args: { p_clinic: string; p_from: string; p_to?: string }; Returns: Json };
      load_hospital_starter: { Args: { p_clinic: string }; Returns: Json };
      mark_arrived: { Args: { p_token_id: string }; Returns: Json };
      open_today_queue: { Args: { p_session_id: string }; Returns: Json };
      patient_for_token: { Args: { p_token: string }; Returns: Json };
      pause_queue: { Args: { p_message?: string; p_queue_id: string }; Returns: Json };
      pay_purchase: { Args: { p_amount_paise: number; p_id: string }; Returns: Json };
      prioritize_token: { Args: { p_token_id: string }; Returns: Json };
      recall_token: { Args: { p_token_id: string }; Returns: Json };
      receive_stock: { Args: { p_data: Json; p_medicine: string }; Returns: Json };
      record_admission_vitals: { Args: { p_admission: string; p_data: Json }; Returns: Json };
      record_vitals: {
        Args: { p_data: Json; p_encounter?: string; p_patient: string };
        Returns: Json;
      };
      register_device: { Args: { p_platform: string; p_push_token: string }; Returns: undefined };
      register_emergency: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      remove_bill_item: { Args: { p_item: string }; Returns: Json };
      remove_member: { Args: { p_membership_id: string }; Returns: undefined };
      remove_push_tokens: { Args: { p_tokens: string[] }; Returns: undefined };
      resume_queue: { Args: { p_queue_id: string }; Returns: Json };
      save_appointment: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      save_bed: { Args: { p_data: Json; p_ward: string }; Returns: Json };
      save_encounter: { Args: { p_complete?: boolean; p_data: Json; p_id: string }; Returns: Json };
      save_lab_results: {
        Args: { p_done?: boolean; p_item: string; p_note?: string; p_results: Json };
        Returns: Json;
      };
      save_lab_test: { Args: { p_data: Json; p_org: string }; Returns: Json };
      save_medicine: { Args: { p_data: Json; p_org: string }; Returns: Json };
      save_patient: { Args: { p_data: Json; p_org: string }; Returns: Json };
      save_service: { Args: { p_data: Json; p_org: string }; Returns: Json };
      save_shift: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      save_supplier: { Args: { p_data: Json; p_org: string }; Returns: Json };
      save_surgery: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      save_theatre: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      save_ward: { Args: { p_clinic: string; p_data: Json }; Returns: Json };
      search_medicines: {
        Args: { p_limit?: number; p_org: string; p_query?: string };
        Returns: Json;
      };
      search_patients: {
        Args: { p_limit?: number; p_org: string; p_query: string };
        Returns: Json;
      };
      set_appointment_status: {
        Args: {
          p_id: string;
          p_reason?: string;
          p_status: Database['public']['Enums']['appointment_status'];
        };
        Returns: Json;
      };
      set_bed_status: {
        Args: { p_bed: string; p_status: Database['public']['Enums']['bed_status'] };
        Returns: Json;
      };
      set_bill_discount: {
        Args: { p_bill: string; p_discount_paise: number; p_reason?: string };
        Returns: Json;
      };
      set_bill_insurance: { Args: { p_bill: string; p_data: Json }; Returns: Json };
      set_bookings_closed: { Args: { p_closed: boolean; p_queue_id: string }; Returns: Json };
      set_emergency_triage: {
        Args: {
          p_doctor?: string;
          p_id: string;
          p_triage: Database['public']['Enums']['er_triage'];
        };
        Returns: Json;
      };
      set_encounter_status: {
        Args: { p_id: string; p_status: Database['public']['Enums']['encounter_status'] };
        Returns: Json;
      };
      set_member_role: {
        Args: {
          p_org: string;
          p_profile: string;
          p_role: Database['public']['Enums']['member_role'];
        };
        Returns: undefined;
      };
      set_organization_status: {
        Args: { p_org: string; p_status: Database['public']['Enums']['org_status'] };
        Returns: undefined;
      };
      set_surgery_status: {
        Args: {
          p_id: string;
          p_notes?: string;
          p_status: Database['public']['Enums']['surgery_status'];
        };
        Returns: Json;
      };
      set_token_thresholds: { Args: { p_thresholds: number[]; p_token_id: string }; Returns: Json };
      skip_token: { Args: { p_token_id: string }; Returns: Json };
      start_encounter: {
        Args: {
          p_clinic: string;
          p_doctor?: string;
          p_patient: string;
          p_token?: string;
          p_type?: Database['public']['Enums']['encounter_type'];
        };
        Returns: Json;
      };
      transfer_bed: { Args: { p_admission: string; p_bed: string }; Returns: Json };
      undo_last: { Args: { p_queue_id: string }; Returns: Json };
      unregister_device: { Args: { p_push_token: string }; Returns: undefined };
    };
    Enums: {
      admission_status: 'admitted' | 'discharged' | 'cancelled';
      appointment_status:
        'booked' | 'arrived' | 'in_consultation' | 'completed' | 'cancelled' | 'no_show';
      bed_status: 'available' | 'occupied' | 'cleaning' | 'maintenance' | 'reserved';
      bill_status: 'draft' | 'final' | 'cancelled';
      calling_mode: 'arrived_only' | 'strict';
      claim_status:
        'pre_auth_pending' | 'pre_auth_approved' | 'submitted' | 'query' | 'settled' | 'rejected';
      discharge_type: 'recovered' | 'lama' | 'referred' | 'death' | 'absconded' | 'other';
      encounter_status: 'open' | 'completed' | 'cancelled';
      encounter_type: 'opd' | 'emergency' | 'ipd' | 'teleconsult';
      er_arrival: 'walk_in' | 'ambulance' | 'referred' | 'police';
      er_disposition: 'discharged' | 'admitted' | 'referred' | 'lama' | 'expired';
      er_triage: 'red' | 'yellow' | 'green';
      exception_type: 'closed' | 'custom_hours';
      lab_order_status: 'ordered' | 'collected' | 'completed' | 'cancelled';
      manual_payment_status: 'pending' | 'approved' | 'rejected';
      medicine_form:
        | 'tablet'
        | 'capsule'
        | 'syrup'
        | 'injection'
        | 'ointment'
        | 'drops'
        | 'inhaler'
        | 'powder'
        | 'device'
        | 'other';
      member_role:
        | 'owner'
        | 'doctor'
        | 'receptionist'
        | 'nurse'
        | 'pharmacist'
        | 'lab_technician'
        | 'accountant'
        | 'admin';
      membership_status: 'invited' | 'active' | 'removed';
      notification_channel: 'push' | 'sms' | 'whatsapp';
      notification_status: 'pending' | 'sent' | 'failed';
      nursing_note_kind: 'note' | 'round' | 'medication' | 'procedure' | 'handover';
      org_status: 'pending_verification' | 'active' | 'suspended';
      org_type: 'clinic' | 'hospital' | 'lab';
      payment_method: 'cash' | 'upi' | 'card' | 'bank' | 'insurance' | 'other';
      payment_status: 'created' | 'captured' | 'failed' | 'refunded';
      queue_status: 'open' | 'paused' | 'closed';
      relation_type: 'self' | 'parent' | 'child' | 'spouse' | 'sibling' | 'other';
      service_category:
        'consultation' | 'procedure' | 'lab' | 'pharmacy' | 'room' | 'nursing' | 'other';
      sex: 'male' | 'female' | 'other';
      shift_kind: 'morning' | 'evening' | 'night' | 'general' | 'on_call';
      stock_movement_type: 'receive' | 'dispense' | 'adjust' | 'return' | 'expire';
      subscription_status: 'trialing' | 'active' | 'past_due' | 'halted' | 'cancelled';
      surgery_status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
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
      ward_type:
        | 'general'
        | 'semi_private'
        | 'private'
        | 'icu'
        | 'nicu'
        | 'emergency'
        | 'maternity'
        | 'pediatric'
        | 'other';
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
      admission_status: ['admitted', 'discharged', 'cancelled'],
      appointment_status: [
        'booked',
        'arrived',
        'in_consultation',
        'completed',
        'cancelled',
        'no_show',
      ],
      bed_status: ['available', 'occupied', 'cleaning', 'maintenance', 'reserved'],
      bill_status: ['draft', 'final', 'cancelled'],
      calling_mode: ['arrived_only', 'strict'],
      claim_status: [
        'pre_auth_pending',
        'pre_auth_approved',
        'submitted',
        'query',
        'settled',
        'rejected',
      ],
      discharge_type: ['recovered', 'lama', 'referred', 'death', 'absconded', 'other'],
      encounter_status: ['open', 'completed', 'cancelled'],
      encounter_type: ['opd', 'emergency', 'ipd', 'teleconsult'],
      er_arrival: ['walk_in', 'ambulance', 'referred', 'police'],
      er_disposition: ['discharged', 'admitted', 'referred', 'lama', 'expired'],
      er_triage: ['red', 'yellow', 'green'],
      exception_type: ['closed', 'custom_hours'],
      lab_order_status: ['ordered', 'collected', 'completed', 'cancelled'],
      manual_payment_status: ['pending', 'approved', 'rejected'],
      medicine_form: [
        'tablet',
        'capsule',
        'syrup',
        'injection',
        'ointment',
        'drops',
        'inhaler',
        'powder',
        'device',
        'other',
      ],
      member_role: [
        'owner',
        'doctor',
        'receptionist',
        'nurse',
        'pharmacist',
        'lab_technician',
        'accountant',
        'admin',
      ],
      membership_status: ['invited', 'active', 'removed'],
      notification_channel: ['push', 'sms', 'whatsapp'],
      notification_status: ['pending', 'sent', 'failed'],
      nursing_note_kind: ['note', 'round', 'medication', 'procedure', 'handover'],
      org_status: ['pending_verification', 'active', 'suspended'],
      org_type: ['clinic', 'hospital', 'lab'],
      payment_method: ['cash', 'upi', 'card', 'bank', 'insurance', 'other'],
      payment_status: ['created', 'captured', 'failed', 'refunded'],
      queue_status: ['open', 'paused', 'closed'],
      relation_type: ['self', 'parent', 'child', 'spouse', 'sibling', 'other'],
      service_category: [
        'consultation',
        'procedure',
        'lab',
        'pharmacy',
        'room',
        'nursing',
        'other',
      ],
      sex: ['male', 'female', 'other'],
      shift_kind: ['morning', 'evening', 'night', 'general', 'on_call'],
      stock_movement_type: ['receive', 'dispense', 'adjust', 'return', 'expire'],
      subscription_status: ['trialing', 'active', 'past_due', 'halted', 'cancelled'],
      surgery_status: ['scheduled', 'in_progress', 'completed', 'cancelled'],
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
      ward_type: [
        'general',
        'semi_private',
        'private',
        'icu',
        'nicu',
        'emergency',
        'maternity',
        'pediatric',
        'other',
      ],
    },
  },
} as const;
