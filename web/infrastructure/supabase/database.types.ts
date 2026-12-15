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
      agreement_versions: {
        Row: {
          agreement_id: string
          created_at: string
          created_by: string | null
          id: string
          org_id: string
          reason: string | null
          snapshot: Json
          term_end: string | null
          term_months: number
          term_start: string | null
          valid_until: string | null
          version_no: number
        }
        Insert: {
          agreement_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          org_id: string
          reason?: string | null
          snapshot?: Json
          term_end?: string | null
          term_months?: number
          term_start?: string | null
          valid_until?: string | null
          version_no: number
        }
        Update: {
          agreement_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          org_id?: string
          reason?: string | null
          snapshot?: Json
          term_end?: string | null
          term_months?: number
          term_start?: string | null
          valid_until?: string | null
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "agreement_versions_agreement_id_org_id_fkey"
            columns: ["agreement_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "agreement_versions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      agreements: {
        Row: {
          created_at: string
          id: string
          number: string | null
          org_id: string
          renews_agreement_id: string | null
          site_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          number?: string | null
          org_id: string
          renews_agreement_id?: string | null
          site_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          number?: string | null
          org_id?: string
          renews_agreement_id?: string | null
          site_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agreements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreements_renews_agreement_fkey"
            columns: ["renews_agreement_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "agreements_site_id_org_id_fkey"
            columns: ["site_id", "org_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      asset_type_tasks: {
        Row: {
          asset_type_id: string
          created_at: string
          description: string
          id: string
          org_id: string
          position: number
          visit_months: number[] | null
        }
        Insert: {
          asset_type_id: string
          created_at?: string
          description: string
          id?: string
          org_id: string
          position?: number
          visit_months?: number[] | null
        }
        Update: {
          asset_type_id?: string
          created_at?: string
          description?: string
          id?: string
          org_id?: string
          position?: number
          visit_months?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_type_tasks_asset_type_id_org_id_fkey"
            columns: ["asset_type_id", "org_id"]
            isOneToOne: false
            referencedRelation: "asset_types"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "asset_type_tasks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_types: {
        Row: {
          code: string
          created_at: string
          default_visit_months: number[]
          id: string
          name: string
          org_id: string
          pack: string | null
          synonyms: string[]
        }
        Insert: {
          code: string
          created_at?: string
          default_visit_months?: number[]
          id?: string
          name: string
          org_id: string
          pack?: string | null
          synonyms?: string[]
        }
        Update: {
          code?: string
          created_at?: string
          default_visit_months?: number[]
          id?: string
          name?: string
          org_id?: string
          pack?: string | null
          synonyms?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "asset_types_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          asset_type_id: string
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          id: string
          location: string | null
          org_id: string
          replaced_by_asset_id: string | null
          site_id: string
          source: string
          type_model: string | null
          unit_no: string | null
        }
        Insert: {
          asset_type_id: string
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          location?: string | null
          org_id: string
          replaced_by_asset_id?: string | null
          site_id: string
          source?: string
          type_model?: string | null
          unit_no?: string | null
        }
        Update: {
          asset_type_id?: string
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          location?: string | null
          org_id?: string
          replaced_by_asset_id?: string | null
          site_id?: string
          source?: string
          type_model?: string | null
          unit_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_asset_type_id_org_id_fkey"
            columns: ["asset_type_id", "org_id"]
            isOneToOne: false
            referencedRelation: "asset_types"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "assets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_replaced_by_same_site"
            columns: ["replaced_by_asset_id", "site_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "assets_site_id_org_id_fkey"
            columns: ["site_id", "org_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      contacts: {
        Row: {
          created_at: string
          customer_id: string
          email: string | null
          id: string
          name: string
          org_id: string
          phone: string | null
        }
        Insert: {
          created_at?: string
          customer_id: string
          email?: string | null
          id?: string
          name: string
          org_id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          email?: string | null
          id?: string
          name?: string
          org_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_customer_id_org_id_fkey"
            columns: ["customer_id", "org_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "contacts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_signature_requests: {
        Row: {
          completed_at: string | null
          contract_id: string
          created_at: string
          created_by: string | null
          document_sha256: string | null
          id: string
          org_id: string
          provider: string
          provider_submission_id: string | null
          status: string
        }
        Insert: {
          completed_at?: string | null
          contract_id: string
          created_at?: string
          created_by?: string | null
          document_sha256?: string | null
          id?: string
          org_id: string
          provider?: string
          provider_submission_id?: string | null
          status?: string
        }
        Update: {
          completed_at?: string | null
          contract_id?: string
          created_at?: string
          created_by?: string | null
          document_sha256?: string | null
          id?: string
          org_id?: string
          provider?: string
          provider_submission_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_signature_requests_contract_id_org_id_fkey"
            columns: ["contract_id", "org_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "contract_signature_requests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_signed_documents: {
        Row: {
          content: string
          kind: string
          org_id: string
          request_id: string
          sha256: string
          size_bytes: number
          stored_at: string
        }
        Insert: {
          content: string
          kind: string
          org_id: string
          request_id: string
          sha256: string
          size_bytes: number
          stored_at?: string
        }
        Update: {
          content?: string
          kind?: string
          org_id?: string
          request_id?: string
          sha256?: string
          size_bytes?: number
          stored_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_signed_documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_signed_documents_request_id_org_id_fkey"
            columns: ["request_id", "org_id"]
            isOneToOne: false
            referencedRelation: "contract_signature_requests"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      contract_signers: {
        Row: {
          email: string
          embed_sealed: string | null
          link_sealed: string | null
          name: string
          org_id: string
          provider_submitter_id: string | null
          request_id: string
          role: string
          signed_at: string | null
          signed_ip: string | null
          signed_ua: string | null
          token_hash: string | null
        }
        Insert: {
          email: string
          embed_sealed?: string | null
          link_sealed?: string | null
          name: string
          org_id: string
          provider_submitter_id?: string | null
          request_id: string
          role: string
          signed_at?: string | null
          signed_ip?: string | null
          signed_ua?: string | null
          token_hash?: string | null
        }
        Update: {
          email?: string
          embed_sealed?: string | null
          link_sealed?: string | null
          name?: string
          org_id?: string
          provider_submitter_id?: string | null
          request_id?: string
          role?: string
          signed_at?: string | null
          signed_ip?: string | null
          signed_ua?: string | null
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_signers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_signers_request_id_org_id_fkey"
            columns: ["request_id", "org_id"]
            isOneToOne: false
            referencedRelation: "contract_signature_requests"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      contracts: {
        Row: {
          agreement_version_id: string
          created_at: string
          id: string
          org_id: string
          template_version_id: string
          parties: Json
          status: string
        }
        Insert: {
          agreement_version_id: string
          created_at?: string
          id?: string
          org_id: string
          template_version_id?: string
          parties?: Json
          status?: string
        }
        Update: {
          agreement_version_id?: string
          created_at?: string
          id?: string
          org_id?: string
          template_version_id?: string
          parties?: Json
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_agreement_version_id_org_id_fkey"
            columns: ["agreement_version_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreement_versions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "contracts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          billing_contact_id: string | null
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          id: string
          name: string
          org_id: string
        }
        Insert: {
          billing_contact_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          name: string
          org_id: string
        }
        Update: {
          billing_contact_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          name?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_billing_contact_fkey"
            columns: ["billing_contact_id", "id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "customer_id"]
          },
          {
            foreignKeyName: "customers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      document_template_versions: {
        Row: {
          body: Json
          created_at: string
          id: string
          org_id: string | null
          template_id: string
          version_no: number
        }
        Insert: {
          body: Json
          created_at?: string
          id?: string
          org_id?: string | null
          template_id: string
          version_no: number
        }
        Update: {
          body?: Json
          created_at?: string
          id?: string
          org_id?: string | null
          template_id?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_template_versions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      document_templates: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          kind: string
          org_id: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind: string
          org_id?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          org_id?: string | null
        }
        Relationships: []
      }
      events: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          n8n_execution_id: string | null
          org_id: string
          payload: Json
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          n8n_execution_id?: string | null
          org_id: string
          payload?: Json
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          n8n_execution_id?: string | null
          org_id?: string
          payload?: Json
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_jobs: {
        Row: {
          committed_at: string | null
          committed_by: string | null
          committed_count: number | null
          content_type: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          extract_cursor: number | null
          extract_started_at: string | null
          extract_total: number | null
          extracted_at: string | null
          id: string
          org_id: string
          original_name: string
          read_at: string | null
          read_error: string | null
          row_count: number | null
          site_id: string
          size_bytes: number
          status: string
          table_count: number | null
          updated_at: string
        }
        Insert: {
          committed_at?: string | null
          committed_by?: string | null
          committed_count?: number | null
          content_type: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          extract_cursor?: number | null
          extract_started_at?: string | null
          extract_total?: number | null
          extracted_at?: string | null
          id?: string
          org_id: string
          original_name: string
          read_at?: string | null
          read_error?: string | null
          row_count?: number | null
          site_id: string
          size_bytes: number
          status?: string
          table_count?: number | null
          updated_at?: string
        }
        Update: {
          committed_at?: string | null
          committed_by?: string | null
          committed_count?: number | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          extract_cursor?: number | null
          extract_started_at?: string | null
          extract_total?: number | null
          extracted_at?: string | null
          id?: string
          org_id?: string
          original_name?: string
          read_at?: string | null
          read_error?: string | null
          row_count?: number | null
          site_id?: string
          size_bytes?: number
          status?: string
          table_count?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_jobs_site_id_org_id_fkey"
            columns: ["site_id", "org_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      import_rows: {
        Row: {
          asset_id: string | null
          asset_type_id: string | null
          asset_type_raw: string | null
          confidence: string
          id: string
          job_id: string
          location: string | null
          org_id: string
          position: number
          skipped: boolean
          source_ref: string | null
          type_model: string | null
          unit_no: string | null
        }
        Insert: {
          asset_id?: string | null
          asset_type_id?: string | null
          asset_type_raw?: string | null
          confidence: string
          id?: string
          job_id: string
          location?: string | null
          org_id: string
          position: number
          skipped?: boolean
          source_ref?: string | null
          type_model?: string | null
          unit_no?: string | null
        }
        Update: {
          asset_id?: string | null
          asset_type_id?: string | null
          asset_type_raw?: string | null
          confidence?: string
          id?: string
          job_id?: string
          location?: string | null
          org_id?: string
          position?: number
          skipped?: boolean
          source_ref?: string | null
          type_model?: string | null
          unit_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_asset_fkey"
            columns: ["asset_id", "org_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "import_rows_asset_type_id_org_id_fkey"
            columns: ["asset_type_id", "org_id"]
            isOneToOne: false
            referencedRelation: "asset_types"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "import_rows_job_id_org_id_fkey"
            columns: ["job_id", "org_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "import_rows_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          role: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          org_id: string
          role: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          id: string
          org_id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          org_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          agreement_id: string | null
          claimed_at: string
          created_at: string
          error: string | null
          event_id: string | null
          id: string
          idempotency_key: string
          kind: string
          org_id: string
          provider_message_id: string | null
          recipients: string[]
          sent_at: string | null
          skip_reason: string | null
          status: string
        }
        Insert: {
          agreement_id?: string | null
          claimed_at?: string
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          idempotency_key: string
          kind: string
          org_id: string
          provider_message_id?: string | null
          recipients?: string[]
          sent_at?: string | null
          skip_reason?: string | null
          status?: string
        }
        Update: {
          agreement_id?: string | null
          claimed_at?: string
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          idempotency_key?: string
          kind?: string
          org_id?: string
          provider_message_id?: string | null
          recipients?: string[]
          sent_at?: string | null
          skip_reason?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_agreement_id_org_id_fkey"
            columns: ["agreement_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreements"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "notifications_event_id_org_id_fkey"
            columns: ["event_id", "org_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "notifications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      org_billing: {
        Row: {
          created_at: string
          org_id: string
          other_trade: boolean
          plan: string
          seats: number
          stripe_customer_id: string
          stripe_subscription_id: string
          trades: string[]
        }
        Insert: {
          created_at?: string
          org_id: string
          other_trade: boolean
          plan: string
          seats: number
          stripe_customer_id: string
          stripe_subscription_id: string
          trades: string[]
        }
        Update: {
          created_at?: string
          org_id?: string
          other_trade?: boolean
          plan?: string
          seats?: number
          stripe_customer_id?: string
          stripe_subscription_id?: string
          trades?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "org_billing_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      org_settings: {
        Row: {
          accent_color: string | null
          address: string | null
          cancellation_notice_days: number | null
          company_confirmed_at: string | null
          cpi_cap_pct: number
          cpi_renegotiation_threshold_pct: number
          default_term_months: number
          governing_province: string | null
          legal_name: string
          logo_path: string | null
          org_id: string
          payment_days: number | null
          phone: string | null
          reply_to_email: string | null
          proposal_validity_days: number
          item_plural: string
          item_singular: string
          renewal_cpi_as_of: string | null
          renewal_cpi_pct: number | null
          renewal_notice_days: number
          repair_discount_pct: number
          setup_completed_at: string | null
          tax_note: string | null
          trade_context: string | null
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          address?: string | null
          cancellation_notice_days?: number | null
          company_confirmed_at?: string | null
          cpi_cap_pct?: number
          cpi_renegotiation_threshold_pct?: number
          default_term_months?: number
          governing_province?: string | null
          legal_name: string
          logo_path?: string | null
          org_id: string
          payment_days?: number | null
          phone?: string | null
          reply_to_email?: string | null
          proposal_validity_days?: number
          item_plural?: string
          item_singular?: string
          renewal_cpi_as_of?: string | null
          renewal_cpi_pct?: number | null
          renewal_notice_days?: number
          repair_discount_pct?: number
          setup_completed_at?: string | null
          tax_note?: string | null
          trade_context?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          address?: string | null
          cancellation_notice_days?: number | null
          company_confirmed_at?: string | null
          cpi_cap_pct?: number
          cpi_renegotiation_threshold_pct?: number
          default_term_months?: number
          governing_province?: string | null
          legal_name?: string
          logo_path?: string | null
          org_id?: string
          payment_days?: number | null
          phone?: string | null
          reply_to_email?: string | null
          proposal_validity_days?: number
          item_plural?: string
          item_singular?: string
          renewal_cpi_as_of?: string | null
          renewal_cpi_pct?: number | null
          renewal_notice_days?: number
          repair_discount_pct?: number
          setup_completed_at?: string | null
          tax_note?: string | null
          trade_context?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      orgs: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      outbox: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          dispatched_at: string | null
          event_id: string
          id: string
          last_error: string | null
          org_id: string
          request_id: number | null
          sent_at: string | null
          status: string
        }
        Insert: {
          attempts?: number
          available_at?: string
          created_at?: string
          dispatched_at?: string | null
          event_id: string
          id?: string
          last_error?: string | null
          org_id: string
          request_id?: number | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          dispatched_at?: string | null
          event_id?: string
          id?: string
          last_error?: string | null
          org_id?: string
          request_id?: number | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "outbox_event_id_org_id_fkey"
            columns: ["event_id", "org_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "outbox_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_links: {
        Row: {
          agreement_version_id: string
          created_at: string
          first_viewed_at: string | null
          id: string
          org_id: string
          revoked_at: string | null
          token_hash: string
          token_sealed: string | null
        }
        Insert: {
          agreement_version_id: string
          created_at?: string
          first_viewed_at?: string | null
          id?: string
          org_id: string
          revoked_at?: string | null
          token_hash: string
          token_sealed?: string | null
        }
        Update: {
          agreement_version_id?: string
          created_at?: string
          first_viewed_at?: string | null
          id?: string
          org_id?: string
          revoked_at?: string | null
          token_hash?: string
          token_sealed?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_links_agreement_version_id_org_id_fkey"
            columns: ["agreement_version_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreement_versions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "portal_links_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      service_line_asset_types: {
        Row: {
          asset_type_id: string
          org_id: string
          service_line_id: string
        }
        Insert: {
          asset_type_id: string
          org_id: string
          service_line_id: string
        }
        Update: {
          asset_type_id?: string
          org_id?: string
          service_line_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_line_asset_types_asset_type_id_org_id_fkey"
            columns: ["asset_type_id", "org_id"]
            isOneToOne: false
            referencedRelation: "asset_types"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "service_line_asset_types_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_line_asset_types_service_line_id_org_id_fkey"
            columns: ["service_line_id", "org_id"]
            isOneToOne: false
            referencedRelation: "service_lines"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      service_lines: {
        Row: {
          agreement_version_id: string
          cost_per_visit_cents: number
          created_at: string
          description: string
          id: string
          org_id: string
          position: number
          visit_months: number[]
          visits_per_year: number
        }
        Insert: {
          agreement_version_id: string
          cost_per_visit_cents: number
          created_at?: string
          description: string
          id?: string
          org_id: string
          position?: number
          visit_months: number[]
          visits_per_year: number
        }
        Update: {
          agreement_version_id?: string
          cost_per_visit_cents?: number
          created_at?: string
          description?: string
          id?: string
          org_id?: string
          position?: number
          visit_months?: number[]
          visits_per_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_lines_agreement_version_id_org_id_fkey"
            columns: ["agreement_version_id", "org_id"]
            isOneToOne: false
            referencedRelation: "agreement_versions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "service_lines_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          address: string | null
          approver_contact_id: string | null
          created_at: string
          customer_id: string
          deactivated_at: string | null
          deactivated_by: string | null
          id: string
          name: string
          org_id: string
          site_contact_id: string | null
        }
        Insert: {
          address?: string | null
          approver_contact_id?: string | null
          created_at?: string
          customer_id: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          name: string
          org_id: string
          site_contact_id?: string | null
        }
        Update: {
          address?: string | null
          approver_contact_id?: string | null
          created_at?: string
          customer_id?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          name?: string
          org_id?: string
          site_contact_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sites_approver_contact_fkey"
            columns: ["approver_contact_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "customer_id"]
          },
          {
            foreignKeyName: "sites_customer_id_org_id_fkey"
            columns: ["customer_id", "org_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "sites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_site_contact_id_customer_id_fkey"
            columns: ["site_contact_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
    }
    Views: {
      import_row_counts: {
        Row: {
          job_id: string | null
          org_id: string | null
          rows: number | null
          unmatched: number | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_job_id_org_id_fkey"
            columns: ["job_id", "org_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "import_rows_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_catalog_draft: { Args: { p_org_id: string; p_trade: string; p_types: Json }; Returns: number }
      accept_invitations: { Args: never; Returns: number }
      apply_agreement_transition: {
        Args: {
          p_agreement_id: string
          p_event_type: string
          p_expected_status: string
          p_payload: Json
          p_to_status: string
        }
        Returns: string
      }
      apply_contract_transition: {
        Args: {
          p_contract_id: string
          p_event_type: string
          p_expected_status: string
          p_payload: Json
          p_to_status: string
        }
        Returns: string
      }
      automation_claim: {
        Args: { p_body: string; p_signature: string; p_timestamp: string }
        Returns: Json
      }
      automation_complete: {
        Args: {
          p_body: string
          p_results: Json
          p_signature: string
          p_timestamp: string
        }
        Returns: undefined
      }
      begin_signature_request: {
        Args: {
          p_contract_id: string
          p_contractor_name: string
          p_customer_token_hash: string
        }
        Returns: string
      }
      commit_import: { Args: { p_job_id: string }; Returns: number }
      complete_signature_request: {
        Args: {
          p_customer_link_sealed: string
          p_document_sha256: string
          p_request_id: string
          p_signers: Json
          p_submission_id: string
        }
        Returns: undefined
      }
      contract_signer: { Args: { p_site_id: string }; Returns: Json }
      contractor_signing_source: {
        Args: { p_contract_id: string }
        Returns: string
      }
      create_agreement: { Args: { p_site_id: string; p_template_version_id?: string }; Returns: string }
      create_contract: { Args: { p_agreement_id: string }; Returns: string }
      create_task_library_type: { Args: { p_name: string; p_org_id: string }; Returns: string }
      rename_task_library_type: { Args: { p_name: string; p_type_code: string }; Returns: undefined }
      remove_task_library_type: { Args: { p_type_code: string }; Returns: undefined }
      reset_task_library_type: { Args: { p_type_code: string }; Returns: undefined }
      create_invitation: { Args: { p_email: string; p_role: string }; Returns: string }
      customer_signing_link: {
        Args: { p_contract_id: string }
        Returns: string
      }
      fail_signature_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      list_invitations: {
        Args: never
        Returns: {
          created_at: string
          email: string
          expires_at: string
          id: string
          role: string
        }[]
      }
      checkout_workspace_status: { Args: { p_session_id: string }; Returns: string }
      email_has_workspace: { Args: { p_email: string }; Returns: boolean }
      company_has_workspace: { Args: { p_name: string }; Returns: boolean }
      agreement_recipient: { Args: { p_agreement_id: string }; Returns: string | null }
      set_agreement_recipient: { Args: { p_agreement_id: string; p_email: string }; Returns: boolean }
      my_workspace_state: { Args: never; Returns: string }
      my_org_frozen: { Args: never; Returns: boolean }
      list_members: {
        Args: never
        Returns: {
          email: string
          joined_at: string
          role: string
          user_id: string
        }[]
      }
      portal_decide: {
        Args: {
          p_event_type: string
          p_payload: Json
          p_to_status: string
          p_token_hash: string
        }
        Returns: string
      }
      portal_record_view: { Args: { p_token_hash: string }; Returns: undefined }
      portal_view: { Args: { p_token_hash: string }; Returns: Json }
      record_type_alias: { Args: { p_alias: string; p_type_id: string }; Returns: undefined }
      shared_type_aliases: { Args: never; Returns: { alias: string; type_code: string }[] }
      record_extraction_chunk: {
        Args: {
          p_expected_cursor: number
          p_input_tokens?: number
          p_job_id: string
          p_output_tokens?: number
          p_rows: Json
          p_total: number
        }
        Returns: number
      }
      reissue_portal_link:
        | {
            Args: { p_agreement_id: string; p_token_hash: string }
            Returns: string
          }
        | {
            Args: {
              p_agreement_id: string
              p_token_hash: string
              p_token_sealed: string
            }
            Returns: string
          }
      archive_agreement_template: { Args: { p_template_id: string }; Returns: undefined }
      remove_member: { Args: { p_user_id: string }; Returns: undefined }
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined }
      report_aging: {
        Args: { p_from: string; p_to: string }
        Returns: {
          agreement_id: string | null
          customer_name: string | null
          days: number | null
          kind: string
          number: string | null
          site_name: string | null
          stage: string | null
          status: string | null
        }[]
      }
      report_funnel: {
        Args: { p_from: string; p_to: string }
        Returns: { n: number; ord: number; stage: string; value_cents: number | null }[]
      }
      report_headline: {
        Args: { p_from: string; p_to: string }
        Returns: {
          accepted_n: number
          avg_days_to_sign: number | null
          expired_n: number
          pipeline_cents: number
          recurring_cents: number
          refused_n: number
          signed_n: number
        }[]
      }
      report_losses: {
        Args: { p_from: string; p_to: string }
        Returns: {
          agreement_id: string
          customer_name: string
          number: string | null
          occurred: string
          outcome: string
          reason: string | null
          site_name: string
          value_cents: number | null
        }[]
      }
      report_renewals: {
        Args: never
        Returns: {
          agreement_id: string
          bucket: number
          customer_name: string
          days_left: number
          kind: string
          number: string | null
          site_name: string
          term_end: string
          value_cents: number | null
        }[]
      }
      report_revenue_by_customer: {
        Args: never
        Returns: { agreements: number; customer_id: string; customer_name: string; value_cents: number }[]
      }
      report_revenue_by_type: { Args: never; Returns: { type_name: string; value_cents: number }[] }
      save_agreement_template: {
        Args: { p_body: Json; p_template_id: string | null }
        Returns: { template_id: string; version_no: number }[]
      }
      save_agreement_term: {
        Args: {
          p_agreement_id: string
          p_term_months: number
          p_term_start: string
        }
        Returns: string
      }
      save_contract_template: {
        Args: { p_body: Json }
        Returns: { template_id: string; version_no: number }[]
      }
      save_service_line: {
        Args: {
          p_agreement_id: string
          p_asset_type_ids: string[]
          p_cost_per_visit_cents: number
          p_description: string
          p_line_id: string
          p_visit_months: number[]
        }
        Returns: string
      }
      save_task_library_type: {
        Args: {
          p_default_months: number[]
          p_tasks: Json
          p_type_code: string
        }
        Returns: undefined
      }
      save_version_note: {
        Args: { p_agreement_id: string; p_note: string }
        Returns: undefined
      }
      search_agreements: {
        Args: {
          p_expiring_from: string | null
          p_expiring_to: string | null
          p_limit: number
          p_offset: number
          p_query: string
          p_site_id: string | null
          p_status: string | null
        }
        Returns: {
          annual_cents: number | null
          contract_status: string | null
          customer: string
          id: string
          number: string | null
          site: string
          status: string
          term_end: string | null
          updated_at: string
          version_no: number
        }[]
      }
      find_customer_by_name: {
        Args: { p_name: string }
        Returns: { id: string; name: string }[]
      }
      search_customers: {
        Args: { p_limit: number; p_offset: number; p_query: string }
        Returns: {
          agreement_count: number
          annual_cents: number
          id: string
          name: string
          primary_contact: string | null
          primary_email: string | null
          primary_phone: string | null
          site_count: number
        }[]
      }
      search_records: {
        Args: { p_limit: number; p_query: string }
        Returns: {
          address: string
          customer_name: string
          id: string
          kind: string
          site_id: string
          site_name: string
          title: string
          type_name: string
        }[]
      }
      search_technical_reports: {
        Args: { p_limit: number; p_offset: number; p_query: string; p_status: string | null }
        Returns: {
          author_name: string
          client_name: string
          id: string
          kind: string
          number: number
          site_address: string | null
          status: string
          unit_count: number
          version: number
          work_date: string
        }[]
      }
      send_agreement:
        | {
            Args: {
              p_agreement_id: string
              p_event_type: string
              p_payload: Json
              p_token_hash: string
            }
            Returns: string
          }
        | {
            Args: {
              p_agreement_id: string
              p_event_type: string
              p_payload: Json
              p_token_hash: string
              p_token_sealed: string
            }
            Returns: string
          }
      set_asset_active: {
        Args: { p_active: boolean; p_asset_id: string; p_replaced_by?: string }
        Returns: undefined
      }
      set_customer_active: {
        Args: { p_active: boolean; p_customer_id: string }
        Returns: string[]
      }
      import_allowance: { Args: { p_job_id: string }; Returns: Json }
      org_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      set_member_role: { Args: { p_role: string; p_user_id: string }; Returns: undefined }
      set_org_plan: { Args: { p_plan: string; p_seats: number }; Returns: undefined }
      set_site_active: {
        Args: { p_active: boolean; p_site_id: string }
        Returns: string[]
      }
      signature_view: { Args: { p_token_hash: string }; Returns: Json }
      agreement_service_scope: { Args: { p_agreement_id: string }; Returns: Json }
      signature_webhook: { Args: { p_body: string; p_documents?: Json; p_signature: string }; Returns: Json }
      set_agreement_template: { Args: { p_agreement_id: string; p_template_version_id: string }; Returns: undefined }
      set_scope_exclusion: { Args: { p_asset_id: string; p_excluded: boolean; p_version_id: string }; Returns: undefined }
      site_service_scope: { Args: { p_site_id: string }; Returns: Json }
      stripe_receive_event: { Args: { p_body: string; p_signature: string }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
