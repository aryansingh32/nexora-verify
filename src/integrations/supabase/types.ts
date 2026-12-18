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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      certificate_templates: {
        Row: {
          created_at: string
          fields: Json
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          fields: Json
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          fields?: Json
          id?: string
          name?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          certificate_photo_path: string | null
          cert_type: string
          certificate_number: string
          created_at: string
          description: string | null
          expires_at: string | null
          holder_id: string
          id: string
          internship_period: string | null
          issued_at: string
          organization: string
          program: string | null
          revocation_reason: string | null
          revoked_at: string | null
          status: string
          title: string
          token_issued_at: string
          updated_at: string
          verification_token: string
        }
        Insert: {
          certificate_photo_path?: string | null
          cert_type?: string
          certificate_number: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          holder_id: string
          id?: string
          internship_period?: string | null
          issued_at?: string
          organization?: string
          program?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          status?: string
          title: string
          token_issued_at?: string
          updated_at?: string
          verification_token: string
        }
        Update: {
          certificate_photo_path?: string | null
          cert_type?: string
          certificate_number?: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          holder_id?: string
          id?: string
          internship_period?: string | null
          issued_at?: string
          organization?: string
          program?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          status?: string
          title?: string
          token_issued_at?: string
          updated_at?: string
          verification_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "holders"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          certificate_photo_path: string | null
          branch_name?: string | null
          budget: string | null
          certificate_email: string | null
          certificate_email_verified: boolean
          certificate_id: string | null
          certificate_sent_at: string | null
          company: string | null
          course_name?: string | null
          created_at: string
          custom_qr_url: string | null
          email: string
          enquiry_type?: string
          fee_amount: number | null
          id: string
          message: string
          name: string
          payment_failure_reason: string | null
          payment_note: string | null
          payment_status: string
          payment_verified_at: string | null
          phone: string | null
          service: string | null
          status: string
          updated_at: string
          upi_id: string | null
          user_id: string | null
          utr_number: string | null
          utr_submitted_at: string | null
        }
        Insert: {
          certificate_photo_path?: string | null
          branch_name?: string | null
          budget?: string | null
          certificate_email?: string | null
          certificate_email_verified?: boolean
          certificate_id?: string | null
          certificate_sent_at?: string | null
          company?: string | null
          course_name?: string | null
          created_at?: string
          custom_qr_url?: string | null
          email: string
          enquiry_type?: string
          fee_amount?: number | null
          id?: string
          message: string
          name: string
          payment_failure_reason?: string | null
          payment_note?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          phone?: string | null
          service?: string | null
          status?: string
          updated_at?: string
          upi_id?: string | null
          user_id?: string | null
          utr_number?: string | null
          utr_submitted_at?: string | null
        }
        Update: {
          certificate_photo_path?: string | null
          branch_name?: string | null
          budget?: string | null
          certificate_email?: string | null
          certificate_email_verified?: boolean
          certificate_id?: string | null
          certificate_sent_at?: string | null
          company?: string | null
          course_name?: string | null
          created_at?: string
          custom_qr_url?: string | null
          email?: string
          enquiry_type?: string
          fee_amount?: number | null
          id?: string
          message?: string
          name?: string
          payment_failure_reason?: string | null
          payment_note?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          phone?: string | null
          service?: string | null
          status?: string
          updated_at?: string
          upi_id?: string | null
          user_id?: string | null
          utr_number?: string | null
          utr_submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_submissions_certificate_id_fkey"
            columns: ["certificate_id"]
            isOneToOne: false
            referencedRelation: "certificates"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiry_messages: {
        Row: {
          body: string
          created_at: string
          enquiry_id: string
          id: string
          sender_id: string | null
          sender_name: string
          sender_role: string
        }
        Insert: {
          body: string
          created_at?: string
          enquiry_id: string
          id?: string
          sender_id?: string | null
          sender_name: string
          sender_role: string
        }
        Update: {
          body?: string
          created_at?: string
          enquiry_id?: string
          id?: string
          sender_id?: string | null
          sender_name?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "enquiry_messages_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "contact_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      holders: {
        Row: {
          created_at: string
          custom_qr_url: string | null
          email: string
          holder_type: string
          id: string
          name: string
          organization: string | null
          phone: string | null
          photo_url: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_qr_url?: string | null
          email: string
          holder_type?: string
          id?: string
          name: string
          organization?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          holder_type?: string
          id?: string
          name?: string
          organization?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          custom_qr_url: string | null
          default_fee_amount: number | null
          id: string
          payment_note: string | null
          updated_at: string
          upi_id: string | null
        }
        Insert: {
          custom_qr_url?: string | null
          default_fee_amount?: number | null
          id?: string
          payment_note?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          custom_qr_url?: string | null
          default_fee_amount?: number | null
          id?: string
          payment_note?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: []
      }
      program_branches: {
        Row: {
          auto_payment_enabled?: boolean
          course_id: string
          created_at: string
          custom_qr_url: string | null
          fee_amount: number | null
          id: string
          is_active: boolean
          name: string
          payment_note: string | null
          sort_order: number
          updated_at: string
          upi_id: string | null
        }
        Insert: {
          auto_payment_enabled?: boolean
          course_id: string
          created_at?: string
          custom_qr_url?: string | null
          fee_amount?: number | null
          id?: string
          is_active?: boolean
          name: string
          payment_note?: string | null
          sort_order?: number
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          auto_payment_enabled?: boolean
          course_id?: string
          created_at?: string
          custom_qr_url?: string | null
          fee_amount?: number | null
          id?: string
          is_active?: boolean
          name?: string
          payment_note?: string | null
          sort_order?: number
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_branches_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "program_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      program_courses: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          auto_payment_enabled?: boolean
          created_at: string
          custom_qr_url: string | null
          default_fee_amount: number | null
          deliverables: string[]
          id: string
          is_active: boolean
          payment_note: string | null
          slug: string
          solves: string
          sort_order: number
          summary: string
          tags: string[]
          title: string
          updated_at: string
          upi_id: string | null
          use_cases: string[]
        }
        Insert: {
          auto_payment_enabled?: boolean
          created_at?: string
          custom_qr_url?: string | null
          default_fee_amount?: number | null
          deliverables?: string[]
          id?: string
          is_active?: boolean
          payment_note?: string | null
          slug: string
          solves?: string
          sort_order?: number
          summary?: string
          tags?: string[]
          title: string
          updated_at?: string
          upi_id?: string | null
          use_cases?: string[]
        }
        Update: {
          auto_payment_enabled?: boolean
          created_at?: string
          custom_qr_url?: string | null
          default_fee_amount?: number | null
          deliverables?: string[]
          id?: string
          is_active?: boolean
          payment_note?: string | null
          slug?: string
          solves?: string
          sort_order?: number
          summary?: string
          tags?: string[]
          title?: string
          updated_at?: string
          upi_id?: string | null
          use_cases?: string[]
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
      verification_logs: {
        Row: {
          certificate_id: string | null
          certificate_number: string | null
          client_hash: string | null
          id: string
          result: string
          verified_at: string
        }
        Insert: {
          certificate_id?: string | null
          certificate_number?: string | null
          client_hash?: string | null
          id?: string
          result: string
          verified_at?: string
        }
        Update: {
          certificate_id?: string | null
          certificate_number?: string | null
          client_hash?: string | null
          id?: string
          result?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_logs_certificate_id_fkey"
            columns: ["certificate_id"]
            isOneToOne: false
            referencedRelation: "certificates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
    },
  },
} as const
