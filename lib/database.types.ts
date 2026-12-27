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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      addons: {
        Row: {
          created_at: string
          expires_at: string | null
          feature_key: string
          id: string
          quantity: number
          source: string
          starts_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          feature_key: string
          id?: string
          quantity: number
          source: string
          starts_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          feature_key?: string
          id?: string
          quantity?: number
          source?: string
          starts_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addons_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          request_id: string | null
          summary: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          request_id?: string | null
          summary?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          request_id?: string | null
          summary?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      entitlement_overrides: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean | null
          expires_at: string | null
          feature_key: string
          id: string
          limit_value: number | null
          reason: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean | null
          expires_at?: string | null
          feature_key: string
          id?: string
          limit_value?: number | null
          reason: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean | null
          expires_at?: string | null
          feature_key?: string
          id?: string
          limit_value?: number | null
          reason?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entitlement_overrides_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      india_states: {
        Row: {
          code: string
          is_union_territory: boolean
          name: string
          selectable: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          is_union_territory?: boolean
          name: string
          selectable?: boolean
        }
        Update: {
          code?: string
          is_union_territory?: boolean
          name?: string
          selectable?: boolean
        }
        Relationships: []
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          client_id: string | null
          contact_id: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          job_title: string | null
          kind: string
          name: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          sent_at: string
          status: string
          token_hash: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          client_id?: string | null
          contact_id?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          job_title?: string | null
          kind: string
          name?: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          sent_at?: string
          status?: string
          token_hash: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          client_id?: string | null
          contact_id?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          job_title?: string | null
          kind?: string
          name?: string | null
          role?: Database["public"]["Enums"]["workspace_role"]
          sent_at?: string
          status?: string
          token_hash?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          full_name: string | null
          id: string
          last_workspace_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          last_workspace_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          last_workspace_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_workspace_id_fkey"
            columns: ["last_workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key: string
          window_start?: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          ended_at: string | null
          founding_member: boolean
          id: string
          plan_version_id: string
          started_at: string
          status: string
          trial_ends_at: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          founding_member?: boolean
          id?: string
          plan_version_id: string
          started_at?: string
          status: string
          trial_ends_at?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          founding_member?: boolean
          id?: string
          plan_version_id?: string
          started_at?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_handle_history: {
        Row: {
          created_at: string
          handle: string
          id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handle: string
          id?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          handle?: string
          id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_handle_history_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          client_id: string | null
          created_at: string
          job_title: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          job_title?: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          job_title?: string | null
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_payment_details: {
        Row: {
          bank_account_name: string | null
          bank_account_number: string | null
          bank_branch: string | null
          bank_ifsc: string | null
          bank_name: string | null
          created_at: string
          show_bank_on_invoices: boolean
          show_upi_on_invoices: boolean
          updated_at: string
          upi_id: string | null
          upi_payee_name: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_ifsc?: string | null
          bank_name?: string | null
          created_at?: string
          show_bank_on_invoices?: boolean
          show_upi_on_invoices?: boolean
          updated_at?: string
          upi_id?: string | null
          upi_payee_name?: string | null
          workspace_id: string
        }
        Update: {
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_ifsc?: string | null
          bank_name?: string | null
          created_at?: string
          show_bank_on_invoices?: boolean
          show_upi_on_invoices?: boolean
          updated_at?: string
          upi_id?: string | null
          upi_payee_name?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_payment_details_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_settings: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          brand_color: string | null
          city: string | null
          contract_prefix: string
          created_at: string
          credit_note_prefix: string
          default_gst_rate_bp: number
          default_payment_schedule: NonNullable<Json>
          default_sac_code: string | null
          default_terms: string | null
          gst_registered: boolean
          gstin: string | null
          invoice_footer: string | null
          invoice_prefix: string
          legal_name: string | null
          logo_path: string | null
          pan: string | null
          payment_reminders_enabled: boolean
          payment_terms_days: number
          pin_code: string | null
          portal_allow_messages: boolean
          portal_show_invoices: boolean
          portal_show_progress: boolean
          quotation_prefix: string
          receipt_prefix: string
          retainer_prefix: string
          scope_prefix: string
          state_code: string | null
          updated_at: string
          work_ends_at: string
          work_starts_at: string
          working_days: number[]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address_line1?: string | null
          address_line2?: string | null
          brand_color?: string | null
          city?: string | null
          contract_prefix?: string
          created_at?: string
          credit_note_prefix?: string
          default_gst_rate_bp?: number
          default_payment_schedule?: NonNullable<Json>
          default_sac_code?: string | null
          default_terms?: string | null
          gst_registered?: boolean
          gstin?: string | null
          invoice_footer?: string | null
          invoice_prefix?: string
          legal_name?: string | null
          logo_path?: string | null
          pan?: string | null
          payment_reminders_enabled?: boolean
          payment_terms_days?: number
          pin_code?: string | null
          portal_allow_messages?: boolean
          portal_show_invoices?: boolean
          portal_show_progress?: boolean
          quotation_prefix?: string
          receipt_prefix?: string
          retainer_prefix?: string
          scope_prefix?: string
          state_code?: string | null
          updated_at?: string
          work_ends_at?: string
          work_starts_at?: string
          working_days?: number[]
          workspace_id: string
        }
        Update: {
          address_line1?: string | null
          address_line2?: string | null
          brand_color?: string | null
          city?: string | null
          contract_prefix?: string
          created_at?: string
          credit_note_prefix?: string
          default_gst_rate_bp?: number
          default_payment_schedule?: NonNullable<Json>
          default_sac_code?: string | null
          default_terms?: string | null
          gst_registered?: boolean
          gstin?: string | null
          invoice_footer?: string | null
          invoice_prefix?: string
          legal_name?: string | null
          logo_path?: string | null
          pan?: string | null
          payment_reminders_enabled?: boolean
          payment_terms_days?: number
          pin_code?: string | null
          portal_allow_messages?: boolean
          portal_show_invoices?: boolean
          portal_show_progress?: boolean
          quotation_prefix?: string
          receipt_prefix?: string
          retainer_prefix?: string
          scope_prefix?: string
          state_code?: string | null
          updated_at?: string
          work_ends_at?: string
          work_starts_at?: string
          working_days?: number[]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_settings_state_code_fkey"
            columns: ["state_code"]
            isOneToOne: false
            referencedRelation: "india_states"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "workspace_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          created_by: string
          currency: string
          deleted_at: string | null
          deleted_by: string | null
          handle: string
          id: string
          kind: Database["public"]["Enums"]["workspace_kind"]
          name: string
          purge_after: string | null
          team_size_band: string | null
          time_zone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          currency?: string
          deleted_at?: string | null
          deleted_by?: string | null
          handle: string
          id?: string
          kind: Database["public"]["Enums"]["workspace_kind"]
          name: string
          purge_after?: string | null
          team_size_band?: string | null
          time_zone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          currency?: string
          deleted_at?: string | null
          deleted_by?: string | null
          handle?: string
          id?: string
          kind?: Database["public"]["Enums"]["workspace_kind"]
          name?: string
          purge_after?: string | null
          team_size_band?: string | null
          time_zone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: {
        Args: { p_token: string }
        Returns: {
          role: Database["public"]["Enums"]["workspace_role"]
          workspace_id: string
        }[]
      }
      audit_log_guard_check: { Args: { p_id: string }; Returns: Json }
      cancel_invitation: {
        Args: { p_invitation_id: string; p_request_id?: string }
        Returns: undefined
      }
      change_workspace_handle: {
        Args: {
          p_handle: string
          p_request_id?: string
          p_workspace_id: string
        }
        Returns: string
      }
      convert_to_business: {
        Args: { p_request_id?: string; p_workspace_id: string }
        Returns: boolean
      }
      create_workspace: {
        Args: {
          p_full_name?: string
          p_kind: Database["public"]["Enums"]["workspace_kind"]
          p_name: string
          p_team_size_band?: string
        }
        Returns: string
      }
      delete_workspace: {
        Args: {
          p_confirm_name: string
          p_request_id?: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      invite_member: {
        Args: {
          p_email: string
          p_job_title: string
          p_name: string
          p_request_id?: string
          p_role: Database["public"]["Enums"]["workspace_role"]
          p_workspace_id: string
        }
        Returns: {
          expires_at: string
          invitation_id: string
          inviter_name: string
          resent: boolean
          token: string
          workspace_name: string
        }[]
      }
      lapse_expired_trials: {
        Args: { p_now?: string }
        Returns: {
          moved_to_plan_key: string
          owner_user_id: string
          plan_name: string
          workspace_id: string
        }[]
      }
      peek_invitation: {
        Args: { p_token: string }
        Returns: {
          email: string
          expires_at: string
          inviter_name: string
          kind: string
          role: Database["public"]["Enums"]["workspace_role"]
          sent_at: string
          state: string
          workspace_handle: string
          workspace_name: string
        }[]
      }
      purge_deleted_workspaces: {
        Args: { p_now?: string }
        Returns: {
          workspace_id: string
        }[]
      }
      rate_limit_hit: {
        Args: { p_key: string; p_max_hits: number; p_window_seconds: number }
        Returns: boolean
      }
      remove_member: {
        Args: {
          p_request_id?: string
          p_user_id: string
          p_workspace_id: string
        }
        Returns: Database["public"]["Enums"]["workspace_role"]
      }
      resend_invitation: {
        Args: { p_invitation_id: string; p_request_id?: string }
        Returns: {
          email: string
          expires_at: string
          invitation_id: string
          inviter_name: string
          kind: string
          name: string
          role: Database["public"]["Enums"]["workspace_role"]
          token: string
          workspace_name: string
        }[]
      }
      set_last_workspace: {
        Args: { p_workspace_id: string }
        Returns: undefined
      }
      set_plan_feature: {
        Args: {
          p_enabled: boolean
          p_feature_key: string
          p_limit_value?: number
          p_plan_key: string
        }
        Returns: undefined
      }
      set_workspace_plan: {
        Args: {
          p_plan_key: string
          p_status?: string
          p_trial_ends_at?: string
          p_workspace_id: string
        }
        Returns: string
      }
      tables_without_rls: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      team_members: {
        Args: { p_workspace_id: string }
        Returns: {
          email: string
          full_name: string
          job_title: string
          joined_at: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
        }[]
      }
      transfer_ownership: {
        Args: {
          p_new_owner_id: string
          p_request_id?: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      update_member: {
        Args: {
          p_job_title: string
          p_request_id?: string
          p_role: Database["public"]["Enums"]["workspace_role"]
          p_user_id: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      update_workspace: {
        Args: { p_name: string; p_time_zone: string; p_workspace_id: string }
        Returns: undefined
      }
      verify_my_password: { Args: { p_password: string }; Returns: boolean }
      workspace_entitlements: {
        Args: { p_workspace_id: string }
        Returns: {
          enabled: boolean
          key: string
          kind: string
          limit_value: number
          unit: string
          used: number
        }[]
      }
      workspace_plan: {
        Args: { p_workspace_id: string }
        Returns: {
          current_period_end: string
          founding_member: boolean
          plan_key: string
          plan_name: string
          status: string
          trial_ends_at: string
        }[]
      }
      write_audit: {
        Args: {
          p_action: string
          p_entity_id?: string
          p_entity_type: string
          p_request_id?: string
          p_summary?: Json
          p_workspace_id: string
        }
        Returns: string
      }
      write_audit_system: {
        Args: {
          p_action: string
          p_entity_id?: string
          p_entity_type: string
          p_request_id?: string
          p_summary?: Json
          p_workspace_id: string
        }
        Returns: string
      }
    }
    Enums: {
      workspace_kind: "business" | "freelancer"
      workspace_role: "owner" | "admin" | "member" | "client"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      workspace_kind: ["business", "freelancer"],
      workspace_role: ["owner", "admin", "member", "client"],
    },
  },
} as const
