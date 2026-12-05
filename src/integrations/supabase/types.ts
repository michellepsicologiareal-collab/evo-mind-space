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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      act_formulations: {
        Row: {
          apresentacao_problema: NonNullable<Json>
          barreiras_geradas: string | null
          created_at: string
          direcionamento_gerado: string | null
          hexaflex: NonNullable<Json>
          id: string
          matriz_act: NonNullable<Json>
          observacoes_terapeuta: string | null
          patient_id: string
          therapist_id: string
          updated_at: string
          valores: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          apresentacao_problema?: NonNullable<Json>
          barreiras_geradas?: string | null
          created_at?: string
          direcionamento_gerado?: string | null
          hexaflex?: NonNullable<Json>
          id?: string
          matriz_act?: NonNullable<Json>
          observacoes_terapeuta?: string | null
          patient_id: string
          therapist_id: string
          updated_at?: string
          valores?: NonNullable<Json>
        }
        Update: {
          apresentacao_problema?: NonNullable<Json>
          barreiras_geradas?: string | null
          created_at?: string
          direcionamento_gerado?: string | null
          hexaflex?: NonNullable<Json>
          id?: string
          matriz_act?: NonNullable<Json>
          observacoes_terapeuta?: string | null
          patient_id?: string
          therapist_id?: string
          updated_at?: string
          valores?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "act_formulations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      adult_anamneses: {
        Row: {
          additional_info: string | null
          authorized_lgpd: boolean
          birth_date: string | null
          created_at: string
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string
          had_psychiatrist: string | null
          had_psychotherapy: string | null
          id: string
          impact_level: number | null
          important_events: string | null
          invite_id: string | null
          marital_status: string | null
          medication_name: string | null
          patient_id: string
          phone: string | null
          problem_duration: string | null
          profession: string | null
          reason_for_seeking: string | null
          risk_flag: boolean | null
          risk_ideation: string
          scale_feeding: number | null
          scale_leisure: number | null
          scale_physical_health: number | null
          scale_relationships: number | null
          scale_sleep: number | null
          scale_work: number | null
          status: string
          submitted_at: string
          support_network: string | null
          support_network_details: string | null
          symptom_other: string | null
          symptoms: NonNullable<Json>
          therapy_goals: string | null
          updated_at: string
          user_id: string
          uses_medication: string | null
        }
        ComputedFields: never
        Insert: {
          additional_info?: string | null
          authorized_lgpd?: boolean
          birth_date?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name: string
          had_psychiatrist?: string | null
          had_psychotherapy?: string | null
          id?: string
          impact_level?: number | null
          important_events?: string | null
          invite_id?: string | null
          marital_status?: string | null
          medication_name?: string | null
          patient_id: string
          phone?: string | null
          problem_duration?: string | null
          profession?: string | null
          reason_for_seeking?: string | null
          risk_flag?: never
          risk_ideation?: string
          scale_feeding?: number | null
          scale_leisure?: number | null
          scale_physical_health?: number | null
          scale_relationships?: number | null
          scale_sleep?: number | null
          scale_work?: number | null
          status?: string
          submitted_at?: string
          support_network?: string | null
          support_network_details?: string | null
          symptom_other?: string | null
          symptoms?: NonNullable<Json>
          therapy_goals?: string | null
          updated_at?: string
          user_id: string
          uses_medication?: string | null
        }
        Update: {
          additional_info?: string | null
          authorized_lgpd?: boolean
          birth_date?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string
          had_psychiatrist?: string | null
          had_psychotherapy?: string | null
          id?: string
          impact_level?: number | null
          important_events?: string | null
          invite_id?: string | null
          marital_status?: string | null
          medication_name?: string | null
          patient_id?: string
          phone?: string | null
          problem_duration?: string | null
          profession?: string | null
          reason_for_seeking?: string | null
          risk_flag?: never
          risk_ideation?: string
          scale_feeding?: number | null
          scale_leisure?: number | null
          scale_physical_health?: number | null
          scale_relationships?: number | null
          scale_sleep?: number | null
          scale_work?: number | null
          status?: string
          submitted_at?: string
          support_network?: string | null
          support_network_details?: string | null
          symptom_other?: string | null
          symptoms?: NonNullable<Json>
          therapy_goals?: string | null
          updated_at?: string
          user_id?: string
          uses_medication?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "adult_anamneses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      adult_anamnesis_invites: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          patient_id: string | null
          revoked_at: string | null
          signed_anamnesis_id: string | null
          token: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_id?: string | null
          revoked_at?: string | null
          signed_anamnesis_id?: string | null
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_id?: string | null
          revoked_at?: string | null
          signed_anamnesis_id?: string | null
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "adult_anamnesis_invites_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adult_anamnesis_invites_signed_anamnesis_id_fkey"
            columns: ["signed_anamnesis_id"]
            isOneToOne: false
            referencedRelation: "adult_anamneses"
            referencedColumns: ["id"]
          },
        ]
      }
      anamnesis_invites: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          patient_id: string
          revoked_at: string | null
          signed_anamnesis_id: string | null
          token: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_id: string
          revoked_at?: string | null
          signed_anamnesis_id?: string | null
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_id?: string
          revoked_at?: string | null
          signed_anamnesis_id?: string | null
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anamnesis_invites_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anamnesis_invites_signed_anamnesis_id_fkey"
            columns: ["signed_anamnesis_id"]
            isOneToOne: false
            referencedRelation: "child_anamneses"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          access_type: Database["public"]["Enums"]["audit_access_type"]
          block_reason: string | null
          created_at: string
          id: string
          patient_id: string | null
          resource_id: string
          resource_type: string
          result: Database["public"]["Enums"]["audit_result"]
          supervisee_id: string | null
          supervisor_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_type?: Database["public"]["Enums"]["audit_access_type"]
          block_reason?: string | null
          created_at?: string
          id?: string
          patient_id?: string | null
          resource_id: string
          resource_type: string
          result?: Database["public"]["Enums"]["audit_result"]
          supervisee_id?: string | null
          supervisor_id?: string | null
          user_id: string
        }
        Update: {
          access_type?: Database["public"]["Enums"]["audit_access_type"]
          block_reason?: string | null
          created_at?: string
          id?: string
          patient_id?: string | null
          resource_id?: string
          resource_type?: string
          result?: Database["public"]["Enums"]["audit_result"]
          supervisee_id?: string | null
          supervisor_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      backup_history: {
        Row: {
          backup_date: string
          created_at: string
          csv_zip_path: string | null
          error_message: string | null
          id: string
          json_path: string | null
          kind: string
          size_bytes: number
          status: string
          tables_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backup_date?: string
          created_at?: string
          csv_zip_path?: string | null
          error_message?: string | null
          id?: string
          json_path?: string | null
          kind?: string
          size_bytes?: number
          status?: string
          tables_count?: number
          user_id: string
        }
        Update: {
          backup_date?: string
          created_at?: string
          csv_zip_path?: string | null
          error_message?: string | null
          id?: string
          json_path?: string | null
          kind?: string
          size_bytes?: number
          status?: string
          tables_count?: number
          user_id?: string
        }
        Relationships: []
      }
      billing_reminder_logs: {
        Row: {
          channel: string
          created_at: string
          days_ahead: number | null
          due_date: string | null
          id: string
          is_resend: boolean
          notified_at: string
          patient_id: string | null
          pending_value: number | null
          plan_key: string
          plan_label: string | null
          session_ids: string[]
          sessions_label: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          days_ahead?: number | null
          due_date?: string | null
          id?: string
          is_resend?: boolean
          notified_at?: string
          patient_id?: string | null
          pending_value?: number | null
          plan_key: string
          plan_label?: string | null
          session_ids?: string[]
          sessions_label?: string | null
          status: string
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          days_ahead?: number | null
          due_date?: string | null
          id?: string
          is_resend?: boolean
          notified_at?: string
          patient_id?: string | null
          pending_value?: number | null
          plan_key?: string
          plan_label?: string | null
          session_ids?: string[]
          sessions_label?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_reminder_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      case_formulations: {
        Row: {
          ai_summary: string | null
          behaviors: string | null
          core_beliefs: string | null
          created_at: string
          emotions: string | null
          environment: string | null
          id: string
          patient_id: string
          physical_reactions: string | null
          thoughts: string | null
          treatment_goals: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          behaviors?: string | null
          core_beliefs?: string | null
          created_at?: string
          emotions?: string | null
          environment?: string | null
          id?: string
          patient_id: string
          physical_reactions?: string | null
          thoughts?: string | null
          treatment_goals?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_summary?: string | null
          behaviors?: string | null
          core_beliefs?: string | null
          created_at?: string
          emotions?: string | null
          environment?: string | null
          id?: string
          patient_id?: string
          physical_reactions?: string | null
          thoughts?: string | null
          treatment_goals?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      child_anamneses: {
        Row: {
          authorized_lgpd: boolean
          chief_complaint: string | null
          child_birth_date: string | null
          child_name: string | null
          created_at: string
          delivery_type: string | null
          email: string | null
          father_name: string | null
          father_profession: string | null
          father_schooling: string | null
          feeding: string | null
          has_disease: string | null
          id: string
          invite_id: string | null
          mother_name: string | null
          mother_profession: string | null
          mother_schooling: string | null
          parents_disorder: string | null
          parents_disorder_which: string | null
          parents_kinship: string | null
          parents_living_together: string | null
          parents_relationship: string | null
          patient_id: string
          pregnancy_health_issue: string | null
          pregnancy_health_which: string | null
          relationship_father: string | null
          relationship_mother: string | null
          school_relationship: string | null
          schooling: string | null
          sexual_curiosity: string | null
          sleep: string | null
          social_relationship: string | null
          updated_at: string
          user_id: string
          was_desired: string | null
          weeks_at_birth: string | null
        }
        ComputedFields: never
        Insert: {
          authorized_lgpd?: boolean
          chief_complaint?: string | null
          child_birth_date?: string | null
          child_name?: string | null
          created_at?: string
          delivery_type?: string | null
          email?: string | null
          father_name?: string | null
          father_profession?: string | null
          father_schooling?: string | null
          feeding?: string | null
          has_disease?: string | null
          id?: string
          invite_id?: string | null
          mother_name?: string | null
          mother_profession?: string | null
          mother_schooling?: string | null
          parents_disorder?: string | null
          parents_disorder_which?: string | null
          parents_kinship?: string | null
          parents_living_together?: string | null
          parents_relationship?: string | null
          patient_id: string
          pregnancy_health_issue?: string | null
          pregnancy_health_which?: string | null
          relationship_father?: string | null
          relationship_mother?: string | null
          school_relationship?: string | null
          schooling?: string | null
          sexual_curiosity?: string | null
          sleep?: string | null
          social_relationship?: string | null
          updated_at?: string
          user_id: string
          was_desired?: string | null
          weeks_at_birth?: string | null
        }
        Update: {
          authorized_lgpd?: boolean
          chief_complaint?: string | null
          child_birth_date?: string | null
          child_name?: string | null
          created_at?: string
          delivery_type?: string | null
          email?: string | null
          father_name?: string | null
          father_profession?: string | null
          father_schooling?: string | null
          feeding?: string | null
          has_disease?: string | null
          id?: string
          invite_id?: string | null
          mother_name?: string | null
          mother_profession?: string | null
          mother_schooling?: string | null
          parents_disorder?: string | null
          parents_disorder_which?: string | null
          parents_kinship?: string | null
          parents_living_together?: string | null
          parents_relationship?: string | null
          patient_id?: string
          pregnancy_health_issue?: string | null
          pregnancy_health_which?: string | null
          relationship_father?: string | null
          relationship_mother?: string | null
          school_relationship?: string | null
          schooling?: string | null
          sexual_curiosity?: string | null
          sleep?: string | null
          social_relationship?: string | null
          updated_at?: string
          user_id?: string
          was_desired?: string | null
          weeks_at_birth?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "child_anamneses_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "anamnesis_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_invites: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          patient_label: string | null
          revoked_at: string | null
          signed_contract_id: string | null
          template_id: string
          token: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_label?: string | null
          revoked_at?: string | null
          signed_contract_id?: string | null
          template_id: string
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          patient_label?: string | null
          revoked_at?: string | null
          signed_contract_id?: string | null
          template_id?: string
          token?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_invites_signed_contract_fk"
            columns: ["signed_contract_id"]
            isOneToOne: false
            referencedRelation: "signed_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_invites_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_templates: {
        Row: {
          clauses: NonNullable<Json>
          created_at: string
          id: string
          lgpd_clause: string
          professional_address: string
          professional_cpf: string
          professional_crp: string
          professional_email: string
          professional_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clauses?: NonNullable<Json>
          created_at?: string
          id?: string
          lgpd_clause?: string
          professional_address?: string
          professional_cpf?: string
          professional_crp?: string
          professional_email?: string
          professional_name?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clauses?: NonNullable<Json>
          created_at?: string
          id?: string
          lgpd_clause?: string
          professional_address?: string
          professional_cpf?: string
          professional_crp?: string
          professional_email?: string
          professional_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_calendar_tokens: {
        Row: {
          access_token: string
          calendar_id: string
          created_at: string
          expires_at: string
          id: string
          refresh_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          calendar_id?: string
          created_at?: string
          expires_at: string
          id?: string
          refresh_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          calendar_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          refresh_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_oauth_states: {
        Row: {
          created_at: string
          expires_at: string
          nonce: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          nonce: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          nonce?: string
          user_id?: string
        }
        Relationships: []
      }
      homework_share_events: {
        Row: {
          channel: string
          created_at: string
          event_type: string
          id: string
          patient_id: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          event_type: string
          id?: string
          patient_id: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          event_type?: string
          id?: string
          patient_id?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_share_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_share_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "homework_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_tasks: {
        Row: {
          actions: Json | null
          content: string
          coping_card_content: string | null
          coping_card_title: string | null
          created_at: string
          id: string
          patient_id: string
          sent_at: string | null
          session_id: string | null
          session_points: string | null
          session_record_id: string | null
          title: string | null
          updated_at: string
          user_id: string
          weekly_goal: string | null
          weekly_observations: string | null
        }
        ComputedFields: never
        Insert: {
          actions?: Json | null
          content: string
          coping_card_content?: string | null
          coping_card_title?: string | null
          created_at?: string
          id?: string
          patient_id: string
          sent_at?: string | null
          session_id?: string | null
          session_points?: string | null
          session_record_id?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
          weekly_goal?: string | null
          weekly_observations?: string | null
        }
        Update: {
          actions?: Json | null
          content?: string
          coping_card_content?: string | null
          coping_card_title?: string | null
          created_at?: string
          id?: string
          patient_id?: string
          sent_at?: string | null
          session_id?: string | null
          session_points?: string | null
          session_record_id?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
          weekly_goal?: string | null
          weekly_observations?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "homework_tasks_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_tasks_session_record_id_fkey"
            columns: ["session_record_id"]
            isOneToOne: false
            referencedRelation: "session_records"
            referencedColumns: ["id"]
          },
        ]
      }
      library_materials: {
        Row: {
          category: Database["public"]["Enums"]["library_category"]
          created_at: string
          description: string | null
          file_url: string | null
          id: string
          is_premium: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["library_category"]
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          is_premium?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["library_category"]
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          is_premium?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean
          session_id: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean
          session_id?: string | null
          title: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean
          session_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: []
      }
      patient_ai_summaries: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          edited_content: Json | null
          generated_at: string
          id: string
          last_approved_at: string | null
          last_approved_by: string | null
          last_approved_data: Json | null
          model_used: string | null
          patient_id: string
          pending_draft_data: Json | null
          pending_draft_generated_at: string | null
          pending_draft_model: string | null
          pending_draft_source_records: Json | null
          pending_draft_tokens: number | null
          source_records: NonNullable<Json>
          status: string
          summary_data: NonNullable<Json>
          tokens_used: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          edited_content?: Json | null
          generated_at?: string
          id?: string
          last_approved_at?: string | null
          last_approved_by?: string | null
          last_approved_data?: Json | null
          model_used?: string | null
          patient_id: string
          pending_draft_data?: Json | null
          pending_draft_generated_at?: string | null
          pending_draft_model?: string | null
          pending_draft_source_records?: Json | null
          pending_draft_tokens?: number | null
          source_records?: NonNullable<Json>
          status?: string
          summary_data: NonNullable<Json>
          tokens_used?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          edited_content?: Json | null
          generated_at?: string
          id?: string
          last_approved_at?: string | null
          last_approved_by?: string | null
          last_approved_data?: Json | null
          model_used?: string | null
          patient_id?: string
          pending_draft_data?: Json | null
          pending_draft_generated_at?: string | null
          pending_draft_model?: string | null
          pending_draft_source_records?: Json | null
          pending_draft_tokens?: number | null
          source_records?: NonNullable<Json>
          status?: string
          summary_data?: NonNullable<Json>
          tokens_used?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_ai_summaries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_ai_summary_events: {
        Row: {
          actor_id: string
          created_at: string
          event_type: string
          from_status: string | null
          id: string
          note: string | null
          patient_id: string
          reason: string | null
          snapshot: Json | null
          source_records: Json | null
          summary_id: string | null
          to_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          event_type: string
          from_status?: string | null
          id?: string
          note?: string | null
          patient_id: string
          reason?: string | null
          snapshot?: Json | null
          source_records?: Json | null
          summary_id?: string | null
          to_status?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          event_type?: string
          from_status?: string | null
          id?: string
          note?: string | null
          patient_id?: string
          reason?: string | null
          snapshot?: Json | null
          source_records?: Json | null
          summary_id?: string | null
          to_status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_ai_summary_events_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "patient_ai_summaries"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_progress: {
        Row: {
          attention_flag: Database["public"]["Enums"]["attention_flag"]
          attention_set_at: string | null
          attention_set_by: string | null
          clinical_observation: string | null
          created_at: string
          data_model: Database["public"]["Enums"]["progress_data_model"]
          emotions: Json | null
          engagement: number | null
          filled_by: string
          id: string
          mood_score: number | null
          note: string | null
          patient_context: string | null
          patient_id: string
          private_notes: string | null
          recorded_at: string
          session_id: string | null
          themes: string[]
          updated_at: string
          user_id: string
          wellbeing_score: number | null
          wellbeing_source:
            | Database["public"]["Enums"]["wellbeing_source"]
            | null
        }
        ComputedFields: never
        Insert: {
          attention_flag?: Database["public"]["Enums"]["attention_flag"]
          attention_set_at?: string | null
          attention_set_by?: string | null
          clinical_observation?: string | null
          created_at?: string
          data_model?: Database["public"]["Enums"]["progress_data_model"]
          emotions?: Json | null
          engagement?: number | null
          filled_by?: string
          id?: string
          mood_score?: number | null
          note?: string | null
          patient_context?: string | null
          patient_id: string
          private_notes?: string | null
          recorded_at?: string
          session_id?: string | null
          themes?: string[]
          updated_at?: string
          user_id: string
          wellbeing_score?: number | null
          wellbeing_source?:
            | Database["public"]["Enums"]["wellbeing_source"]
            | null
        }
        Update: {
          attention_flag?: Database["public"]["Enums"]["attention_flag"]
          attention_set_at?: string | null
          attention_set_by?: string | null
          clinical_observation?: string | null
          created_at?: string
          data_model?: Database["public"]["Enums"]["progress_data_model"]
          emotions?: Json | null
          engagement?: number | null
          filled_by?: string
          id?: string
          mood_score?: number | null
          note?: string | null
          patient_context?: string | null
          patient_id?: string
          private_notes?: string | null
          recorded_at?: string
          session_id?: string | null
          themes?: string[]
          updated_at?: string
          user_id?: string
          wellbeing_score?: number | null
          wellbeing_source?:
            | Database["public"]["Enums"]["wellbeing_source"]
            | null
        }
        Relationships: []
      }
      patients: {
        Row: {
          anamnesis: string | null
          birth_date: string | null
          category: Database["public"]["Enums"]["patient_category"]
          chief_complaint: string | null
          clinic_address: string | null
          confirmation_to_responsible: boolean
          created_at: string
          deleted_at: string | null
          email: string | null
          financial_responsible_name: string | null
          financial_responsible_phone: string | null
          full_name: string
          has_financial_responsible: boolean
          has_psychiatrist: boolean
          homework_password: string | null
          homework_token: string | null
          id: string
          is_active: boolean
          medications: string | null
          modality: string
          notes: string | null
          phone: string | null
          psychiatrist_name: string | null
          psychiatrist_phone: string | null
          session_price: number | null
          shared_with_supervisor: boolean
          treatment_end_date: string | null
          treatment_plan: string | null
          treatment_start_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anamnesis?: string | null
          birth_date?: string | null
          category?: Database["public"]["Enums"]["patient_category"]
          chief_complaint?: string | null
          clinic_address?: string | null
          confirmation_to_responsible?: boolean
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          financial_responsible_name?: string | null
          financial_responsible_phone?: string | null
          full_name: string
          has_financial_responsible?: boolean
          has_psychiatrist?: boolean
          homework_password?: string | null
          homework_token?: string | null
          id?: string
          is_active?: boolean
          medications?: string | null
          modality?: string
          notes?: string | null
          phone?: string | null
          psychiatrist_name?: string | null
          psychiatrist_phone?: string | null
          session_price?: number | null
          shared_with_supervisor?: boolean
          treatment_end_date?: string | null
          treatment_plan?: string | null
          treatment_start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          anamnesis?: string | null
          birth_date?: string | null
          category?: Database["public"]["Enums"]["patient_category"]
          chief_complaint?: string | null
          clinic_address?: string | null
          confirmation_to_responsible?: boolean
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          financial_responsible_name?: string | null
          financial_responsible_phone?: string | null
          full_name?: string
          has_financial_responsible?: boolean
          has_psychiatrist?: boolean
          homework_password?: string | null
          homework_token?: string | null
          id?: string
          is_active?: boolean
          medications?: string | null
          modality?: string
          notes?: string | null
          phone?: string | null
          psychiatrist_name?: string | null
          psychiatrist_phone?: string | null
          session_price?: number | null
          shared_with_supervisor?: boolean
          treatment_end_date?: string | null
          treatment_plan?: string | null
          treatment_start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_change_logs: {
        Row: {
          action: string
          actor_id: string
          actor_name: string | null
          amount: number | null
          created_at: string
          id: string
          label: string | null
          patient_id: string | null
          session_id: string | null
          sessions_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_name?: string | null
          amount?: number | null
          created_at?: string
          id?: string
          label?: string | null
          patient_id?: string | null
          session_id?: string | null
          sessions_count?: number
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          actor_name?: string | null
          amount?: number | null
          created_at?: string
          id?: string
          label?: string | null
          patient_id?: string | null
          session_id?: string | null
          sessions_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_change_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_change_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_events: {
        Row: {
          all_day: boolean
          category: string
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          recurrence: string
          recurrence_interval: number
          recurrence_until: string | null
          starts_at: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          category?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          recurrence?: string
          recurrence_interval?: number
          recurrence_until?: string | null
          starts_at: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          all_day?: boolean
          category?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          recurrence?: string
          recurrence_interval?: number
          recurrence_until?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          billing_reminder_days: number
          billing_reminder_enabled: boolean
          clinic_address: string | null
          clinic_name: string | null
          created_at: string
          crp: string | null
          full_name: string | null
          goal_records: number
          goal_revenue: number
          goal_sessions: number
          id: string
          is_approved: boolean
          last_payment_at: string | null
          next_renewal_at: string | null
          phone: string | null
          pix_key: string | null
          plan_name: string
          presencial_message: string | null
          profile_type: Database["public"]["Enums"]["profile_type"]
          rejected_at: string | null
          reminder_enabled: boolean
          reminder_group_by_patient: boolean
          reminder_group_sort: string
          reminder_window_hours: number
          specialty: string | null
          subscription_ends_at: string | null
          subscription_notes: string | null
          subscription_started_at: string | null
          subscription_status: Database["public"]["Enums"]["subscription_status"]
          supervisor_id: string | null
          terms_accepted_at: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          billing_reminder_days?: number
          billing_reminder_enabled?: boolean
          clinic_address?: string | null
          clinic_name?: string | null
          created_at?: string
          crp?: string | null
          full_name?: string | null
          goal_records?: number
          goal_revenue?: number
          goal_sessions?: number
          id: string
          is_approved?: boolean
          last_payment_at?: string | null
          next_renewal_at?: string | null
          phone?: string | null
          pix_key?: string | null
          plan_name?: string
          presencial_message?: string | null
          profile_type?: Database["public"]["Enums"]["profile_type"]
          rejected_at?: string | null
          reminder_enabled?: boolean
          reminder_group_by_patient?: boolean
          reminder_group_sort?: string
          reminder_window_hours?: number
          specialty?: string | null
          subscription_ends_at?: string | null
          subscription_notes?: string | null
          subscription_started_at?: string | null
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          supervisor_id?: string | null
          terms_accepted_at?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          billing_reminder_days?: number
          billing_reminder_enabled?: boolean
          clinic_address?: string | null
          clinic_name?: string | null
          created_at?: string
          crp?: string | null
          full_name?: string | null
          goal_records?: number
          goal_revenue?: number
          goal_sessions?: number
          id?: string
          is_approved?: boolean
          last_payment_at?: string | null
          next_renewal_at?: string | null
          phone?: string | null
          pix_key?: string | null
          plan_name?: string
          presencial_message?: string | null
          profile_type?: Database["public"]["Enums"]["profile_type"]
          rejected_at?: string | null
          reminder_enabled?: boolean
          reminder_group_by_patient?: boolean
          reminder_group_sort?: string
          reminder_window_hours?: number
          specialty?: string | null
          subscription_ends_at?: string | null
          subscription_notes?: string | null
          subscription_started_at?: string | null
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          supervisor_id?: string | null
          terms_accepted_at?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rpd_invites: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          password: string | null
          patient_id: string
          revoked_at: string | null
          submissions_count: number
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          password?: string | null
          patient_id: string
          revoked_at?: string | null
          submissions_count?: number
          token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          password?: string | null
          patient_id?: string
          revoked_at?: string | null
          submissions_count?: number
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rpd_invites_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      schema_formulations: {
        Row: {
          adulto_saudavel_forca: number | null
          ambiente_familiar: string | null
          conexao_gerada: string | null
          created_at: string
          esquemas: NonNullable<Json>
          eventos_marcantes: string | null
          figuras_vinculacao: string | null
          foco_terapeutico: string | null
          historia_origem: string | null
          id: string
          modos: NonNullable<Json>
          necessidades: NonNullable<Json>
          observacoes_terapeuta: string | null
          outras_necessidades: string | null
          padrao_identificado: string | null
          patient_id: string
          therapist_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adulto_saudavel_forca?: number | null
          ambiente_familiar?: string | null
          conexao_gerada?: string | null
          created_at?: string
          esquemas?: NonNullable<Json>
          eventos_marcantes?: string | null
          figuras_vinculacao?: string | null
          foco_terapeutico?: string | null
          historia_origem?: string | null
          id?: string
          modos?: NonNullable<Json>
          necessidades?: NonNullable<Json>
          observacoes_terapeuta?: string | null
          outras_necessidades?: string | null
          padrao_identificado?: string | null
          patient_id: string
          therapist_id: string
          updated_at?: string
        }
        Update: {
          adulto_saudavel_forca?: number | null
          ambiente_familiar?: string | null
          conexao_gerada?: string | null
          created_at?: string
          esquemas?: NonNullable<Json>
          eventos_marcantes?: string | null
          figuras_vinculacao?: string | null
          foco_terapeutico?: string | null
          historia_origem?: string | null
          id?: string
          modos?: NonNullable<Json>
          necessidades?: NonNullable<Json>
          observacoes_terapeuta?: string | null
          outras_necessidades?: string | null
          padrao_identificado?: string | null
          patient_id?: string
          therapist_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schema_formulations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      selfcare_checkins: {
        Row: {
          balance: boolean | null
          checked_at: string
          created_at: string
          food: boolean | null
          health: boolean | null
          id: string
          movement: boolean | null
          pauses_count: number
          sessions_count: number
          sleep: boolean | null
          stress_level: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: boolean | null
          checked_at?: string
          created_at?: string
          food?: boolean | null
          health?: boolean | null
          id?: string
          movement?: boolean | null
          pauses_count?: number
          sessions_count?: number
          sleep?: boolean | null
          stress_level?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: boolean | null
          checked_at?: string
          created_at?: string
          food?: boolean | null
          health?: boolean | null
          id?: string
          movement?: boolean | null
          pauses_count?: number
          sessions_count?: number
          sleep?: boolean | null
          stress_level?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      selfcare_reminders: {
        Row: {
          created_at: string
          enabled: boolean
          frequency: string
          include_checkin: boolean
          remind_time: string
          updated_at: string
          user_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          frequency?: string
          include_checkin?: boolean
          remind_time?: string
          updated_at?: string
          user_id: string
          weekday?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          frequency?: string
          include_checkin?: boolean
          remind_time?: string
          updated_at?: string
          user_id?: string
          weekday?: number
        }
        Relationships: []
      }
      services: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          price: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          price?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      session_confirmation_events: {
        Row: {
          channel: string
          content: string | null
          content_type: string
          created_at: string
          id: string
          modality: string
          patient_id: string | null
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          content?: string | null
          content_type: string
          created_at?: string
          id?: string
          modality: string
          patient_id?: string | null
          session_id?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          content?: string | null
          content_type?: string
          created_at?: string
          id?: string
          modality?: string
          patient_id?: string | null
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_confirmation_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_confirmation_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_evolutions: {
        Row: {
          created_at: string
          homework: string | null
          id: string
          patient_id: string
          session_id: string | null
          session_summary: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          homework?: string | null
          id?: string
          patient_id: string
          session_id?: string | null
          session_summary?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          homework?: string | null
          id?: string
          patient_id?: string
          session_id?: string | null
          session_summary?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      session_gcal_events: {
        Row: {
          created_at: string
          gcal_event_id: string
          id: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gcal_event_id: string
          id?: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          gcal_event_id?: string
          id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      session_plans: {
        Row: {
          created_at: string
          id: string
          meta_id: string | null
          objetivo: string | null
          observacoes: string | null
          patient_id: string
          retomar: string | null
          session_id: string | null
          tecnicas: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta_id?: string | null
          objetivo?: string | null
          observacoes?: string | null
          patient_id: string
          retomar?: string | null
          session_id?: string | null
          tecnicas?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          meta_id?: string | null
          objetivo?: string | null
          observacoes?: string | null
          patient_id?: string
          retomar?: string | null
          session_id?: string | null
          tecnicas?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      session_records: {
        Row: {
          chief_complaint: string | null
          clinical_observations: string | null
          created_at: string
          duration_minutes: number
          engagement: number | null
          id: string
          modality: string
          next_session_plan: string | null
          patient_id: string
          plan_id: string | null
          private_notes: string | null
          risk_indicator: string
          session_date: string
          session_id: string | null
          session_number: number | null
          themes: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chief_complaint?: string | null
          clinical_observations?: string | null
          created_at?: string
          duration_minutes?: number
          engagement?: number | null
          id?: string
          modality?: string
          next_session_plan?: string | null
          patient_id: string
          plan_id?: string | null
          private_notes?: string | null
          risk_indicator?: string
          session_date?: string
          session_id?: string | null
          session_number?: number | null
          themes?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          chief_complaint?: string | null
          clinical_observations?: string | null
          created_at?: string
          duration_minutes?: number
          engagement?: number | null
          id?: string
          modality?: string
          next_session_plan?: string | null
          patient_id?: string
          plan_id?: string | null
          private_notes?: string | null
          risk_indicator?: string
          session_date?: string
          session_id?: string | null
          session_number?: number | null
          themes?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_records_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "treatment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      session_status_logs: {
        Row: {
          changed_at: string
          created_at: string
          from_status: string | null
          id: string
          patient_id: string | null
          session_id: string
          to_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          created_at?: string
          from_status?: string | null
          id?: string
          patient_id?: string | null
          session_id: string
          to_status: string
          user_id: string
        }
        Update: {
          changed_at?: string
          created_at?: string
          from_status?: string | null
          id?: string
          patient_id?: string | null
          session_id?: string
          to_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_status_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_status_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          billing_sent_at: string | null
          confirmation_sent_at: string | null
          confirmation_token: string | null
          created_at: string
          discussed_patient_id: string | null
          duration_minutes: number
          id: string
          is_expense: boolean
          meeting_link: string | null
          modality: string
          notes: string | null
          paid_at: string | null
          patient_id: string | null
          payment_due_date: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_reference: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          price: number | null
          receita_saude_status: string | null
          scheduled_at: string
          service_id: string | null
          session_type: Database["public"]["Enums"]["session_type"]
          status: Database["public"]["Enums"]["session_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_sent_at?: string | null
          confirmation_sent_at?: string | null
          confirmation_token?: string | null
          created_at?: string
          discussed_patient_id?: string | null
          duration_minutes?: number
          id?: string
          is_expense?: boolean
          meeting_link?: string | null
          modality?: string
          notes?: string | null
          paid_at?: string | null
          patient_id?: string | null
          payment_due_date?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          price?: number | null
          receita_saude_status?: string | null
          scheduled_at: string
          service_id?: string | null
          session_type?: Database["public"]["Enums"]["session_type"]
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_sent_at?: string | null
          confirmation_sent_at?: string | null
          confirmation_token?: string | null
          created_at?: string
          discussed_patient_id?: string | null
          duration_minutes?: number
          id?: string
          is_expense?: boolean
          meeting_link?: string | null
          modality?: string
          notes?: string | null
          paid_at?: string | null
          patient_id?: string | null
          payment_due_date?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          price?: number | null
          receita_saude_status?: string | null
          scheduled_at?: string
          service_id?: string | null
          session_type?: Database["public"]["Enums"]["session_type"]
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_discussed_patient_id_fkey"
            columns: ["discussed_patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      signed_contracts: {
        Row: {
          accepted_at: string
          accepted_lgpd: boolean
          clause_responses: NonNullable<Json>
          created_at: string
          emergency_contact_name: string
          emergency_contact_phone: string
          emergency_contact_relationship: string
          id: string
          invite_id: string | null
          ip_address: string | null
          patient_address: string
          patient_birth_date: string | null
          patient_cpf: string
          patient_name: string
          patient_whatsapp: string
          template_id: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          accepted_lgpd?: boolean
          clause_responses?: NonNullable<Json>
          created_at?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          emergency_contact_relationship?: string
          id?: string
          invite_id?: string | null
          ip_address?: string | null
          patient_address?: string
          patient_birth_date?: string | null
          patient_cpf?: string
          patient_name: string
          patient_whatsapp?: string
          template_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          accepted_lgpd?: boolean
          clause_responses?: NonNullable<Json>
          created_at?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          emergency_contact_relationship?: string
          id?: string
          invite_id?: string | null
          ip_address?: string | null
          patient_address?: string
          patient_birth_date?: string | null
          patient_cpf?: string
          patient_name?: string
          patient_whatsapp?: string
          template_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signed_contracts_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "contract_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signed_contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      supervisee_goals: {
        Row: {
          activities: NonNullable<Json>
          created_at: string
          description: string | null
          due_date: string | null
          evidence: string | null
          id: string
          materials: string | null
          objective: string | null
          share_expires_at: string | null
          share_password: string | null
          share_revoked_at: string | null
          share_token: string | null
          skill: string | null
          status: string
          supervisee_feedback: string | null
          supervisee_id: string
          supervisee_reflection: string | null
          supervisee_updated_at: string | null
          supervisor_feedback: string | null
          supervisor_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activities?: NonNullable<Json>
          created_at?: string
          description?: string | null
          due_date?: string | null
          evidence?: string | null
          id?: string
          materials?: string | null
          objective?: string | null
          share_expires_at?: string | null
          share_password?: string | null
          share_revoked_at?: string | null
          share_token?: string | null
          skill?: string | null
          status?: string
          supervisee_feedback?: string | null
          supervisee_id: string
          supervisee_reflection?: string | null
          supervisee_updated_at?: string | null
          supervisor_feedback?: string | null
          supervisor_id: string
          title: string
          updated_at?: string
        }
        Update: {
          activities?: NonNullable<Json>
          created_at?: string
          description?: string | null
          due_date?: string | null
          evidence?: string | null
          id?: string
          materials?: string | null
          objective?: string | null
          share_expires_at?: string | null
          share_password?: string | null
          share_revoked_at?: string | null
          share_token?: string | null
          skill?: string | null
          status?: string
          supervisee_feedback?: string | null
          supervisee_id?: string
          supervisee_reflection?: string | null
          supervisee_updated_at?: string | null
          supervisor_feedback?: string | null
          supervisor_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      supervision_feedbacks: {
        Row: {
          case_synthesis: string
          clinical_hypotheses: string
          conceptualization: string
          created_at: string
          id: string
          maintenance_cycle: string
          next_session_points: string[]
          next_supervision_attention: string
          patient_id: string
          read_at: string | null
          reflection_questions: string[]
          shared_with_supervisee: boolean
          suggested_interventions: string[]
          supervisee_id: string
          supervision_date: string
          supervisor_id: string
          therapeutic_direction: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          case_synthesis?: string
          clinical_hypotheses?: string
          conceptualization?: string
          created_at?: string
          id?: string
          maintenance_cycle?: string
          next_session_points?: string[]
          next_supervision_attention?: string
          patient_id: string
          read_at?: string | null
          reflection_questions?: string[]
          shared_with_supervisee?: boolean
          suggested_interventions?: string[]
          supervisee_id: string
          supervision_date?: string
          supervisor_id: string
          therapeutic_direction?: string
          updated_at?: string
        }
        Update: {
          case_synthesis?: string
          clinical_hypotheses?: string
          conceptualization?: string
          created_at?: string
          id?: string
          maintenance_cycle?: string
          next_session_points?: string[]
          next_supervision_attention?: string
          patient_id?: string
          read_at?: string | null
          reflection_questions?: string[]
          shared_with_supervisee?: boolean
          suggested_interventions?: string[]
          supervisee_id?: string
          supervision_date?: string
          supervisor_id?: string
          therapeutic_direction?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervision_feedbacks_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      supervision_records: {
        Row: {
          chief_complaint: string
          created_at: string
          general_observations: string
          id: string
          identified_beliefs: string
          patient_name: string
          planned_interventions: string
          problem_list: string
          shared_at: string | null
          shared_fields: string[]
          supervisee_id: string
          supervision_date: string
          supervisor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chief_complaint?: string
          created_at?: string
          general_observations?: string
          id?: string
          identified_beliefs?: string
          patient_name?: string
          planned_interventions?: string
          problem_list?: string
          shared_at?: string | null
          shared_fields?: string[]
          supervisee_id: string
          supervision_date?: string
          supervisor_id: string
          updated_at?: string
        }
        Update: {
          chief_complaint?: string
          created_at?: string
          general_observations?: string
          id?: string
          identified_beliefs?: string
          patient_name?: string
          planned_interventions?: string
          problem_list?: string
          shared_at?: string | null
          shared_fields?: string[]
          supervisee_id?: string
          supervision_date?: string
          supervisor_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tcc_records: {
        Row: {
          automatic_thought: string | null
          behavior: string | null
          cognitive_distortion: string | null
          created_at: string
          crenca_pensamento_final: number | null
          crenca_pensamento_inicial: number | null
          emotion: string | null
          filled_by: string
          id: string
          intensidade_emocao_final: Json | null
          intensidade_emocao_inicial: Json | null
          patient_id: string
          rational_response: string | null
          session_id: string | null
          situation: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automatic_thought?: string | null
          behavior?: string | null
          cognitive_distortion?: string | null
          created_at?: string
          crenca_pensamento_final?: number | null
          crenca_pensamento_inicial?: number | null
          emotion?: string | null
          filled_by?: string
          id?: string
          intensidade_emocao_final?: Json | null
          intensidade_emocao_inicial?: Json | null
          patient_id: string
          rational_response?: string | null
          session_id?: string | null
          situation?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          automatic_thought?: string | null
          behavior?: string | null
          cognitive_distortion?: string | null
          created_at?: string
          crenca_pensamento_final?: number | null
          crenca_pensamento_inicial?: number | null
          emotion?: string | null
          filled_by?: string
          id?: string
          intensidade_emocao_final?: Json | null
          intensidade_emocao_inicial?: Json | null
          patient_id?: string
          rational_response?: string | null
          session_id?: string | null
          situation?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tcc_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tcc_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      therapist_rpd_records: {
        Row: {
          automatic_thought: string | null
          behavior: string | null
          cognitive_distortion: string | null
          created_at: string
          crenca_pensamento_final: number | null
          crenca_pensamento_inicial: number | null
          emotion: string | null
          id: string
          intensidade_emocao_final: Json | null
          intensidade_emocao_inicial: Json | null
          rational_response: string | null
          situation: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automatic_thought?: string | null
          behavior?: string | null
          cognitive_distortion?: string | null
          created_at?: string
          crenca_pensamento_final?: number | null
          crenca_pensamento_inicial?: number | null
          emotion?: string | null
          id?: string
          intensidade_emocao_final?: Json | null
          intensidade_emocao_inicial?: Json | null
          rational_response?: string | null
          situation?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          automatic_thought?: string | null
          behavior?: string | null
          cognitive_distortion?: string | null
          created_at?: string
          crenca_pensamento_final?: number | null
          crenca_pensamento_inicial?: number | null
          emotion?: string | null
          id?: string
          intensidade_emocao_final?: Json | null
          intensidade_emocao_inicial?: Json | null
          rational_response?: string | null
          situation?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      therapist_triggers: {
        Row: {
          checked_at: string
          created_at: string
          id: string
          mood_emoji: string
          patient_id: string | null
          reflective_note: string | null
          triggers: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          created_at?: string
          id?: string
          mood_emoji?: string
          patient_id?: string | null
          reflective_note?: string | null
          triggers?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          checked_at?: string
          created_at?: string
          id?: string
          mood_emoji?: string
          patient_id?: string | null
          reflective_note?: string | null
          triggers?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "therapist_triggers_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_goals: {
        Row: {
          created_at: string
          descricao: string
          id: string
          ordem: number
          patient_id: string
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string
          id?: string
          ordem?: number
          patient_id: string
          tipo?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          descricao?: string
          id?: string
          ordem?: number
          patient_id?: string
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      treatment_plans: {
        Row: {
          abordagem: string[]
          cid: string | null
          conceitualizacao: string | null
          created_at: string
          id: string
          patient_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abordagem?: string[]
          cid?: string | null
          conceitualizacao?: string | null
          created_at?: string
          id?: string
          patient_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          abordagem?: string[]
          cid?: string | null
          conceitualizacao?: string | null
          created_at?: string
          id?: string
          patient_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      treatment_revisions: {
        Row: {
          created_at: string
          data: string
          descricao: string
          id: string
          patient_id: string
          sessao_ref: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          patient_id: string
          sessao_ref?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          patient_id?: string
          sessao_ref?: string | null
          user_id?: string
        }
        Relationships: []
      }
      treatment_techniques: {
        Row: {
          created_at: string
          id: string
          nome: string
          patient_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          patient_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          patient_id?: string
          user_id?: string
        }
        Relationships: []
      }
      tutorial_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          id: string
          last_chapter: string | null
          last_position: number
          module_file: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          last_chapter?: string | null
          last_position?: number
          module_file: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          last_chapter?: string | null
          last_position?: number
          module_file?: string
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
      whatsapp_message_logs: {
        Row: {
          channel: string
          created_at: string
          detail: string | null
          id: string
          message_type: string
          patient_id: string | null
          phone: string | null
          phone_display: string | null
          sent_at: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          detail?: string | null
          id?: string
          message_type: string
          patient_id?: string | null
          phone?: string | null
          phone_display?: string | null
          sent_at?: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          detail?: string | null
          id?: string
          message_type?: string
          patient_id?: string | null
          phone?: string | null
          phone_display?: string | null
          sent_at?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_supervisor_see_patient: {
        Args: { _patient_id: string }
        Returns: boolean
      }
      check_signup_availability: {
        Args: { _email: string; _phone_digits: string }
        Returns: {
          email_exists: boolean
          phone_exists: boolean
        }[]
      }
      ensure_current_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_approved: boolean
          profile_type: Database["public"]["Enums"]["profile_type"]
        }[]
      }
      get_adult_anamnesis_by_invite_token: {
        Args: { _token: string }
        Returns: {
          expires_at: string
          invite_id: string
          patient_name: string
          professional_crp: string
          professional_name: string
          status: string
        }[]
      }
      get_child_anamnesis_by_invite_token: {
        Args: { _token: string }
        Returns: {
          child_name: string
          expires_at: string
          invite_id: string
          professional_crp: string
          professional_name: string
          status: string
        }[]
      }
      get_contract_by_invite_token: {
        Args: { _token: string }
        Returns: {
          clauses: Json
          expires_at: string
          invite_id: string
          lgpd_clause: string
          professional_crp: string
          professional_name: string
          status: string
          template_id: string
        }[]
      }
      get_dev_plan_by_token: {
        Args: { _password: string; _token: string }
        Returns: {
          activities: Json
          due_date: string
          evidence: string
          id: string
          materials: string
          objective: string
          skill: string
          status: string
          supervisee_feedback: string
          supervisee_reflection: string
          supervisor_feedback: string
          supervisor_name: string
          title: string
          updated_at: string
        }[]
      }
      get_dev_plan_link_info: {
        Args: { _token: string }
        Returns: {
          exists_flag: boolean
          password_required: boolean
          supervisor_name: string
        }[]
      }
      get_homework_by_token:
        | {
            Args: { _token: string }
            Returns: {
              actions: Json
              content: string
              created_at: string
              patient_name: string
              sent_at: string
              session_points: string
              task_id: string
              therapist_crp: string
              therapist_name: string
              title: string
              weekly_observations: string
            }[]
          }
        | {
            Args: { _password: string; _token: string }
            Returns: {
              actions: Json
              content: string
              coping_card_content: string
              coping_card_title: string
              created_at: string
              patient_name: string
              sent_at: string
              session_points: string
              task_id: string
              therapist_crp: string
              therapist_name: string
              title: string
              weekly_observations: string
            }[]
          }
      get_homework_link_info: {
        Args: { _token: string }
        Returns: {
          exists_flag: boolean
          password_required: boolean
          patient_name: string
        }[]
      }
      get_profile_id_by_email: { Args: { _email: string }; Returns: string }
      get_rpd_invite_info: {
        Args: { _token: string }
        Returns: {
          password_required: boolean
          patient_name: string
          therapist_crp: string
          therapist_name: string
          valid: boolean
        }[]
      }
      get_session_by_token: {
        Args: { _token: string }
        Returns: {
          clinic_address: string
          duration_minutes: number
          id: string
          meeting_link: string
          modality: string
          patient_name: string
          pix_key: string
          scheduled_at: string
          status: string
          therapist_name: string
        }[]
      }
      get_supervised_patient_clinical: {
        Args: { _patient_id: string }
        Returns: Json
      }
      get_supervised_patient_overview: {
        Args: { _patient_id: string }
        Returns: {
          code: string
          id: string
          is_active: boolean
          notes: string
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_supervisor_of: { Args: { _supervisee_id: string }; Returns: boolean }
      link_supervisee_by_email: { Args: { _email: string }; Returns: string }
      list_mood_by_token: {
        Args: { _password: string; _token: string }
        Returns: {
          emotions: Json
          id: string
          patient_context: string
          recorded_at: string
          wellbeing_score: number
        }[]
      }
      list_my_supervisees: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          crp: string
          full_name: string
          id: string
          phone: string
          profile_type: Database["public"]["Enums"]["profile_type"]
          specialty: string
        }[]
      }
      list_rpd_by_token: {
        Args: { _password: string; _token: string }
        Returns: {
          automatic_thought: string
          behavior: string
          cognitive_distortion: string
          created_at: string
          crenca_pensamento_final: number
          crenca_pensamento_inicial: number
          emotion: string
          filled_by: string
          id: string
          intensidade_emocao_final: Json
          intensidade_emocao_inicial: Json
          rational_response: string
          situation: string
        }[]
      }
      list_supervised_patients: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          id: string
          is_active: boolean
          user_id: string
        }[]
      }
      list_trashed_patients: {
        Args: Record<PropertyKey, never>
        Returns: {
          deleted_at: string
          email: string
          full_name: string
          id: string
          phone: string
          sessions_count: number
        }[]
      }
      log_clinical_access: {
        Args: {
          _access_type?: Database["public"]["Enums"]["audit_access_type"]
          _block_reason?: string
          _patient_id?: string
          _resource_id: string
          _resource_type: string
          _result?: Database["public"]["Enums"]["audit_result"]
        }
        Returns: undefined
      }
      log_supervision_access: {
        Args: {
          _block_reason?: string
          _patient_id: string
          _resource_id: string
          _resource_type: string
          _result?: Database["public"]["Enums"]["audit_result"]
          _supervisee_id: string
        }
        Returns: undefined
      }
      mark_supervision_feedback_read: { Args: { _id: string }; Returns: string }
      profile_privileged_fields_unchanged: {
        Args: {
          _id: string
          _is_approved: boolean
          _profile_type: Database["public"]["Enums"]["profile_type"]
          _rejected_at: string
          _subscription_ends_at: string
          _subscription_status: Database["public"]["Enums"]["subscription_status"]
          _supervisor_id: string
          _trial_ends_at: string
        }
        Returns: boolean
      }
      purge_expired_trashed_patients: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      purge_patient: { Args: { _patient_id: string }; Returns: undefined }
      respond_to_confirmation: {
        Args: { _confirm: boolean; _token: string }
        Returns: string
      }
      restore_patient: { Args: { _patient_id: string }; Returns: undefined }
      set_ai_summary_event_reason: {
        Args: { _reason: string; _summary_id: string }
        Returns: undefined
      }
      submit_adult_anamnesis: {
        Args: { _ip: string; _payload: Json; _token: string; _ua: string }
        Returns: string
      }
      submit_child_anamnesis: {
        Args: { _ip: string; _payload: Json; _token: string; _ua: string }
        Returns: string
      }
      submit_dev_plan_response: {
        Args: {
          _activities: Json
          _feedback: string
          _password: string
          _reflection: string
          _token: string
        }
        Returns: undefined
      }
      submit_mood_by_token: {
        Args: {
          _emotions: string[]
          _note: string
          _password: string
          _score: number
          _token: string
        }
        Returns: string
      }
      submit_rpd_by_token: {
        Args: { _password: string; _payload: Json; _token: string }
        Returns: string
      }
      submit_signed_contract: {
        Args: { _ip: string; _payload: Json; _token: string; _ua: string }
        Returns: string
      }
      trash_patient: { Args: { _patient_id: string }; Returns: undefined }
      unlink_supervisee: {
        Args: { _supervisee_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      attention_flag: "not_assessed" | "none" | "watch" | "urgent"
      audit_access_type: "own" | "supervision"
      audit_result: "success" | "blocked"
      library_category:
        | "documentos_legais"
        | "materiais_pacientes"
        | "guias_tcc"
      notification_type: "confirmation" | "cancellation" | "general"
      patient_category:
        | "individual"
        | "crianca"
        | "grupo"
        | "casal"
        | "adolescente"
        | "avaliacao"
        | "supervisao"
        | "sessao_breve"
      payment_method: "pix" | "card" | "cash"
      payment_status: "pending" | "paid"
      profile_type: "standard" | "supervisee" | "supervisor"
      progress_data_model: "legacy_unclassified" | "v2_structured"
      session_status:
        | "scheduled"
        | "completed"
        | "no_show"
        | "rescheduled"
        | "cancelled"
        | "confirmed"
      session_type: "clinical" | "supervision"
      subscription_status:
        | "free"
        | "pending"
        | "active"
        | "overdue"
        | "cancelled"
        | "expired"
      wellbeing_source: "patient_self_report" | "professional_estimate"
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
      app_role: ["admin", "moderator", "user"],
      attention_flag: ["not_assessed", "none", "watch", "urgent"],
      audit_access_type: ["own", "supervision"],
      audit_result: ["success", "blocked"],
      library_category: [
        "documentos_legais",
        "materiais_pacientes",
        "guias_tcc",
      ],
      notification_type: ["confirmation", "cancellation", "general"],
      patient_category: [
        "individual",
        "crianca",
        "grupo",
        "casal",
        "adolescente",
        "avaliacao",
        "supervisao",
        "sessao_breve",
      ],
      payment_method: ["pix", "card", "cash"],
      payment_status: ["pending", "paid"],
      profile_type: ["standard", "supervisee", "supervisor"],
      progress_data_model: ["legacy_unclassified", "v2_structured"],
      session_status: [
        "scheduled",
        "completed",
        "no_show",
        "rescheduled",
        "cancelled",
        "confirmed",
      ],
      session_type: ["clinical", "supervision"],
      subscription_status: [
        "free",
        "pending",
        "active",
        "overdue",
        "cancelled",
        "expired",
      ],
      wellbeing_source: ["patient_self_report", "professional_estimate"],
    },
  },
} as const
