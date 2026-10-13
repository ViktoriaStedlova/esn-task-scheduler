export type Role = "organizer" | "volunteer";
export type PaletteColor =
  | "blue"
  | "green"
  | "amber"
  | "red"
  | "purple"
  | "pink"
  | "teal"
  | "orange"
  | "indigo"
  | "slate";
/** A palette name, or any custom color as a `#rrggbb` hex string. */
export type CategoryColor = PaletteColor | `#${string}`;

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          nickname: string | null;
          email: string | null;
          is_placeholder: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          email?: string | null;
          full_name?: string;
          nickname?: string | null;
          is_placeholder?: boolean;
          created_at?: string;
        };
        Update: Partial<{
          id: string;
          full_name: string;
          nickname: string | null;
          email: string | null;
          is_placeholder: boolean;
          created_at: string;
        }>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          name: string;
          start_date: string;
          end_date: string;
          location: string | null;
          access_code: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          start_date: string;
          end_date: string;
          location?: string | null;
          access_code: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<{
          id: string;
          name: string;
          start_date: string;
          end_date: string;
          location: string | null;
          access_code: string;
          created_by: string | null;
          created_at: string;
        }>;
        Relationships: [];
      };
      event_memberships: {
        Row: {
          id: string;
          event_id: string;
          profile_id: string;
          role: Role;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          profile_id: string;
          role?: Role;
          created_at?: string;
        };
        Update: Partial<{
          id: string;
          event_id: string;
          profile_id: string;
          role: Role;
          created_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: "event_memberships_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_memberships_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      tasks: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          location: string | null;
          start_time: string;
          end_time: string;
          category_id: string | null;
          created_by: string | null;
          main_responsible_id: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          title: string;
          description?: string | null;
          location?: string | null;
          start_time: string;
          end_time: string;
          category_id?: string | null;
          created_by?: string | null;
          main_responsible_id?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<{
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          location: string | null;
          start_time: string;
          end_time: string;
          category_id: string | null;
          created_by: string | null;
          main_responsible_id: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: "tasks_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "task_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_main_responsible_id_fkey";
            columns: ["main_responsible_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      task_assignees: {
        Row: {
          task_id: string;
          profile_id: string;
        };
        Insert: {
          task_id: string;
          profile_id: string;
        };
        Update: Partial<{
          task_id: string;
          profile_id: string;
        }>;
        Relationships: [
          {
            foreignKeyName: "task_assignees_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_assignees_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      task_categories: {
        Row: {
          id: string;
          event_id: string;
          name: string;
          color: CategoryColor;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          name: string;
          color?: CategoryColor;
          created_at?: string;
        };
        Update: Partial<{
          id: string;
          event_id: string;
          name: string;
          color: CategoryColor;
          created_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: "task_categories_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          }
        ];
      };
      task_templates: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          location: string | null;
          category_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          title: string;
          description?: string | null;
          location?: string | null;
          category_id?: string | null;
          created_at?: string;
        };
        Update: Partial<{
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          location: string | null;
          category_id: string | null;
          created_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: "task_templates_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_templates_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "task_categories";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      join_event_by_access_code: {
        Args: { p_access_code: string };
        Returns: string;
      };
      is_event_organizer: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      is_event_member: {
        Args: { p_event_id: string };
        Returns: boolean;
      };
      claim_placeholder_member: {
        Args: {
          p_event_id: string;
          p_placeholder_id: string;
          p_target_profile_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];
export type EventMembership = Database["public"]["Tables"]["event_memberships"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskAssignee = Database["public"]["Tables"]["task_assignees"]["Row"];
/** A task with its assignee profile ids resolved (not a raw DB row). */
export type TaskWithAssignees = Task & { assigneeIds: string[] };
export type TaskCategory = Database["public"]["Tables"]["task_categories"]["Row"];
export type TaskTemplate = Database["public"]["Tables"]["task_templates"]["Row"];
