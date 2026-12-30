export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      activity_events: {
        Row: {
          actor_id: string;
          created_at: string;
          expense_id: string | null;
          group_id: string | null;
          id: number;
          metadata: NonNullable<Json>;
          settlement_id: string | null;
          type: Database["public"]["Enums"]["activity_type"];
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          created_at?: string;
          expense_id?: string | null;
          group_id?: string | null;
          id?: never;
          metadata?: NonNullable<Json>;
          settlement_id?: string | null;
          type: Database["public"]["Enums"]["activity_type"];
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          expense_id?: string | null;
          group_id?: string | null;
          id?: never;
          metadata?: NonNullable<Json>;
          settlement_id?: string | null;
          type?: Database["public"]["Enums"]["activity_type"];
        };
        Relationships: [
          {
            foreignKeyName: "activity_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_settlement_id_fkey";
            columns: ["settlement_id"];
            isOneToOne: false;
            referencedRelation: "settlements";
            referencedColumns: ["id"];
          }
        ];
      };
      categories: {
        Row: {
          icon: string | null;
          id: number;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          icon?: string | null;
          id?: number;
          name: string;
          sort?: number;
        };
        Update: {
          icon?: string | null;
          id?: number;
          name?: string;
          sort?: number;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          expense_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          expense_id: string;
          id?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          expense_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_deleted_by_fkey";
            columns: ["deleted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          }
        ];
      };
      currencies: {
        Row: {
          code: string;
          minor_unit: number;
          name: string;
          symbol: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          minor_unit: number;
          name: string;
          symbol: string;
        };
        Update: {
          code?: string;
          minor_unit?: number;
          name?: string;
          symbol?: string;
        };
        Relationships: [];
      };
      expense_participants: {
        Row: {
          expense_id: string;
          owed_share_minor: number;
          paid_share_minor: number;
          split_value: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          expense_id: string;
          owed_share_minor?: number;
          paid_share_minor?: number;
          split_value?: number | null;
          user_id: string;
        };
        Update: {
          expense_id?: string;
          owed_share_minor?: number;
          paid_share_minor?: number;
          split_value?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expense_participants_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_participants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      expenses: {
        Row: {
          category_id: number | null;
          client_request_id: string;
          cost_minor: number;
          created_at: string;
          created_by: string;
          currency_code: string;
          deleted_at: string | null;
          deleted_by: string | null;
          description: string;
          details: string | null;
          expense_date: string;
          group_id: string | null;
          id: string;
          split_method: Database["public"]["Enums"]["split_method"];
          updated_at: string;
          updated_by: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          category_id?: number | null;
          client_request_id: string;
          cost_minor: number;
          created_at?: string;
          created_by: string;
          currency_code?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description: string;
          details?: string | null;
          expense_date?: string;
          group_id?: string | null;
          id?: string;
          split_method: Database["public"]["Enums"]["split_method"];
          updated_at?: string;
          updated_by: string;
          version?: number;
        };
        Update: {
          category_id?: number | null;
          client_request_id?: string;
          cost_minor?: number;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          description?: string;
          details?: string | null;
          expense_date?: string;
          group_id?: string | null;
          id?: string;
          split_method?: Database["public"]["Enums"]["split_method"];
          updated_at?: string;
          updated_by?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "expenses_deleted_by_fkey";
            columns: ["deleted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          id: string;
          user_a: string;
          user_b: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          user_a: string;
          user_b: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_user_a_fkey";
            columns: ["user_a"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_user_b_fkey";
            columns: ["user_b"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      group_invites: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string;
          email: string | null;
          expires_at: string;
          group_id: string;
          id: string;
          revoked_at: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by: string;
          email?: string | null;
          expires_at: string;
          group_id: string;
          id?: string;
          revoked_at?: string | null;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string;
          email?: string | null;
          expires_at?: string;
          group_id?: string;
          id?: string;
          revoked_at?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_invites_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_invites_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_invites_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          }
        ];
      };
      group_members: {
        Row: {
          added_by: string;
          group_id: string;
          joined_at: string;
          left_at: string | null;
          removed_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_by: string;
          group_id: string;
          joined_at?: string;
          left_at?: string | null;
          removed_by?: string | null;
          user_id: string;
        };
        Update: {
          added_by?: string;
          group_id?: string;
          joined_at?: string;
          left_at?: string | null;
          removed_by?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_removed_by_fkey";
            columns: ["removed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      groups: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string;
          default_currency: string;
          group_type: Database["public"]["Enums"]["group_type"];
          id: string;
          name: string;
          simplify_by_default: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by: string;
          default_currency?: string;
          group_type?: Database["public"]["Enums"]["group_type"];
          id?: string;
          name: string;
          simplify_by_default?: boolean;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string;
          default_currency?: string;
          group_type?: Database["public"]["Enums"]["group_type"];
          id?: string;
          name?: string;
          simplify_by_default?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "groups_default_currency_fkey";
            columns: ["default_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          }
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          default_currency: string;
          deleted_at: string | null;
          display_name: string;
          id: string;
          locale: string;
          payment_qr_path: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          default_currency?: string;
          deleted_at?: string | null;
          display_name: string;
          id: string;
          locale?: string;
          payment_qr_path?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          default_currency?: string;
          deleted_at?: string | null;
          display_name?: string;
          id?: string;
          locale?: string;
          payment_qr_path?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_default_currency_fkey";
            columns: ["default_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          }
        ];
      };
      settlements: {
        Row: {
          amount_minor: number;
          created_at: string;
          created_by: string;
          currency_code: string;
          deleted_at: string | null;
          deleted_by: string | null;
          from_user_id: string;
          group_id: string | null;
          id: string;
          note: string | null;
          settlement_date: string;
          to_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          created_at?: string;
          created_by: string;
          currency_code?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          from_user_id: string;
          group_id?: string | null;
          id?: string;
          note?: string | null;
          settlement_date?: string;
          to_user_id: string;
        };
        Update: {
          amount_minor?: number;
          created_at?: string;
          created_by?: string;
          currency_code?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          from_user_id?: string;
          group_id?: string | null;
          id?: string;
          note?: string | null;
          settlement_date?: string;
          to_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "settlements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_currency_code_fkey";
            columns: ["currency_code"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "settlements_deleted_by_fkey";
            columns: ["deleted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_from_user_id_fkey";
            columns: ["from_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_to_user_id_fkey";
            columns: ["to_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_group_invite: { Args: { p_token: string }; Returns: Json };
      account_closure_status: { Args: Record<PropertyKey, never>; Returns: Json };
      activity_json: { Args: { p_event_id: number }; Returns: Json };
      add_comment: { Args: { p_body: string; p_expense_id: string }; Returns: Json };
      add_friend: { Args: { p_email: string }; Returns: Json };
      add_group_member: { Args: { p_email: string; p_group_id: string }; Returns: Json };
      app_error: {
        Args: { p_code: string; p_details?: Json; p_message: string };
        Returns: undefined;
      };
      archive_group: { Args: { p_group_id: string }; Returns: Json };
      can_read_activity_event: { Args: { p_event: number; p_user: string }; Returns: boolean };
      can_read_expense: { Args: { p_expense: string; p_user: string }; Returns: boolean };
      can_read_settlement: { Args: { p_settlement: string; p_user: string }; Returns: boolean };
      clear_payment_qr: { Args: Record<PropertyKey, never>; Returns: string };
      close_account: { Args: Record<PropertyKey, never>; Returns: Json };
      compute_expense_shares: {
        Args: {
          p_cost: number;
          p_method: Database["public"]["Enums"]["split_method"];
          p_participants: Json;
        };
        Returns: {
          owed_share_minor: number;
          paid_share_minor: number;
          split_value: number;
          user_id: string;
        }[];
      };
      create_expense: { Args: { p_expense: Json }; Returns: Json };
      create_group: {
        Args: {
          p_group_type?: Database["public"]["Enums"]["group_type"];
          p_member_emails?: string[];
          p_name: string;
          p_simplify?: boolean;
        };
        Returns: Json;
      };
      create_group_invite: { Args: { p_email?: string; p_group_id: string }; Returns: Json };
      create_settlement: {
        Args: {
          p_amount_minor: number;
          p_from_user_id: string;
          p_group_id?: string;
          p_note?: string;
          p_settlement_date?: string;
          p_to_user_id: string;
        };
        Returns: Json;
      };
      dashboard_counterparty_nets: {
        Args: { p_user: string };
        Returns: {
          net_minor: number;
          other_id: string;
        }[];
      };
      dashboard_totals: {
        Args: { p_user: string };
        Returns: {
          net_minor: number;
          owed_minor: number;
          owing_minor: number;
        }[];
      };
      delete_comment: { Args: { p_comment_id: string }; Returns: Json };
      delete_expense: { Args: { p_expense_id: string; p_version: number }; Returns: Json };
      delete_expenses: { Args: { p_expense_ids: string[] }; Returns: number };
      delete_settlement: { Args: { p_settlement_id: string }; Returns: Json };
      expense_repayments: {
        Args: { p_expense: string };
        Returns: {
          amount_minor: number;
          from_user_id: string;
          to_user_id: string;
        }[];
      };
      expense_summary_json: { Args: { p_expense: string; p_viewer: string }; Returns: Json };
      friend_net: { Args: { p_friend: string; p_viewer: string }; Returns: number };
      get_dashboard: { Args: Record<PropertyKey, never>; Returns: Json };
      get_expense: { Args: { p_expense_id: string }; Returns: Json };
      get_friend: { Args: { p_user_id: string }; Returns: Json };
      get_group: { Args: { p_expense_limit?: number; p_group_id: string }; Returns: Json };
      get_join_preview: { Args: { p_token: string }; Returns: Json };
      get_payment_qr: { Args: { p_user: string }; Returns: string };
      get_settle_options: { Args: { p_friend_id: string }; Returns: Json };
      group_net: {
        Args: { p_group: string };
        Returns: {
          net_minor: number;
          user_id: string;
        }[];
      };
      group_original_debts: {
        Args: { p_group: string };
        Returns: {
          amount_minor: number;
          from_user_id: string;
          to_user_id: string;
        }[];
      };
      group_pairwise_net: {
        Args: { p_group: string };
        Returns: {
          net_minor: number;
          user_a: string;
          user_b: string;
        }[];
      };
      group_simplified_debts: {
        Args: { p_group: string };
        Returns: {
          amount_minor: number;
          from_user_id: string;
          to_user_id: string;
        }[];
      };
      has_open_balance_with: { Args: { p_user: string }; Returns: boolean };
      is_active_user: { Args: { p_user: string }; Returns: boolean };
      is_friend_of: { Args: { p_a: string; p_b: string }; Returns: boolean };
      is_group_member: { Args: { p_group: string; p_user: string }; Returns: boolean };
      is_group_owner: { Args: { p_group: string; p_user: string }; Returns: boolean };
      list_activity: {
        Args: { p_before?: string; p_before_id?: number; p_group_id?: string; p_limit?: number };
        Returns: Json;
      };
      list_expenses: {
        Args: {
          p_before_created_at?: string;
          p_before_date?: string;
          p_friend_id?: string;
          p_group_id?: string;
          p_limit?: number;
        };
        Returns: Json;
      };
      lock_group: { Args: { p_group: string }; Returns: undefined };
      lock_user_pair: { Args: { p_a: string; p_b: string }; Returns: undefined };
      lock_user_pairs: { Args: { p_users: string[] }; Returns: undefined };
      non_group_pair_net: { Args: { p_a: string; p_b: string }; Returns: number };
      remove_friend: { Args: { p_user_id: string }; Returns: Json };
      remove_group_member: { Args: { p_group_id: string; p_user_id: string }; Returns: Json };
      require_auth: { Args: Record<PropertyKey, never>; Returns: string };
      set_payment_qr: { Args: { p_path: string }; Returns: string };
      settlement_json: { Args: { p_settlement: string }; Returns: Json };
      shares_expense_with: { Args: { p_a: string; p_b: string }; Returns: boolean };
      shares_group_with: { Args: { p_a: string; p_b: string }; Returns: boolean };
      update_expense: {
        Args: { p_expense: Json; p_expense_id: string; p_version: number };
        Returns: Json;
      };
      update_group: {
        Args: {
          p_group_id: string;
          p_group_type?: Database["public"]["Enums"]["group_type"];
          p_name?: string;
          p_simplify?: boolean;
        };
        Returns: Json;
      };
      update_profile: { Args: { p_display_name?: string; p_locale?: string }; Returns: Json };
    };
    Enums: {
      activity_type:
        | "group_created"
        | "group_updated"
        | "group_archived"
        | "member_joined"
        | "member_left"
        | "invite_created"
        | "expense_created"
        | "expense_updated"
        | "expense_deleted"
        | "settlement_created"
        | "settlement_deleted"
        | "comment_created"
        | "comment_deleted";
      group_type: "home" | "trip" | "couple" | "other";
      split_method: "equal" | "exact" | "percent" | "shares";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {}
  },
  public: {
    Enums: {
      activity_type: [
        "group_created",
        "group_updated",
        "group_archived",
        "member_joined",
        "member_left",
        "invite_created",
        "expense_created",
        "expense_updated",
        "expense_deleted",
        "settlement_created",
        "settlement_deleted",
        "comment_created",
        "comment_deleted"
      ],
      group_type: ["home", "trip", "couple", "other"],
      split_method: ["equal", "exact", "percent", "shares"]
    }
  }
} as const;
