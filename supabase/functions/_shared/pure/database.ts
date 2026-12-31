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
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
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
      alias_words: {
        Row: {
          kind: string;
          word: string;
        };
        Insert: {
          kind: string;
          word: string;
        };
        Update: {
          kind?: string;
          word?: string;
        };
        Relationships: [];
      };
      analytics_deletions: {
        Row: {
          created_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      banned_phones: {
        Row: {
          created_at: string;
          phone_hash: string;
        };
        Insert: {
          created_at?: string;
          phone_hash: string;
        };
        Update: {
          created_at?: string;
          phone_hash?: string;
        };
        Relationships: [];
      };
      blocks: {
        Row: {
          blocked_alias: string;
          blocked_id: string;
          blocker_id: string;
          created_at: string;
          id: string;
          scope: string;
        };
        Insert: {
          blocked_alias: string;
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
          id?: string;
          scope?: string;
        };
        Update: {
          blocked_alias?: string;
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
          id?: string;
          scope?: string;
        };
        Relationships: [];
      };
      capsule_marks: {
        Row: {
          created_at: string;
          giver_user_id: string;
          history_id: string;
          id: string;
          mark: string;
          receiver_user_id: string;
        };
        Insert: {
          created_at?: string;
          giver_user_id: string;
          history_id: string;
          id?: string;
          mark: string;
          receiver_user_id: string;
        };
        Update: {
          created_at?: string;
          giver_user_id?: string;
          history_id?: string;
          id?: string;
          mark?: string;
          receiver_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'capsule_marks_history_id_fkey';
            columns: ['history_id'];
            isOneToOne: true;
            referencedRelation: 'play_history';
            referencedColumns: ['id'];
          },
        ];
      };
      cards: {
        Row: {
          deck: string;
          forbidden: string[] | null;
          id: string;
          is_active: boolean;
          prompt: string | null;
          source_key: string;
          theme: string | null;
          word: string | null;
        };
        Insert: {
          deck: string;
          forbidden?: string[] | null;
          id?: string;
          is_active?: boolean;
          prompt?: string | null;
          source_key: string;
          theme?: string | null;
          word?: string | null;
        };
        Update: {
          deck?: string;
          forbidden?: string[] | null;
          id?: string;
          is_active?: boolean;
          prompt?: string | null;
          source_key?: string;
          theme?: string | null;
          word?: string | null;
        };
        Relationships: [];
      };
      district_chat_messages: {
        Row: {
          body: string;
          client_id: string | null;
          created_at: string;
          deleted_at: string | null;
          hidden_at: string | null;
          id: string;
          profiled: boolean;
          replied: boolean;
          reply_to_id: string | null;
          room_id: string;
          sender_alias: string;
          sender_look: string | null;
          sender_user_id: string;
          session_id: string;
        };
        Insert: {
          body: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          profiled: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id: string;
          sender_alias: string;
          sender_look?: string | null;
          sender_user_id: string;
          session_id: string;
        };
        Update: {
          body?: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          profiled?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id?: string;
          sender_alias?: string;
          sender_look?: string | null;
          sender_user_id?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'district_chat_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'district_chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'district_chat_messages_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'district_rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'district_chat_messages_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'district_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      district_chat_rate: {
        Row: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          last_sent_at?: string;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      district_chat_reaction_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      district_chat_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'district_chat_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'district_chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      district_chat_reports: {
        Row: {
          created_at: string;
          message_id: string;
          reporter_user_id: string;
        };
        Insert: {
          created_at?: string;
          message_id: string;
          reporter_user_id: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          reporter_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'district_chat_reports_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'district_chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      district_rooms: {
        Row: {
          created_at: string;
          day: string;
          district_id: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          day: string;
          district_id: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          day?: string;
          district_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'district_rooms_district_id_fkey';
            columns: ['district_id'];
            isOneToOne: false;
            referencedRelation: 'districts';
            referencedColumns: ['id'];
          },
        ];
      };
      district_sessions: {
        Row: {
          closed_at: string | null;
          created_at: string;
          day: string;
          district_id: string;
          ends_at: string;
          grace_ends_at: string;
          id: string;
          identity_mode: string;
          identity_switches: number;
          joined_at: string;
          people_ref: string;
          room_id: string;
          status: string;
          user_id: string;
        };
        Insert: {
          closed_at?: string | null;
          created_at?: string;
          day: string;
          district_id: string;
          ends_at: string;
          grace_ends_at: string;
          id?: string;
          identity_mode?: string;
          identity_switches?: number;
          joined_at?: string;
          people_ref?: string;
          room_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          closed_at?: string | null;
          created_at?: string;
          day?: string;
          district_id?: string;
          ends_at?: string;
          grace_ends_at?: string;
          id?: string;
          identity_mode?: string;
          identity_switches?: number;
          joined_at?: string;
          people_ref?: string;
          room_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'district_sessions_district_id_fkey';
            columns: ['district_id'];
            isOneToOne: false;
            referencedRelation: 'districts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'district_sessions_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'district_rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      districts: {
        Row: {
          id: string;
          is_active: boolean;
          name: string;
          open: boolean;
          ref: string;
          ring: Json;
          sort: number;
        };
        Insert: {
          id?: string;
          is_active?: boolean;
          name: string;
          open?: boolean;
          ref: string;
          ring: Json;
          sort?: number;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          name?: string;
          open?: boolean;
          ref?: string;
          ring?: Json;
          sort?: number;
        };
        Relationships: [];
      };
      dm_edit_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      dm_messages: {
        Row: {
          body: string;
          created_at: string;
          deleted_at: string | null;
          edited_at: string | null;
          id: string;
          is_profile: boolean;
          replied: boolean;
          reply_to_id: string | null;
          sender_user_id: string;
          shared_user_id: string | null;
          thread_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          is_profile?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_user_id: string;
          shared_user_id?: string | null;
          thread_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          deleted_at?: string | null;
          edited_at?: string | null;
          id?: string;
          is_profile?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_user_id?: string;
          shared_user_id?: string | null;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'dm_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dm_messages_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'dm_threads';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'dm_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_reads: {
        Row: {
          last_delivered_at: string | null;
          last_read_at: string;
          thread_id: string;
          user_id: string;
        };
        Insert: {
          last_delivered_at?: string | null;
          last_read_at?: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          last_delivered_at?: string | null;
          last_read_at?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_reads_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'dm_threads';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_thread_prefs: {
        Row: {
          archived_at: string | null;
          cleared_at: string | null;
          pinned_at: string | null;
          thread_id: string;
          user_id: string;
        };
        Insert: {
          archived_at?: string | null;
          cleared_at?: string | null;
          pinned_at?: string | null;
          thread_id: string;
          user_id: string;
        };
        Update: {
          archived_at?: string | null;
          cleared_at?: string | null;
          pinned_at?: string | null;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_thread_prefs_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'dm_threads';
            referencedColumns: ['id'];
          },
        ];
      };
      dm_threads: {
        Row: {
          created_at: string;
          id: string;
          last_message_at: string | null;
          user_a: string;
          user_b: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          user_a: string;
          user_b: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dm_threads_user_a_user_b_fkey';
            columns: ['user_a', 'user_b'];
            isOneToOne: true;
            referencedRelation: 'friendships';
            referencedColumns: ['user_a', 'user_b'];
          },
        ];
      };
      friend_presses: {
        Row: {
          from_user_id: string;
          hidden_at: string | null;
          history_id: string | null;
          id: string;
          requested_at: string | null;
          sent_at: string;
          source: string;
          to_name: string | null;
          to_profiled: boolean;
          to_user_id: string | null;
          venue_name: string | null;
          withdrawn_at: string | null;
        };
        Insert: {
          from_user_id: string;
          hidden_at?: string | null;
          history_id?: string | null;
          id?: string;
          requested_at?: string | null;
          sent_at?: string;
          source: string;
          to_name?: string | null;
          to_profiled?: boolean;
          to_user_id?: string | null;
          venue_name?: string | null;
          withdrawn_at?: string | null;
        };
        Update: {
          from_user_id?: string;
          hidden_at?: string | null;
          history_id?: string | null;
          id?: string;
          requested_at?: string | null;
          sent_at?: string;
          source?: string;
          to_name?: string | null;
          to_profiled?: boolean;
          to_user_id?: string | null;
          venue_name?: string | null;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'friend_presses_history_id_fkey';
            columns: ['history_id'];
            isOneToOne: false;
            referencedRelation: 'play_history';
            referencedColumns: ['id'];
          },
        ];
      };
      friend_requests: {
        Row: {
          created_at: string;
          encounter_id: string | null;
          from_user_id: string;
          id: string;
          removed_at: string | null;
          responded_at: string | null;
          source: string;
          status: string;
          to_user_id: string;
          venue_chat_context: Json | null;
        };
        Insert: {
          created_at?: string;
          encounter_id?: string | null;
          from_user_id: string;
          id?: string;
          removed_at?: string | null;
          responded_at?: string | null;
          source?: string;
          status?: string;
          to_user_id: string;
          venue_chat_context?: Json | null;
        };
        Update: {
          created_at?: string;
          encounter_id?: string | null;
          from_user_id?: string;
          id?: string;
          removed_at?: string | null;
          responded_at?: string | null;
          source?: string;
          status?: string;
          to_user_id?: string;
          venue_chat_context?: Json | null;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          created_at: string;
          source: string;
          user_a: string;
          user_b: string;
        };
        Insert: {
          created_at?: string;
          source: string;
          user_a: string;
          user_b: string;
        };
        Update: {
          created_at?: string;
          source?: string;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [];
      };
      game_events: {
        Row: {
          created_at: string;
          id: string;
          payload: Json;
          room_id: string;
          session_id: string | null;
          turn_id: string | null;
          type: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          payload?: Json;
          room_id: string;
          session_id?: string | null;
          turn_id?: string | null;
          type: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          payload?: Json;
          room_id?: string;
          session_id?: string | null;
          turn_id?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_events_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_events_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_events_turn_id_fkey';
            columns: ['turn_id'];
            isOneToOne: false;
            referencedRelation: 'tabu_turns';
            referencedColumns: ['id'];
          },
        ];
      };
      game_players: {
        Row: {
          game_no: number;
          joined_at: string;
          left_at: string | null;
          role: string;
          room_id: string;
          seat_order: number;
          session_id: string;
          team: string | null;
        };
        Insert: {
          game_no: number;
          joined_at?: string;
          left_at?: string | null;
          role?: string;
          room_id: string;
          seat_order: number;
          session_id: string;
          team?: string | null;
        };
        Update: {
          game_no?: number;
          joined_at?: string;
          left_at?: string | null;
          role?: string;
          room_id?: string;
          seat_order?: number;
          session_id?: string;
          team?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'game_players_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_players_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      game_results: {
        Row: {
          completed_at: string;
          concept: string;
          id: string;
          mode: string;
          room_id: string | null;
          score: number | null;
          user_id: string;
          won: boolean | null;
        };
        Insert: {
          completed_at?: string;
          concept: string;
          id?: string;
          mode: string;
          room_id?: string | null;
          score?: number | null;
          user_id: string;
          won?: boolean | null;
        };
        Update: {
          completed_at?: string;
          concept?: string;
          id?: string;
          mode?: string;
          room_id?: string | null;
          score?: number | null;
          user_id?: string;
          won?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: 'game_results_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      game_secrets: {
        Row: {
          concept: string;
          created_at: string;
          game_no: number;
          room_id: string;
          secret: Json;
        };
        Insert: {
          concept: string;
          created_at?: string;
          game_no: number;
          room_id: string;
          secret: Json;
        };
        Update: {
          concept?: string;
          created_at?: string;
          game_no?: number;
          room_id?: string;
          secret?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'game_secrets_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      games: {
        Row: {
          id: string;
          is_available: boolean;
          max_players: number;
          min_players: number;
          name: string;
          pregame: boolean;
          sort_order: number;
          teams: boolean;
        };
        Insert: {
          id: string;
          is_available?: boolean;
          max_players: number;
          min_players: number;
          name: string;
          pregame: boolean;
          sort_order?: number;
          teams: boolean;
        };
        Update: {
          id?: string;
          is_available?: boolean;
          max_players?: number;
          min_players?: number;
          name?: string;
          pregame?: boolean;
          sort_order?: number;
          teams?: boolean;
        };
        Relationships: [];
      };
      gecit_answers: {
        Row: {
          correct: boolean;
          created_at: string;
          day: string;
          slot: number;
          user_id: string;
        };
        Insert: {
          correct: boolean;
          created_at?: string;
          day: string;
          slot?: number;
          user_id: string;
        };
        Update: {
          correct?: boolean;
          created_at?: string;
          day?: string;
          slot?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      gecit_pool: {
        Row: {
          answer: number;
          created_at: string;
          id: string;
          last_asked_on: string | null;
          options: string[];
          prompt: string;
        };
        Insert: {
          answer: number;
          created_at?: string;
          id?: string;
          last_asked_on?: string | null;
          options: string[];
          prompt: string;
        };
        Update: {
          answer?: number;
          created_at?: string;
          id?: string;
          last_asked_on?: string | null;
          options?: string[];
          prompt?: string;
        };
        Relationships: [];
      };
      gecit_questions: {
        Row: {
          answer: number;
          created_at: string;
          day: string;
          options: string[];
          pool_id: string | null;
          prompt: string;
          slot: number;
        };
        Insert: {
          answer: number;
          created_at?: string;
          day: string;
          options: string[];
          pool_id?: string | null;
          prompt: string;
          slot?: number;
        };
        Update: {
          answer?: number;
          created_at?: string;
          day?: string;
          options?: string[];
          pool_id?: string | null;
          prompt?: string;
          slot?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'gecit_questions_pool_id_fkey';
            columns: ['pool_id'];
            isOneToOne: false;
            referencedRelation: 'gecit_pool';
            referencedColumns: ['id'];
          },
        ];
      };
      gift_accessories: {
        Row: {
          id: string;
          in_packs: boolean;
          pack: string | null;
          slots: string[];
          tier: string;
          weight: number;
        };
        Insert: {
          id: string;
          in_packs?: boolean;
          pack?: string | null;
          slots?: string[];
          tier: string;
          weight: number;
        };
        Update: {
          id?: string;
          in_packs?: boolean;
          pack?: string | null;
          slots?: string[];
          tier?: string;
          weight?: number;
        };
        Relationships: [];
      };
      gift_progress: {
        Row: {
          last_day: string | null;
          logins: number;
          unopened: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          last_day?: string | null;
          logins?: number;
          unopened?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          last_day?: string | null;
          logins?: number;
          unopened?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      join_requests: {
        Row: {
          as_member: boolean;
          created_at: string;
          expires_at: string;
          id: string;
          requester_alias: string;
          requester_headcount: number | null;
          requester_phones: number;
          requester_profiled: boolean;
          requester_room_id: string | null;
          requester_session_id: string;
          responded_at: string | null;
          room_id: string;
          status: string;
        };
        Insert: {
          as_member?: boolean;
          created_at?: string;
          expires_at: string;
          id?: string;
          requester_alias: string;
          requester_headcount?: number | null;
          requester_phones?: number;
          requester_profiled?: boolean;
          requester_room_id?: string | null;
          requester_session_id: string;
          responded_at?: string | null;
          room_id: string;
          status?: string;
        };
        Update: {
          as_member?: boolean;
          created_at?: string;
          expires_at?: string;
          id?: string;
          requester_alias?: string;
          requester_headcount?: number | null;
          requester_phones?: number;
          requester_profiled?: boolean;
          requester_room_id?: string | null;
          requester_session_id?: string;
          responded_at?: string | null;
          room_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'join_requests_requester_room_id_fkey';
            columns: ['requester_room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_requester_session_id_fkey';
            columns: ['requester_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      kaupholl_counters: {
        Row: {
          n: number;
          name: string;
        };
        Insert: {
          n?: number;
          name: string;
        };
        Update: {
          n?: number;
          name?: string;
        };
        Relationships: [];
      };
      kaupholl_question_stats: {
        Row: {
          games: number;
          guesses: number;
          no_guess: number;
          question_id: string;
          smaller_wins: number;
          sum_abs_log_err: number;
          win_bucket: number[];
        };
        Insert: {
          games?: number;
          guesses?: number;
          no_guess?: number;
          question_id: string;
          smaller_wins?: number;
          sum_abs_log_err?: number;
          win_bucket?: number[];
        };
        Update: {
          games?: number;
          guesses?: number;
          no_guess?: number;
          question_id?: string;
          smaller_wins?: number;
          sum_abs_log_err?: number;
          win_bucket?: number[];
        };
        Relationships: [
          {
            foreignKeyName: 'kaupholl_question_stats_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: true;
            referencedRelation: 'kaupholl_questions';
            referencedColumns: ['id'];
          },
        ];
      };
      kaupholl_questions: {
        Row: {
          active: boolean;
          answer: number;
          bias: string;
          body: string;
          category: string;
          decimals: number;
          difficulty: string;
          id: string;
          note: string;
          unit: string;
          verification: string;
        };
        Insert: {
          active?: boolean;
          answer: number;
          bias: string;
          body: string;
          category: string;
          decimals: number;
          difficulty: string;
          id: string;
          note: string;
          unit: string;
          verification: string;
        };
        Update: {
          active?: boolean;
          answer?: number;
          bias?: string;
          body?: string;
          category?: string;
          decimals?: number;
          difficulty?: string;
          id?: string;
          note?: string;
          unit?: string;
          verification?: string;
        };
        Relationships: [];
      };
      kaupholl_used_questions: {
        Row: {
          question_id: string;
          room_id: string;
        };
        Insert: {
          question_id: string;
          room_id: string;
        };
        Update: {
          question_id?: string;
          room_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'kaupholl_used_questions_question_id_fkey';
            columns: ['question_id'];
            isOneToOne: false;
            referencedRelation: 'kaupholl_questions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'kaupholl_used_questions_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      kept_blocks: {
        Row: {
          blocked_alias: string;
          blocked_phone_hash: string;
          blocker_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          scope: string;
        };
        Insert: {
          blocked_alias: string;
          blocked_phone_hash: string;
          blocker_id: string;
          created_at: string;
          expires_at?: string;
          id: string;
          scope: string;
        };
        Update: {
          blocked_alias?: string;
          blocked_phone_hash?: string;
          blocker_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          scope?: string;
        };
        Relationships: [];
      };
      kibrit_papers: {
        Row: {
          author_session_id: string;
          body: string;
          drawn_step: number | null;
          game_no: number;
          id: string;
          position: number | null;
          reported: boolean;
          rev: number;
          revisions: number;
          room_id: string;
          status: string;
        };
        Insert: {
          author_session_id: string;
          body: string;
          drawn_step?: number | null;
          game_no: number;
          id?: string;
          position?: number | null;
          reported?: boolean;
          rev?: number;
          revisions?: number;
          room_id: string;
          status?: string;
        };
        Update: {
          author_session_id?: string;
          body?: string;
          drawn_step?: number | null;
          game_no?: number;
          id?: string;
          position?: number | null;
          reported?: boolean;
          rev?: number;
          revisions?: number;
          room_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'kibrit_papers_author_session_id_fkey';
            columns: ['author_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'kibrit_papers_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      kibrit_votes: {
        Row: {
          game_no: number;
          rev: number;
          revisions: number;
          room_id: string;
          step: number;
          target_session_id: string;
          voter_session_id: string;
        };
        Insert: {
          game_no: number;
          rev?: number;
          revisions?: number;
          room_id: string;
          step: number;
          target_session_id: string;
          voter_session_id: string;
        };
        Update: {
          game_no?: number;
          rev?: number;
          revisions?: number;
          room_id?: string;
          step?: number;
          target_session_id?: string;
          voter_session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'kibrit_votes_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'kibrit_votes_target_session_id_fkey';
            columns: ['target_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'kibrit_votes_voter_session_id_fkey';
            columns: ['voter_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      kimya_questions: {
        Row: {
          body: string;
          id: string;
          is_active: boolean;
          options: string[];
          traits: string[];
        };
        Insert: {
          body: string;
          id: string;
          is_active?: boolean;
          options: string[];
          traits: string[];
        };
        Update: {
          body?: string;
          id?: string;
          is_active?: boolean;
          options?: string[];
          traits?: string[];
        };
        Relationships: [];
      };
      login_bridge_codes: {
        Row: {
          created_at: string;
          otp: string | null;
          phone_key: string;
        };
        Insert: {
          created_at?: string;
          otp?: string | null;
          phone_key: string;
        };
        Update: {
          created_at?: string;
          otp?: string | null;
          phone_key?: string;
        };
        Relationships: [];
      };
      login_used_signins: {
        Row: {
          created_at: string;
          signin_key: string;
        };
        Insert: {
          created_at?: string;
          signin_key: string;
        };
        Update: {
          created_at?: string;
          signin_key?: string;
        };
        Relationships: [];
      };
      media_search_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      message_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          session_id: string;
        };
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          session_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'message_reactions_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          profiled: boolean;
          replied: boolean;
          reply_to_id: string | null;
          room_id: string;
          sender_alias: string;
          sender_look: string | null;
          session_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          profiled?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id: string;
          sender_alias: string;
          sender_look?: string | null;
          session_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          profiled?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          room_id?: string;
          sender_alias?: string;
          sender_look?: string | null;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      moderation_actions: {
        Row: {
          action: string;
          created_at: string;
          id: string;
          moderator_id: string | null;
          note: string | null;
          report_id: string | null;
          target_id: string | null;
          target_type: string;
        };
        Insert: {
          action: string;
          created_at?: string;
          id?: string;
          moderator_id?: string | null;
          note?: string | null;
          report_id?: string | null;
          target_id?: string | null;
          target_type: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: string;
          moderator_id?: string | null;
          note?: string | null;
          report_id?: string | null;
          target_id?: string | null;
          target_type?: string;
        };
        Relationships: [];
      };
      moderators: {
        Row: {
          created_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mutual_friend_intents: {
        Row: {
          created_at: string;
          encounter_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          encounter_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          encounter_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      play_history: {
        Row: {
          available_at: string;
          concept: string;
          encounter_id: string;
          friend_action_at: string | null;
          friend_open: boolean;
          id: string;
          intent: string | null;
          mode: string;
          other_alias: string;
          other_headcount: number;
          other_look: string | null;
          other_profiled: boolean;
          other_user_id: string | null;
          own_alias: string;
          played_at: string;
          reveal_mutual: boolean;
          room_id: string | null;
          started_at: string | null;
          user_id: string;
        };
        Insert: {
          available_at: string;
          concept: string;
          encounter_id: string;
          friend_action_at?: string | null;
          friend_open?: boolean;
          id?: string;
          intent?: string | null;
          mode: string;
          other_alias: string;
          other_headcount: number;
          other_look?: string | null;
          other_profiled?: boolean;
          other_user_id?: string | null;
          own_alias: string;
          played_at?: string;
          reveal_mutual?: boolean;
          room_id?: string | null;
          started_at?: string | null;
          user_id: string;
        };
        Update: {
          available_at?: string;
          concept?: string;
          encounter_id?: string;
          friend_action_at?: string | null;
          friend_open?: boolean;
          id?: string;
          intent?: string | null;
          mode?: string;
          other_alias?: string;
          other_headcount?: number;
          other_look?: string | null;
          other_profiled?: boolean;
          other_user_id?: string | null;
          own_alias?: string;
          played_at?: string;
          reveal_mutual?: boolean;
          room_id?: string | null;
          started_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'play_history_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      profanity_terms: {
        Row: {
          term: string;
          whole_word: boolean;
        };
        Insert: {
          term: string;
          whole_word?: boolean;
        };
        Update: {
          term?: string;
          whole_word?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          age_confirmed_at: string;
          bio: string | null;
          birth_date: string | null;
          capsule_look: string | null;
          capsule_nick: string | null;
          capsule_nick_changed_at: string | null;
          cover_hidden_at: string | null;
          cover_path: string | null;
          cover_pending_path: string | null;
          created_at: string;
          default_participation: string;
          display_name: string | null;
          fav_film_id: number | null;
          fav_film_kind: string | null;
          fav_film_native: boolean | null;
          fav_film_poster_path: string | null;
          fav_film_rating: number | null;
          fav_film_runtime: number | null;
          fav_film_theme: string | null;
          fav_film_title: string | null;
          fav_film_votes: number | null;
          fav_film_year: number | null;
          fav_song_art_path: string | null;
          fav_song_artist: string | null;
          fav_song_id: number | null;
          fav_song_kind: string | null;
          fav_song_native: boolean | null;
          fav_song_title: string | null;
          fav_song_url: string | null;
          fav_song_year: number | null;
          gender: string | null;
          has_birth_date: boolean | null;
          has_gender: boolean | null;
          id: string;
          kimya_round: string[] | null;
          kimya_round_open: boolean;
          kimya_traits: string[] | null;
          kvkk_accepted_at: string;
          kvkk_version: string;
          location_consent_at: string | null;
          location_consent_version: string | null;
          notifications_seen_at: string | null;
          notify_dm: boolean;
          notify_feed: boolean;
          notify_friend_requests: boolean;
          notify_invites: boolean;
          photo_hidden_at: string | null;
          photo_path: string | null;
          photo_pending_path: string | null;
          public_id: string;
          push_token: string | null;
          share_profile: boolean;
          terms_accepted_at: string;
          terms_version: string;
          upload_paths: Json;
        };
        Insert: {
          age_confirmed_at: string;
          bio?: string | null;
          birth_date?: string | null;
          capsule_look?: string | null;
          capsule_nick?: string | null;
          capsule_nick_changed_at?: string | null;
          cover_hidden_at?: string | null;
          cover_path?: string | null;
          cover_pending_path?: string | null;
          created_at?: string;
          default_participation?: string;
          display_name?: string | null;
          fav_film_id?: number | null;
          fav_film_kind?: string | null;
          fav_film_native?: boolean | null;
          fav_film_poster_path?: string | null;
          fav_film_rating?: number | null;
          fav_film_runtime?: number | null;
          fav_film_theme?: string | null;
          fav_film_title?: string | null;
          fav_film_votes?: number | null;
          fav_film_year?: number | null;
          fav_song_art_path?: string | null;
          fav_song_artist?: string | null;
          fav_song_id?: number | null;
          fav_song_kind?: string | null;
          fav_song_native?: boolean | null;
          fav_song_title?: string | null;
          fav_song_url?: string | null;
          fav_song_year?: number | null;
          gender?: string | null;
          has_birth_date?: boolean | null;
          has_gender?: boolean | null;
          id: string;
          kimya_round?: string[] | null;
          kimya_round_open?: boolean;
          kimya_traits?: string[] | null;
          kvkk_accepted_at: string;
          kvkk_version: string;
          location_consent_at?: string | null;
          location_consent_version?: string | null;
          notifications_seen_at?: string | null;
          notify_dm?: boolean;
          notify_feed?: boolean;
          notify_friend_requests?: boolean;
          notify_invites?: boolean;
          photo_hidden_at?: string | null;
          photo_path?: string | null;
          photo_pending_path?: string | null;
          public_id?: string;
          push_token?: string | null;
          share_profile?: boolean;
          terms_accepted_at: string;
          terms_version: string;
          upload_paths?: Json;
        };
        Update: {
          age_confirmed_at?: string;
          bio?: string | null;
          birth_date?: string | null;
          capsule_look?: string | null;
          capsule_nick?: string | null;
          capsule_nick_changed_at?: string | null;
          cover_hidden_at?: string | null;
          cover_path?: string | null;
          cover_pending_path?: string | null;
          created_at?: string;
          default_participation?: string;
          display_name?: string | null;
          fav_film_id?: number | null;
          fav_film_kind?: string | null;
          fav_film_native?: boolean | null;
          fav_film_poster_path?: string | null;
          fav_film_rating?: number | null;
          fav_film_runtime?: number | null;
          fav_film_theme?: string | null;
          fav_film_title?: string | null;
          fav_film_votes?: number | null;
          fav_film_year?: number | null;
          fav_song_art_path?: string | null;
          fav_song_artist?: string | null;
          fav_song_id?: number | null;
          fav_song_kind?: string | null;
          fav_song_native?: boolean | null;
          fav_song_title?: string | null;
          fav_song_url?: string | null;
          fav_song_year?: number | null;
          gender?: string | null;
          has_birth_date?: boolean | null;
          has_gender?: boolean | null;
          id?: string;
          kimya_round?: string[] | null;
          kimya_round_open?: boolean;
          kimya_traits?: string[] | null;
          kvkk_accepted_at?: string;
          kvkk_version?: string;
          location_consent_at?: string | null;
          location_consent_version?: string | null;
          notifications_seen_at?: string | null;
          notify_dm?: boolean;
          notify_feed?: boolean;
          notify_friend_requests?: boolean;
          notify_invites?: boolean;
          photo_hidden_at?: string | null;
          photo_path?: string | null;
          photo_pending_path?: string | null;
          public_id?: string;
          push_token?: string | null;
          share_profile?: boolean;
          terms_accepted_at?: string;
          terms_version?: string;
          upload_paths?: Json;
        };
        Relationships: [];
      };
      push_devices: {
        Row: {
          created_at: string;
          format: number;
          issued_count: number;
          issued_on: string;
          key_hash: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          format: number;
          issued_count: number;
          issued_on: string;
          key_hash?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          format?: number;
          issued_count?: number;
          issued_on?: string;
          key_hash?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      push_marks: {
        Row: {
          group_key: string;
          sent_at: string;
          user_id: string;
        };
        Insert: {
          group_key: string;
          sent_at?: string;
          user_id: string;
        };
        Update: {
          group_key?: string;
          sent_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_outbox: {
        Row: {
          content: Json;
          created_at: string;
          expires_at: string;
          group_key: string;
          id: string;
          kind: string;
          subject: Json;
          user_id: string;
        };
        Insert: {
          content: Json;
          created_at?: string;
          expires_at: string;
          group_key: string;
          id?: string;
          kind: string;
          subject?: Json;
          user_id: string;
        };
        Update: {
          content?: Json;
          created_at?: string;
          expires_at?: string;
          group_key?: string;
          id?: string;
          kind?: string;
          subject?: Json;
          user_id?: string;
        };
        Relationships: [];
      };
      reaction_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      remote_matches: {
        Row: {
          created_at: string;
          ended_at: string | null;
          game_no: number | null;
          id: string;
          room_a: string;
          room_b: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          ended_at?: string | null;
          game_no?: number | null;
          id?: string;
          room_a: string;
          room_b: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          ended_at?: string | null;
          game_no?: number | null;
          id?: string;
          room_a?: string;
          room_b?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'remote_matches_room_a_fkey';
            columns: ['room_a'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'remote_matches_room_b_fkey';
            columns: ['room_b'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      remote_searches: {
        Row: {
          created_at: string;
          room_id: string;
          venue_id: string;
        };
        Insert: {
          created_at?: string;
          room_id: string;
          venue_id: string;
        };
        Update: {
          created_at?: string;
          room_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'remote_searches_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: true;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'remote_searches_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: {
          context: Json | null;
          cover_copy: string | null;
          created_at: string;
          district_chat_message_id: string | null;
          dm_thread_id: string | null;
          history_id: string | null;
          id: string;
          messages_snapshot: Json | null;
          photo_copy: string | null;
          profile_snapshot: Json | null;
          reason: string;
          reported_phone_hash: string | null;
          reported_returned: boolean;
          reported_user_id: string | null;
          reporter_id: string | null;
          room_id: string | null;
          room_message_id: string | null;
          status: string;
          target_type: string;
          venue_capsule_answer_id: string | null;
          venue_capsule_id: string | null;
          venue_chat_message_id: string | null;
          venue_post_id: string | null;
        };
        Insert: {
          context?: Json | null;
          cover_copy?: string | null;
          created_at?: string;
          district_chat_message_id?: string | null;
          dm_thread_id?: string | null;
          history_id?: string | null;
          id?: string;
          messages_snapshot?: Json | null;
          photo_copy?: string | null;
          profile_snapshot?: Json | null;
          reason: string;
          reported_phone_hash?: string | null;
          reported_returned?: boolean;
          reported_user_id?: string | null;
          reporter_id?: string | null;
          room_id?: string | null;
          room_message_id?: string | null;
          status?: string;
          target_type?: string;
          venue_capsule_answer_id?: string | null;
          venue_capsule_id?: string | null;
          venue_chat_message_id?: string | null;
          venue_post_id?: string | null;
        };
        Update: {
          context?: Json | null;
          cover_copy?: string | null;
          created_at?: string;
          district_chat_message_id?: string | null;
          dm_thread_id?: string | null;
          history_id?: string | null;
          id?: string;
          messages_snapshot?: Json | null;
          photo_copy?: string | null;
          profile_snapshot?: Json | null;
          reason?: string;
          reported_phone_hash?: string | null;
          reported_returned?: boolean;
          reported_user_id?: string | null;
          reporter_id?: string | null;
          room_id?: string | null;
          room_message_id?: string | null;
          status?: string;
          target_type?: string;
          venue_capsule_answer_id?: string | null;
          venue_capsule_id?: string | null;
          venue_chat_message_id?: string | null;
          venue_post_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_district_chat_message_id_fkey';
            columns: ['district_chat_message_id'];
            isOneToOne: false;
            referencedRelation: 'district_chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_room_message_id_fkey';
            columns: ['room_message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_venue_capsule_answer_id_fkey';
            columns: ['venue_capsule_answer_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsule_answers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_venue_capsule_id_fkey';
            columns: ['venue_capsule_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsules';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_venue_chat_message_id_fkey';
            columns: ['venue_chat_message_id'];
            isOneToOne: false;
            referencedRelation: 'venue_chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_venue_post_id_fkey';
            columns: ['venue_post_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      retired_capsule_nicks: {
        Row: {
          nick: string;
        };
        Insert: {
          nick: string;
        };
        Update: {
          nick?: string;
        };
        Relationships: [];
      };
      room_members: {
        Row: {
          alias: string;
          blocked_out: boolean;
          id: string;
          joined_at: string;
          left_at: string | null;
          look: string | null;
          profiled: boolean;
          removed_at: string | null;
          room_id: string;
          session_id: string;
        };
        Insert: {
          alias: string;
          blocked_out?: boolean;
          id?: string;
          joined_at?: string;
          left_at?: string | null;
          look?: string | null;
          profiled?: boolean;
          removed_at?: string | null;
          room_id: string;
          session_id: string;
        };
        Update: {
          alias?: string;
          blocked_out?: boolean;
          id?: string;
          joined_at?: string;
          left_at?: string | null;
          look?: string | null;
          profiled?: boolean;
          removed_at?: string | null;
          room_id?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'room_members_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'room_members_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      room_used_cards: {
        Row: {
          card_id: string;
          room_id: string;
        };
        Insert: {
          card_id: string;
          room_id: string;
        };
        Update: {
          card_id?: string;
          room_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'room_used_cards_card_id_fkey';
            columns: ['card_id'];
            isOneToOne: false;
            referencedRelation: 'cards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'room_used_cards_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      rooms: {
        Row: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        Insert: {
          call_at?: string | null;
          call_ends_at?: string | null;
          closed_at?: string | null;
          concept?: string | null;
          created_at?: string;
          game_started_at?: string | null;
          game_state?: Json;
          game_tag?: string | null;
          icon?: string | null;
          id?: string;
          intent?: string | null;
          last_activity_at?: string;
          lobby_words?: string | null;
          name?: string | null;
          name_rerolls?: number;
          owner_session_id: string;
          owner_shown?: boolean;
          phones?: number;
          spot_id?: string | null;
          status?: string;
          venue_id: string;
          visibility: string;
          waiting_since?: string;
        };
        Update: {
          call_at?: string | null;
          call_ends_at?: string | null;
          closed_at?: string | null;
          concept?: string | null;
          created_at?: string;
          game_started_at?: string | null;
          game_state?: Json;
          game_tag?: string | null;
          icon?: string | null;
          id?: string;
          intent?: string | null;
          last_activity_at?: string;
          lobby_words?: string | null;
          name?: string | null;
          name_rerolls?: number;
          owner_session_id?: string;
          owner_shown?: boolean;
          phones?: number;
          spot_id?: string | null;
          status?: string;
          venue_id?: string;
          visibility?: string;
          waiting_since?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rooms_concept_fkey';
            columns: ['concept'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rooms_icon_fkey';
            columns: ['icon'];
            isOneToOne: false;
            referencedRelation: 'table_icons';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rooms_owner_session_id_fkey';
            columns: ['owner_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rooms_spot_id_fkey';
            columns: ['spot_id'];
            isOneToOne: false;
            referencedRelation: 'venue_spots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rooms_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      shared_kankis: {
        Row: {
          born_at: string;
          film_from_a: boolean;
          film_kind_a: string;
          film_kind_b: string;
          song_kind_a: string;
          song_kind_b: string;
          user_a: string;
          user_b: string;
        };
        Insert: {
          born_at?: string;
          film_from_a: boolean;
          film_kind_a: string;
          film_kind_b: string;
          song_kind_a: string;
          song_kind_b: string;
          user_a: string;
          user_b: string;
        };
        Update: {
          born_at?: string;
          film_from_a?: boolean;
          film_kind_a?: string;
          film_kind_b?: string;
          song_kind_a?: string;
          song_kind_b?: string;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'shared_kankis_user_a_user_b_fkey';
            columns: ['user_a', 'user_b'];
            isOneToOne: true;
            referencedRelation: 'friendships';
            referencedColumns: ['user_a', 'user_b'];
          },
        ];
      };
      table_icons: {
        Row: {
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          theme: string;
          theme_order: number;
        };
        Insert: {
          id: string;
          is_active?: boolean;
          name: string;
          sort_order: number;
          theme: string;
          theme_order: number;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          theme?: string;
          theme_order?: number;
        };
        Relationships: [];
      };
      table_invites: {
        Row: {
          created_at: string;
          expires_at: string;
          from_session_id: string;
          id: string;
          phones: number;
          responded_at: string | null;
          room_id: string;
          room_name: string | null;
          status: string;
          to_user_id: string;
        };
        Insert: {
          created_at?: string;
          expires_at: string;
          from_session_id: string;
          id?: string;
          phones: number;
          responded_at?: string | null;
          room_id: string;
          room_name?: string | null;
          status?: string;
          to_user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          from_session_id?: string;
          id?: string;
          phones?: number;
          responded_at?: string | null;
          room_id?: string;
          room_name?: string | null;
          status?: string;
          to_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'table_invites_from_session_id_fkey';
            columns: ['from_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'table_invites_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      table_sessions: {
        Row: {
          checkin_key: string | null;
          created_at: string;
          ended_at: string | null;
          expires_at: string;
          gps_accuracy_m: number | null;
          id: string;
          identity_mode: string;
          identity_switches: number;
          participation: string;
          renewal_due: boolean;
          renewed: boolean;
          spot_id: string | null;
          status: string;
          user_id: string;
          venue_id: string;
        };
        Insert: {
          checkin_key?: string | null;
          created_at?: string;
          ended_at?: string | null;
          expires_at: string;
          gps_accuracy_m?: number | null;
          id?: string;
          identity_mode?: string;
          identity_switches?: number;
          participation?: string;
          renewal_due?: boolean;
          renewed?: boolean;
          spot_id?: string | null;
          status?: string;
          user_id: string;
          venue_id: string;
        };
        Update: {
          checkin_key?: string | null;
          created_at?: string;
          ended_at?: string | null;
          expires_at?: string;
          gps_accuracy_m?: number | null;
          id?: string;
          identity_mode?: string;
          identity_switches?: number;
          participation?: string;
          renewal_due?: boolean;
          renewed?: boolean;
          spot_id?: string | null;
          status?: string;
          user_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'table_sessions_spot_id_fkey';
            columns: ['spot_id'];
            isOneToOne: false;
            referencedRelation: 'venue_spots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'table_sessions_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      table_votes: {
        Row: {
          concept: string;
          created_at: string;
          room_id: string;
          session_id: string;
        };
        Insert: {
          concept: string;
          created_at?: string;
          room_id: string;
          session_id: string;
        };
        Update: {
          concept?: string;
          created_at?: string;
          room_id?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'table_votes_concept_fkey';
            columns: ['concept'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'table_votes_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'table_votes_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      tabu_turns: {
        Row: {
          card_id: string;
          card_ids: string[];
          card_index: number;
          describer_session_id: string | null;
          ends_at: string | null;
          game_no: number;
          id: string;
          passes_used: number;
          ready_ends_at: string | null;
          room_id: string;
          score: number;
          started_at: string;
          turn_no: number;
        };
        Insert: {
          card_id: string;
          card_ids?: string[];
          card_index?: number;
          describer_session_id?: string | null;
          ends_at?: string | null;
          game_no: number;
          id?: string;
          passes_used?: number;
          ready_ends_at?: string | null;
          room_id: string;
          score?: number;
          started_at?: string;
          turn_no: number;
        };
        Update: {
          card_id?: string;
          card_ids?: string[];
          card_index?: number;
          describer_session_id?: string | null;
          ends_at?: string | null;
          game_no?: number;
          id?: string;
          passes_used?: number;
          ready_ends_at?: string | null;
          room_id?: string;
          score?: number;
          started_at?: string;
          turn_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'tabu_turns_card_id_fkey';
            columns: ['card_id'];
            isOneToOne: false;
            referencedRelation: 'cards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tabu_turns_describer_session_id_fkey';
            columns: ['describer_session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tabu_turns_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      universities: {
        Row: {
          city: string;
          id: string;
          is_active: boolean;
          name: string;
          ref: string;
        };
        Insert: {
          city: string;
          id?: string;
          is_active?: boolean;
          name: string;
          ref: string;
        };
        Update: {
          city?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          ref?: string;
        };
        Relationships: [];
      };
      user_accessories: {
        Row: {
          accessory_id: string;
          created_at: string;
          pack: string;
          user_id: string;
        };
        Insert: {
          accessory_id: string;
          created_at?: string;
          pack: string;
          user_id: string;
        };
        Update: {
          accessory_id?: string;
          created_at?: string;
          pack?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_accessories_accessory_id_fkey';
            columns: ['accessory_id'];
            isOneToOne: false;
            referencedRelation: 'gift_accessories';
            referencedColumns: ['id'];
          },
        ];
      };
      user_districts: {
        Row: {
          changes_since: string;
          day_districts: string[];
          district_id: string | null;
          located_at: string;
          user_id: string;
        };
        Insert: {
          changes_since?: string;
          day_districts?: string[];
          district_id?: string | null;
          located_at?: string;
          user_id: string;
        };
        Update: {
          changes_since?: string;
          day_districts?: string[];
          district_id?: string | null;
          located_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_districts_district_id_fkey';
            columns: ['district_id'];
            isOneToOne: false;
            referencedRelation: 'districts';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_activity: {
        Row: {
          bucket: string;
          computed_at: string;
          venue_id: string;
        };
        Insert: {
          bucket: string;
          computed_at?: string;
          venue_id: string;
        };
        Update: {
          bucket?: string;
          computed_at?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_activity_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: true;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_capsule_answers: {
        Row: {
          author_user_id: string;
          body: string;
          capsule_id: string;
          created_at: string;
          deleted_at: string | null;
          hidden_at: string | null;
          id: string;
          seen: boolean;
        };
        Insert: {
          author_user_id: string;
          body: string;
          capsule_id: string;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          seen?: boolean;
        };
        Update: {
          author_user_id?: string;
          body?: string;
          capsule_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          seen?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_capsule_answers_capsule_id_fkey';
            columns: ['capsule_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsules';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_capsule_opens: {
        Row: {
          capsule_id: string;
          opened_at: string | null;
          user_id: string;
        };
        Insert: {
          capsule_id: string;
          opened_at?: string | null;
          user_id: string;
        };
        Update: {
          capsule_id?: string;
          opened_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_capsule_opens_capsule_id_fkey';
            columns: ['capsule_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsules';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_capsule_rate: {
        Row: {
          answers: number;
          capsules: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          answers?: number;
          capsules?: number;
          user_id: string;
          window_started_at?: string;
        };
        Update: {
          answers?: number;
          capsules?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      venue_capsule_reports: {
        Row: {
          answer_id: string | null;
          capsule_id: string;
          created_at: string;
          id: string;
          reporter_user_id: string;
        };
        Insert: {
          answer_id?: string | null;
          capsule_id: string;
          created_at?: string;
          id?: string;
          reporter_user_id: string;
        };
        Update: {
          answer_id?: string | null;
          capsule_id?: string;
          created_at?: string;
          id?: string;
          reporter_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_capsule_reports_answer_id_fkey';
            columns: ['answer_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsule_answers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_capsule_reports_capsule_id_fkey';
            columns: ['capsule_id'];
            isOneToOne: false;
            referencedRelation: 'venue_capsules';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_capsules: {
        Row: {
          author_user_id: string;
          body: string;
          client_id: string;
          created_at: string;
          hidden_at: string | null;
          id: string;
          kind: string;
          session_id: string;
          venue_id: string;
        };
        Insert: {
          author_user_id: string;
          body: string;
          client_id: string;
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          kind: string;
          session_id: string;
          venue_id: string;
        };
        Update: {
          author_user_id?: string;
          body?: string;
          client_id?: string;
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          kind?: string;
          session_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_capsules_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_capsules_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_chat_messages: {
        Row: {
          body: string;
          client_id: string | null;
          created_at: string;
          deleted_at: string | null;
          hidden_at: string | null;
          id: string;
          profiled: boolean;
          replied: boolean;
          reply_to_id: string | null;
          sender_alias: string;
          sender_look: string | null;
          sender_user_id: string;
          session_id: string;
          venue_id: string;
        };
        Insert: {
          body: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          profiled: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_alias: string;
          sender_look?: string | null;
          sender_user_id: string;
          session_id: string;
          venue_id: string;
        };
        Update: {
          body?: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          profiled?: boolean;
          replied?: boolean;
          reply_to_id?: string | null;
          sender_alias?: string;
          sender_look?: string | null;
          sender_user_id?: string;
          session_id?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_chat_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'venue_chat_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_chat_messages_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_chat_messages_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_chat_mutes: {
        Row: {
          created_at: string;
          id: string;
          label: string;
          look: string | null;
          muted_user_id: string;
          profiled: boolean;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          label: string;
          look?: string | null;
          muted_user_id: string;
          profiled: boolean;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          label?: string;
          look?: string | null;
          muted_user_id?: string;
          profiled?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      venue_chat_rate: {
        Row: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          last_sent_at?: string;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      venue_chat_reaction_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      venue_chat_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_chat_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'venue_chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_chat_reports: {
        Row: {
          created_at: string;
          message_id: string;
          reporter_user_id: string;
        };
        Insert: {
          created_at?: string;
          message_id: string;
          reporter_user_id: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          reporter_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_chat_reports_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'venue_chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_events: {
        Row: {
          created_at: string;
          ends_at: string;
          id: string;
          starts_at: string;
          title: string;
          venue_id: string;
        };
        Insert: {
          created_at?: string;
          ends_at: string;
          id?: string;
          starts_at: string;
          title: string;
          venue_id: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string;
          id?: string;
          starts_at?: string;
          title?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_events_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_post_like_rate: {
        Row: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      venue_post_likes: {
        Row: {
          created_at: string;
          kind: string;
          post_id: string;
          ref: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          kind?: string;
          post_id: string;
          ref?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          kind?: string;
          post_id?: string;
          ref?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_post_likes_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_post_rate: {
        Row: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          count: number;
          last_sent_at: string;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          count?: number;
          last_sent_at?: string;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      venue_post_reports: {
        Row: {
          created_at: string;
          post_id: string;
          reporter_user_id: string;
        };
        Insert: {
          created_at?: string;
          post_id: string;
          reporter_user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          reporter_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_post_reports_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_posts: {
        Row: {
          answer_id: string | null;
          answered: boolean;
          author_user_id: string;
          body: string;
          client_id: string | null;
          created_at: string;
          deleted_at: string | null;
          hidden_at: string | null;
          id: string;
          parent_id: string | null;
          quote_id: string | null;
          quoted: boolean;
          scored_likes: number;
          session_id: string | null;
          venue_id: string;
        };
        Insert: {
          answer_id?: string | null;
          answered?: boolean;
          author_user_id: string;
          body: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          parent_id?: string | null;
          quote_id?: string | null;
          quoted?: boolean;
          scored_likes?: number;
          session_id?: string | null;
          venue_id: string;
        };
        Update: {
          answer_id?: string | null;
          answered?: boolean;
          author_user_id?: string;
          body?: string;
          client_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          hidden_at?: string | null;
          id?: string;
          parent_id?: string | null;
          quote_id?: string | null;
          quoted?: boolean;
          scored_likes?: number;
          session_id?: string | null;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_posts_answer_id_fkey';
            columns: ['answer_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_posts_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_posts_quote_id_fkey';
            columns: ['quote_id'];
            isOneToOne: false;
            referencedRelation: 'venue_posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_posts_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'table_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_posts_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_spots: {
        Row: {
          id: string;
          is_active: boolean;
          name: string;
          ref: string;
          sort: number;
          venue_id: string;
        };
        Insert: {
          id?: string;
          is_active?: boolean;
          name: string;
          ref: string;
          sort?: number;
          venue_id: string;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          name?: string;
          ref?: string;
          sort?: number;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_spots_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venues: {
        Row: {
          boundary: unknown;
          category: string | null;
          city: string;
          district: string;
          id: string;
          is_active: boolean;
          kind: string;
          location: unknown;
          name: string;
          open_checkin: boolean;
          source: string;
          source_ref: string;
          university_id: string | null;
        };
        Insert: {
          boundary?: unknown;
          category?: string | null;
          city: string;
          district: string;
          id?: string;
          is_active?: boolean;
          kind?: string;
          location: unknown;
          name: string;
          open_checkin?: boolean;
          source: string;
          source_ref: string;
          university_id?: string | null;
        };
        Update: {
          boundary?: unknown;
          category?: string | null;
          city?: string;
          district?: string;
          id?: string;
          is_active?: boolean;
          kind?: string;
          location?: unknown;
          name?: string;
          open_checkin?: boolean;
          source?: string;
          source_ref?: string;
          university_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'venues_university_id_fkey';
            columns: ['university_id'];
            isOneToOne: false;
            referencedRelation: 'universities';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      my_join_requests: {
        Row: {
          created_at: string | null;
          expires_at: string | null;
          id: string | null;
          room_id: string | null;
          status: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      admin_usage_stats: {
        Args: { tz?: string; venue_limit?: number; weeks?: number };
        Returns: Json;
      };
      assign_capsule_identity: {
        Args: { new_look: string; new_nick: string; target_user_id: string };
        Returns: string;
      };
      capsule_mark_give: {
        Args: {
          daily_max?: number;
          new_mark: string;
          target_history_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      capsule_marks_of: {
        Args: { target_user_id: string };
        Returns: {
          mark: string;
          total: number;
        }[];
      };
      capsule_nicks_taken: { Args: never; Returns: number };
      change_table_spot: {
        Args: { target_spot_id: string; target_user_id: string };
        Returns: {
          checkin_key: string | null;
          created_at: string;
          ended_at: string | null;
          expires_at: string;
          gps_accuracy_m: number | null;
          id: string;
          identity_mode: string;
          identity_switches: number;
          participation: string;
          renewal_due: boolean;
          renewed: boolean;
          spot_id: string | null;
          status: string;
          user_id: string;
          venue_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'table_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      chat_delete: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      chat_react: {
        Args: {
          new_emoji: string;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: {
          changed: boolean;
          room_id: string;
        }[];
      };
      chat_send: {
        Args: {
          min_interval_ms: number;
          new_body: string;
          reply_to?: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          body: string;
          created_at: string;
          id: string;
          profiled: boolean;
          replied: boolean;
          reply_to_id: string | null;
          room_id: string;
          sender_alias: string;
          sender_look: string | null;
          session_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'messages';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      district_chat_delete: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      district_chat_mute: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      district_chat_page_for: {
        Args: { before?: string; page_size?: number; target_user_id: string };
        Returns: {
          body: string;
          created_at: string;
          display_name: string;
          from_me: boolean;
          id: string;
          photo_path: string;
          profiled: boolean;
          reactions: Json;
          reply_to: Json;
          sender_alias: string;
          sender_key: string;
          sender_look: string;
        }[];
      };
      district_chat_profile_owner: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      district_chat_react: {
        Args: {
          new_emoji: string;
          target_message_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          changed: boolean;
          room_id: string;
        }[];
      };
      district_chat_send_once: {
        Args: {
          expected_identity: string;
          min_interval_ms: number;
          new_body: string;
          new_client_id?: string;
          reply_to?: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          message_id: string;
          replayed: boolean;
          room_id: string;
        }[];
      };
      district_enter: {
        Args: {
          capacity: number;
          grace_minutes: number;
          session_minutes: number;
          target_district_id?: string;
          target_user_id: string;
        };
        Returns: {
          closed_at: string | null;
          created_at: string;
          day: string;
          district_id: string;
          ends_at: string;
          grace_ends_at: string;
          id: string;
          identity_mode: string;
          identity_switches: number;
          joined_at: string;
          people_ref: string;
          room_id: string;
          status: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'district_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      district_extend: {
        Args: {
          grace_minutes: number;
          session_minutes: number;
          target_user_id: string;
        };
        Returns: {
          closed_at: string | null;
          created_at: string;
          day: string;
          district_id: string;
          ends_at: string;
          grace_ends_at: string;
          id: string;
          identity_mode: string;
          identity_switches: number;
          joined_at: string;
          people_ref: string;
          room_id: string;
          status: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'district_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      district_leave: { Args: { target_user_id: string }; Returns: undefined };
      district_open_session_room: {
        Args: { target_user_id: string };
        Returns: string;
      };
      district_people_for: {
        Args: { target_user_id: string };
        Returns: {
          birth_date: string;
          display_name: string;
          friend: boolean;
          joined_at: string;
          me: boolean;
          muted: boolean;
          photo_path: string;
          profiled: boolean;
          ref: string;
        }[];
      };
      district_person_profile_owner: {
        Args: { target_ref: string; target_user_id: string };
        Returns: {
          limited: boolean;
          owner_id: string;
        }[];
      };
      district_set: {
        Args: {
          daily_max?: number;
          target_district_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      district_set_identity: {
        Args: { anonymous: boolean; target_user_id: string };
        Returns: {
          closed_at: string | null;
          created_at: string;
          day: string;
          district_id: string;
          ends_at: string;
          grace_ends_at: string;
          id: string;
          identity_mode: string;
          identity_switches: number;
          joined_at: string;
          people_ref: string;
          room_id: string;
          status: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'district_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      dm_delete: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: {
          changed: boolean;
          is_last: boolean;
          other_user_id: string;
          thread_id: string;
        }[];
      };
      dm_edit: {
        Args: {
          new_body: string;
          target_message_id: string;
          target_user_id: string;
          window_ms: number;
        };
        Returns: {
          changed: boolean;
          edited_at: string;
          is_last: boolean;
          other_user_id: string;
          thread_id: string;
        }[];
      };
      dm_edit_rate_hit: {
        Args: {
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: undefined;
      };
      dm_inbox: {
        Args: { viewer: string };
        Returns: {
          archived: boolean;
          display_name: string;
          last_body: string;
          last_deleted: boolean;
          last_from_me: boolean;
          last_message_at: string;
          last_profile: boolean;
          last_profile_name: string;
          last_status: string;
          photo_path: string;
          pinned_at: string;
          public_id: string;
          thread_id: string;
          unread_count: number;
        }[];
      };
      dm_mark_delivered: { Args: { target_user_id: string }; Returns: string[] };
      dm_mark_read: {
        Args: { target_thread_id: string; target_user_id: string };
        Returns: boolean;
      };
      dm_messages_page: {
        Args: { before?: string; target_thread_id: string };
        Returns: {
          body: string;
          created_at: string;
          deleted: boolean;
          edited_at: string;
          from_me: boolean;
          id: string;
          profile: boolean;
          reactions: Json;
          reply_to: Json;
          status: string;
        }[];
      };
      dm_profile_cards: {
        Args: { message_ids: string[]; viewer: string };
        Returns: {
          bio: string;
          birth_date: string;
          cover_path: string;
          display_name: string;
          message_id: string;
          own: boolean;
          photo_path: string;
          score: number;
        }[];
      };
      dm_profile_owner: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      dm_react: {
        Args: {
          new_emoji: string;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: {
          changed: boolean;
          thread_id: string;
        }[];
      };
      dm_send: {
        Args: {
          new_body: string;
          reply_to?: string;
          target_thread_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: string;
      };
      dm_send_message: {
        Args: {
          new_body: string;
          reply_to?: string;
          target_thread_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          created_at: string;
          message_id: string;
          other_user_id: string;
        }[];
      };
      dm_send_profile: {
        Args: {
          profile_user_id: string;
          target_thread_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          created_at: string;
          message_id: string;
          other_user_id: string;
        }[];
      };
      dm_thread_pref: {
        Args: {
          change: string;
          max_pins: number;
          target_thread_id: string;
          target_user_id: string;
          up_to?: string;
        };
        Returns: undefined;
      };
      end_table_session: { Args: { target_user_id: string }; Returns: boolean };
      explore_venues: {
        Args: { event_days?: number };
        Returns: {
          boundary: Json;
          bucket: string;
          category: string;
          district: string;
          events: Json;
          kind: string;
          lat: number;
          lng: number;
          name: string;
          open_checkin: boolean;
          university_id: string;
          university_name: string;
          university_ref: string;
          venue_id: string;
        }[];
      };
      forget_number: { Args: { target_user_id: string }; Returns: undefined };
      friends_add_from_room: {
        Args: { target_history_id: string; target_user_id: string };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_incoming_venue_chat: {
        Args: { target_user_id: string };
        Returns: {
          birth_date: string;
          created_at: string;
          display_name: string;
          photo_path: string;
          request_id: string;
          venue_name: string;
        }[];
      };
      friends_mutual: {
        Args: { target_public_id: string; viewer: string };
        Returns: {
          display_name: string;
          photo_path: string;
          public_id: string;
        }[];
      };
      friends_of: {
        Args: { viewer: string };
        Returns: {
          display_name: string;
          last_message_at: string;
          photo_path: string;
          public_id: string;
          since: string;
          thread_id: string;
          unread: boolean;
        }[];
      };
      friends_remove: {
        Args: {
          report_reason?: string;
          target_public_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      friends_request: {
        Args: { target_history_id: string; target_user_id: string };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_district_chat: {
        Args: {
          daily_max: number;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_lobby: {
        Args: {
          daily_max: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_shared_profile: {
        Args: {
          daily_max: number;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_username: {
        Args: { daily_max: number; target_ref: string; target_user_id: string };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_venue_chat: {
        Args: {
          daily_max: number;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_venue_post: {
        Args: {
          daily_max: number;
          target_post_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_request_venue_reaction: {
        Args: { daily_max: number; target_ref: string; target_user_id: string };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_respond: {
        Args: {
          accept: boolean;
          target_request_id: string;
          target_user_id: string;
        };
        Returns: {
          other_user_id: string;
          outcome: string;
        }[];
      };
      friends_sent: {
        Args: { viewer: string };
        Returns: {
          id: string;
          sent_at: string;
          to_name: string;
        }[];
      };
      friends_withdraw: {
        Args: { target_press_id: string; target_user_id: string };
        Returns: string;
      };
      friends_withdraw_add: {
        Args: { target_history_id: string; target_user_id: string };
        Returns: string;
      };
      gecit_answer: {
        Args: {
          choice: number;
          retry_minutes?: number;
          target_day: string;
          target_slot?: number;
          target_user_id: string;
        };
        Returns: {
          correct: boolean;
        }[];
      };
      gecit_state: {
        Args: { retry_minutes: number; target_user_id: string };
        Returns: {
          day: string;
          gate: string;
          options: string[];
          prompt: string;
          retry_at: string;
          slot: number;
        }[];
      };
      gifts_equip: {
        Args: { target_accessory_id: string; target_user_id: string };
        Returns: string;
      };
      gifts_login: {
        Args: {
          logins_per_pack: number;
          open_packs?: string[];
          target_user_id: string;
          today: string;
        };
        Returns: Json;
      };
      gifts_open: {
        Args: {
          target_accessory_id: string;
          target_pack: string;
          target_user_id: string;
        };
        Returns: string;
      };
      gifts_unequip: { Args: { target_user_id: string }; Returns: string };
      gifts_wear: {
        Args: { target_accessory_ids: string[]; target_user_id: string };
        Returns: string;
      };
      has_profile_photo: { Args: { target_user_id: string }; Returns: boolean };
      history_photos_for: {
        Args: { target_user_id: string };
        Returns: {
          history_id: string;
          photo_path: string;
        }[];
      };
      history_report_photo: {
        Args: { target_history_id: string; target_user_id: string };
        Returns: string;
      };
      kankiciz_commit: {
        Args: {
          clock: string;
          new_secret: Json;
          new_state: Json;
          read_rev: number;
          read_session_id: string;
          read_state: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      kankiciz_pregame_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kankiciz_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kankiciz_start: {
        Args: {
          new_secret: Json;
          new_state: Json;
          read_pregame: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      kaupholl_commit: {
        Args: {
          clock: string;
          new_secret: Json;
          new_state: Json;
          read_rev: number;
          read_session_id: string;
          read_state: Json;
          round_stats: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      kaupholl_note_exhausted: { Args: never; Returns: undefined };
      kaupholl_pool: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kaupholl_pregame_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kaupholl_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kaupholl_start: {
        Args: {
          new_secret: Json;
          new_state: Json;
          read_pregame: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      kibrit_advance: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_draw: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_next: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_ready: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_skip: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_start: {
        Args: {
          round_limit?: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_to_vote: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      kibrit_view: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      kibrit_vote: {
        Args: {
          at_rev: number;
          at_step: number;
          target_room_id: string;
          target_session_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      kibrit_write: {
        Args: {
          at_rev: number;
          at_step: number;
          new_body: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      lobby_mute: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: string;
      };
      lobby_opener_photos: {
        Args: { room_ids: string[]; viewer: string };
        Returns: {
          photo_path: string;
          room_id: string;
        }[];
      };
      lobby_profile_owner: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: string;
      };
      media_search_rate_hit: {
        Args: {
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: undefined;
      };
      moderation_hide: {
        Args: {
          new_note?: string;
          target_id: string;
          target_kind: string;
          target_report_id?: string;
          target_user_id: string;
        };
        Returns: string;
      };
      moderation_report_target: {
        Args: {
          new_action: string;
          new_note?: string;
          target_report_id: string;
          target_user_id: string;
        };
        Returns: string;
      };
      move_profile_photo: {
        Args: { new_path: string; old_path: string };
        Returns: number;
      };
      my_blocks: {
        Args: never;
        Returns: {
          blocked_alias: string;
          created_at: string;
          id: string;
        }[];
      };
      my_history_friends: {
        Args: never;
        Returns: {
          history_id: string;
          public_id: string;
        }[];
      };
      my_incoming_requests: {
        Args: never;
        Returns: {
          concept: string;
          created_at: string;
          history_id: string;
          other_alias: string;
          other_headcount: number;
          played_at: string;
          request_id: string;
        }[];
      };
      my_notifications: {
        Args: { target_user_id: string };
        Returns: {
          birth_date: string;
          created_at: string;
          display_name: string;
          expires_at: string;
          history_id: string;
          item_id: string;
          kind: string;
          other_alias: string;
          phones: number;
          photo_path: string;
          public_id: string;
          room_name: string;
          source: string;
          status: string;
          venue_name: string;
        }[];
      };
      my_sent_requests: {
        Args: never;
        Returns: {
          concept: string;
          created_at: string;
          history_id: string;
          other_alias: string;
          played_at: string;
          status: string;
        }[];
      };
      my_sent_venue_chat_requests: {
        Args: never;
        Returns: {
          created_at: string;
          status: string;
          to_name: string;
          venue_name: string;
        }[];
      };
      phone_is_banned: { Args: { target_phone: string }; Returns: boolean };
      profile_counts: {
        Args: { target_user_id: string };
        Returns: {
          friends: number;
          score: number;
          shareable: boolean;
        }[];
      };
      profile_save_look: {
        Args: {
          new_look: string;
          read_look: string;
          target_accessory_ids: string[];
          target_user_id: string;
        };
        Returns: string;
      };
      profile_set_look: {
        Args: { new_look: string; read_look: string; target_user_id: string };
        Returns: string;
      };
      profile_upload_forget: {
        Args: { gone_paths: string[]; target_user_id: string };
        Returns: undefined;
      };
      profile_upload_issue: {
        Args: {
          max_open: number;
          new_path: string;
          target_user_id: string;
          upload_kind: string;
          url_seconds: number;
        };
        Returns: {
          expired_paths: string[];
          limited: boolean;
          previous_path: string;
        }[];
      };
      profile_view: {
        Args: { target_public_id: string; viewer: string };
        Returns: {
          bio: string;
          display_name: string;
          is_self: boolean;
          photo_hidden: boolean;
          photo_path: string;
          public_id: string;
          user_id: string;
        }[];
      };
      push_device_register: {
        Args: {
          daily_max: number;
          new_key_hash: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      push_feed_people_hidden: {
        Args: { people: string[]; target_user_id: string };
        Returns: string[];
      };
      push_feed_posts_shown: {
        Args: { target_post_ids: string[]; target_user_id: string };
        Returns: string[];
      };
      push_feed_reaction_target: {
        Args: { actor_id: string; target_post_id: string };
        Returns: {
          is_reply: boolean;
          open_post_id: string;
          owner_body: string;
          recipient_id: string;
        }[];
      };
      push_feed_targets: {
        Args: { target_post_id: string };
        Returns: {
          owner_body: string;
          owner_post_id: string;
          recipient_id: string;
          role: string;
        }[];
      };
      push_mark_due: {
        Args: {
          min_seconds: number;
          target_group: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      reaction_rate_hit: {
        Args: {
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: undefined;
      };
      record_banned_phone: {
        Args: { target_user_id: string };
        Returns: undefined;
      };
      refresh_capsule_nick: {
        Args: { min_days: number; new_nick: string; target_user_id: string };
        Returns: {
          age_confirmed_at: string;
          bio: string | null;
          birth_date: string | null;
          capsule_look: string | null;
          capsule_nick: string | null;
          capsule_nick_changed_at: string | null;
          cover_hidden_at: string | null;
          cover_path: string | null;
          cover_pending_path: string | null;
          created_at: string;
          default_participation: string;
          display_name: string | null;
          fav_film_id: number | null;
          fav_film_kind: string | null;
          fav_film_native: boolean | null;
          fav_film_poster_path: string | null;
          fav_film_rating: number | null;
          fav_film_runtime: number | null;
          fav_film_theme: string | null;
          fav_film_title: string | null;
          fav_film_votes: number | null;
          fav_film_year: number | null;
          fav_song_art_path: string | null;
          fav_song_artist: string | null;
          fav_song_id: number | null;
          fav_song_kind: string | null;
          fav_song_native: boolean | null;
          fav_song_title: string | null;
          fav_song_url: string | null;
          fav_song_year: number | null;
          gender: string | null;
          has_birth_date: boolean | null;
          has_gender: boolean | null;
          id: string;
          kimya_round: string[] | null;
          kimya_round_open: boolean;
          kimya_traits: string[] | null;
          kvkk_accepted_at: string;
          kvkk_version: string;
          location_consent_at: string | null;
          location_consent_version: string | null;
          notifications_seen_at: string | null;
          notify_dm: boolean;
          notify_feed: boolean;
          notify_friend_requests: boolean;
          notify_invites: boolean;
          photo_hidden_at: string | null;
          photo_path: string | null;
          photo_pending_path: string | null;
          public_id: string;
          push_token: string | null;
          share_profile: boolean;
          terms_accepted_at: string;
          terms_version: string;
          upload_paths: Json;
        };
        SetofOptions: {
          from: '*';
          to: 'profiles';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      remote_cancel: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: string;
      };
      remote_match_for: { Args: { target_room_id: string }; Returns: Json };
      remote_search: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: string;
      };
      remote_start: {
        Args: {
          new_secret: Json;
          new_state: Json;
          read_teams: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      remote_start_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      room_chat_extras: {
        Args: { target_room_id: string };
        Returns: {
          message_id: string;
          reactions: Json;
          reply_to: Json;
        }[];
      };
      room_exit_removed: { Args: { target_room_id: string }; Returns: boolean };
      room_member_profiles: {
        Args: { target_room_id: string };
        Returns: {
          public_id: string;
          session_id: string;
        }[];
      };
      rooms_answer_invite: {
        Args: {
          accept: boolean;
          target_invite_id: string;
          target_user_id: string;
        };
        Returns: {
          invite: Database['public']['Tables']['table_invites']['Row'];
          left_room_id: string;
        }[];
      };
      rooms_call: {
        Args: {
          calling: boolean;
          cooldown_seconds: number;
          target_room_id: string;
          target_user_id: string;
          ttl_seconds: number;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_create: {
        Args: {
          in_lobby?: boolean;
          new_game_tag?: string;
          new_icon?: string;
          new_intent?: string;
          new_words?: string;
          show_owner?: boolean;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_end: {
        Args: { target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_end_game: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_invite: {
        Args: {
          friend_public_id: string;
          hourly_max: number;
          target_room_id: string;
          target_user_id: string;
          ttl_seconds: number;
        };
        Returns: {
          created_at: string;
          expires_at: string;
          from_session_id: string;
          id: string;
          phones: number;
          responded_at: string | null;
          room_id: string;
          room_name: string | null;
          status: string;
          to_user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'table_invites';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      rooms_leave: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_leave_game: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_open_game: {
        Args: {
          new_concept: string;
          same_picks?: boolean;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_pick: {
        Args: {
          new_pick?: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_remove: {
        Args: {
          target_room_id: string;
          target_session_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_request_join: {
        Args: {
          as_member?: boolean;
          max_per_hour: number;
          target_room_id: string;
          target_user_id: string;
          ttl_seconds: number;
        };
        Returns: {
          as_member: boolean;
          created_at: string;
          expires_at: string;
          id: string;
          requester_alias: string;
          requester_headcount: number | null;
          requester_phones: number;
          requester_profiled: boolean;
          requester_room_id: string | null;
          requester_session_id: string;
          responded_at: string | null;
          room_id: string;
          status: string;
        };
        SetofOptions: {
          from: '*';
          to: 'join_requests';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_request_profile_owner: {
        Args: { target_request_id: string; target_user_id: string };
        Returns: string;
      };
      rooms_reroll_name: {
        Args: {
          max_rerolls: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_respond: {
        Args: {
          accept: boolean;
          target_request_id: string;
          target_user_id: string;
        };
        Returns: {
          as_member: boolean;
          created_at: string;
          expires_at: string;
          id: string;
          requester_alias: string;
          requester_headcount: number | null;
          requester_phones: number;
          requester_profiled: boolean;
          requester_room_id: string | null;
          requester_session_id: string;
          responded_at: string | null;
          room_id: string;
          status: string;
        };
        SetofOptions: {
          from: '*';
          to: 'join_requests';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_set_icon: {
        Args: {
          new_icon: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_set_visibility: {
        Args: {
          in_lobby: boolean;
          new_game_tag?: string;
          new_intent?: string;
          new_words?: string;
          show_owner?: boolean;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_shuffle: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      rooms_vote: {
        Args: {
          new_concept?: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      safety_attach_cover_copy: {
        Args: {
          cover: string;
          reported_cover_path: string;
          target_public_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      safety_block: {
        Args: {
          target_room_id: string;
          target_session_id?: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      safety_block_district_chat: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_block_friend: {
        Args: {
          report_reason?: string;
          target_public_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      safety_block_friend_request: {
        Args: { target_request_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_block_history: {
        Args: {
          photo?: string;
          report_reason?: string;
          reported_photo_path?: string;
          target_history_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_block_lobby: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_block_shared_profile: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_block_venue_capsule: {
        Args: {
          keep_days: number;
          label: string;
          target_answer_id?: string;
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      safety_block_venue_chat: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_block_venue_post: {
        Args: { target_post_id: string; target_user_id: string };
        Returns: boolean;
      };
      safety_report: {
        Args: {
          new_reason: string;
          target_room_id: string;
          target_session_id?: string;
          target_user_id: string;
        };
        Returns: string;
      };
      safety_report_district_chat: {
        Args: {
          hide_after: number;
          new_reason: string;
          snapshot_size: number;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: string;
      };
      safety_report_dm: {
        Args: {
          new_reason: string;
          target_thread_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      safety_report_friend_request: {
        Args: {
          new_reason: string;
          target_request_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_history: {
        Args: {
          new_reason: string;
          photo?: string;
          reported_photo_path?: string;
          target_history_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_kibrit_paper: {
        Args: {
          new_reason: string;
          target_paper_id: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_lobby: {
        Args: {
          new_reason: string;
          photo?: string;
          reported_photo_path?: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_profile: {
        Args: {
          new_reason: string;
          photo?: string;
          reported_photo_path?: string;
          target_public_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_room_message: {
        Args: {
          new_reason: string;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_shared_profile: {
        Args: {
          new_reason: string;
          photo?: string;
          reported_photo_path?: string;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_venue_capsule: {
        Args: {
          hide_after: number;
          keep_days: number;
          new_reason: string;
          target_answer_id?: string;
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      safety_report_venue_chat: {
        Args: {
          hide_after: number;
          new_reason: string;
          snapshot_size: number;
          target_message_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_report_venue_post: {
        Args: {
          hide_after: number;
          new_reason: string;
          target_post_id: string;
          target_user_id: string;
        };
        Returns: boolean;
      };
      safety_unblock: {
        Args: { target_block_id: string; target_user_id: string };
        Returns: boolean;
      };
      sahtekar_advance: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sahtekar_guess: {
        Args: {
          at_step: number;
          guessed_right: boolean;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sahtekar_guess_word: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: string;
      };
      sahtekar_ready: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sahtekar_said: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sahtekar_start: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sahtekar_view: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      sahtekar_vote: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_session_ids: string[];
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_checkin_identity: {
        Args: { new_mode: string; target_user_id: string };
        Returns: {
          checkin_key: string | null;
          created_at: string;
          ended_at: string | null;
          expires_at: string;
          gps_accuracy_m: number | null;
          id: string;
          identity_mode: string;
          identity_switches: number;
          participation: string;
          renewal_due: boolean;
          renewed: boolean;
          spot_id: string | null;
          status: string;
          user_id: string;
          venue_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'table_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      shared_kanki_meet: {
        Args: { target_thread_id: string; viewer: string };
        Returns: {
          born: boolean;
          friend_film_kind: string;
          friend_ready: boolean;
          friend_song_kind: string;
          nights: number;
          own_film_kind: string;
          own_song_kind: string;
          tonight: boolean;
          viewer_ready: boolean;
          viewers_film: boolean;
        }[];
      };
      signum_commit: {
        Args: {
          new_secret: Json;
          new_state: Json;
          notify_team: string;
          player_action: boolean;
          read_rev: number;
          read_state: Json;
          seat_role: string;
          seat_team: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      signum_pregame_commit: {
        Args: {
          new_signum: Json;
          read_is_owner: boolean;
          read_pregame: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      signum_pregame_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      signum_read: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      signum_read_ended: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      signum_start: {
        Args: {
          new_secret: Json;
          new_state: Json;
          read_pregame: Json;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      sprengja_advance: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_light: {
        Args: {
          at_round: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_pass: {
        Args: {
          at_round: number;
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: string;
      };
      sprengja_poll: {
        Args: {
          at_round: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      sprengja_ready: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_reveal: {
        Args: {
          at_round: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_shuffle: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_start: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sprengja_take_over: {
        Args: {
          at_round: number;
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      start_paced_table_session: {
        Args: {
          accuracy_m?: number;
          consent_version: string;
          daily_venues: number;
          hourly_max: number;
          max_kmh: number;
          new_checkin_key?: string;
          new_spot_id?: string;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: {
          checkin_key: string | null;
          created_at: string;
          ended_at: string | null;
          expires_at: string;
          gps_accuracy_m: number | null;
          id: string;
          identity_mode: string;
          identity_switches: number;
          participation: string;
          renewal_due: boolean;
          renewed: boolean;
          spot_id: string | null;
          status: string;
          user_id: string;
          venue_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'table_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      start_table_session: {
        Args: {
          accuracy_m?: number;
          consent_version: string;
          new_checkin_key?: string;
          new_spot_id?: string;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: {
          checkin_key: string | null;
          created_at: string;
          ended_at: string | null;
          expires_at: string;
          gps_accuracy_m: number | null;
          id: string;
          identity_mode: string;
          identity_switches: number;
          participation: string;
          renewal_due: boolean;
          renewed: boolean;
          spot_id: string | null;
          status: string;
          user_id: string;
          venue_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'table_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      table_people: {
        Args: { target_room_id: string };
        Returns: {
          alias: string;
          is_owner: boolean;
          joined_at: string;
          look: string;
          profiled: boolean;
          session_id: string;
        }[];
      };
      table_vote_counts: {
        Args: { target_room_id: string };
        Returns: {
          concept: string;
          mine: boolean;
          votes: number;
        }[];
      };
      tabu_advance: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tabu_begin_turn: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tabu_mark: {
        Args: {
          at_step: number;
          index: number;
          result: string;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tabu_next: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tabu_start: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      tabu_turn_cards: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          card_index: number;
          forbidden: string[];
          turn_no: number;
          word: string;
        }[];
      };
      test_bot_add: {
        Args: { target_bot: string; target_owner: string };
        Returns: undefined;
      };
      test_bots_of: {
        Args: { target_owner: string };
        Returns: {
          room_id: string;
          session_id: string;
          user_id: string;
        }[];
      };
      test_bots_vampir: { Args: { target_room_id: string }; Returns: number };
      user_stats: {
        Args: { target_user_id: string };
        Returns: {
          distinct_tables: number;
          games: number;
          voice_tabu_wins: number;
        }[];
      };
      username_check: {
        Args: { daily_max: number; target_name: string; target_user_id: string };
        Returns: string;
      };
      username_find: {
        Args: { daily_max: number; target_name: string; viewer: string };
        Returns: {
          display_name: string;
          friend_public_id: string;
          outcome: string;
          photo_path: string;
          ref: string;
          requested: boolean;
        }[];
      };
      username_of: {
        Args: { target_user_id: string };
        Returns: {
          changed_at: string;
          findable: boolean;
          name: string;
        }[];
      };
      username_set: {
        Args: {
          change_days: number;
          daily_max: number;
          new_findable: boolean;
          new_name: string;
          refused: boolean;
          target_user_id: string;
        };
        Returns: string;
      };
      vampir_advance: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      vampir_begin: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      vampir_pick: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_session_id: string;
          target_user_id: string;
        };
        Returns: Json;
      };
      vampir_ready: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      vampir_start: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      vampir_to_vote: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      vampir_view: {
        Args: { target_room_id: string; target_user_id: string };
        Returns: Json;
      };
      vampir_vote: {
        Args: {
          at_step: number;
          target_room_id: string;
          target_session_id: string;
          target_user_id: string;
        };
        Returns: {
          call_at: string | null;
          call_ends_at: string | null;
          closed_at: string | null;
          concept: string | null;
          created_at: string;
          game_started_at: string | null;
          game_state: Json;
          game_tag: string | null;
          icon: string | null;
          id: string;
          intent: string | null;
          last_activity_at: string;
          lobby_words: string | null;
          name: string | null;
          name_rerolls: number;
          owner_session_id: string;
          owner_shown: boolean;
          phones: number;
          spot_id: string | null;
          status: string;
          venue_id: string;
          visibility: string;
          waiting_since: string;
        };
        SetofOptions: {
          from: '*';
          to: 'rooms';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      venue_buddy_lively: {
        Args: { target_venue_id: string };
        Returns: boolean;
      };
      venue_capsule_answer: {
        Args: {
          keep_days: number;
          max_answers: number;
          max_daily: number;
          new_body: string;
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      venue_capsule_answer_delete: {
        Args: { target_answer_id: string; target_user_id: string };
        Returns: undefined;
      };
      venue_capsule_answers_for: {
        Args: {
          keep_days: number;
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: {
          body: string;
          days_ago: number;
          from_me: boolean;
          id: string;
        }[];
      };
      venue_capsule_delete: {
        Args: { target_capsule_id: string; target_user_id: string };
        Returns: undefined;
      };
      venue_capsule_leave: {
        Args: {
          keep_days: number;
          max_daily: number;
          max_live: number;
          new_body: string;
          new_client_id: string;
          new_kind: string;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: string;
      };
      venue_capsule_open: {
        Args: {
          keep_days: number;
          max_answers: number;
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: {
          body: string;
          days_ago: number;
          id: string;
          kind: string;
        }[];
      };
      venue_capsule_seen: {
        Args: {
          answer_ids: string[];
          target_capsule_id: string;
          target_user_id: string;
        };
        Returns: undefined;
      };
      venue_capsule_waiting: {
        Args: {
          keep_days: number;
          max_answers: number;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: {
          days_ago: number;
          id: string;
          kind: string;
        }[];
      };
      venue_capsules_mine: {
        Args: { keep_days: number; target_user_id: string };
        Returns: {
          answers: number;
          body: string;
          days_ago: number;
          fresh: number;
          id: string;
          kind: string;
          sealed: boolean;
          venue_name: string;
        }[];
      };
      venue_chat_calls_for: {
        Args: { target_user_id: string; target_venue_id: string };
        Returns: {
          called_at: string;
          ends_at: string;
          game_tag: string;
          room_id: string;
        }[];
      };
      venue_chat_delete: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      venue_chat_mute: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      venue_chat_mutes_of: {
        Args: { target_user_id: string };
        Returns: {
          created_at: string;
          id: string;
          label: string;
          look: string;
          profiled: boolean;
        }[];
      };
      venue_chat_page: {
        Args: { before?: string; page_size?: number; target_venue_id: string };
        Returns: {
          body: string;
          created_at: string;
          display_name: string;
          from_me: boolean;
          id: string;
          profiled: boolean;
          sender_alias: string;
        }[];
      };
      venue_chat_page_for: {
        Args: {
          after?: string;
          before?: string;
          page_size?: number;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: {
          body: string;
          created_at: string;
          display_name: string;
          from_me: boolean;
          id: string;
          photo_path: string;
          profiled: boolean;
          reactions: Json;
          reply_to: Json;
          sender_alias: string;
          sender_key: string;
          sender_look: string;
        }[];
      };
      venue_chat_profile_owner: {
        Args: { target_message_id: string; target_user_id: string };
        Returns: string;
      };
      venue_chat_react: {
        Args: {
          new_emoji: string;
          target_message_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          changed: boolean;
          venue_id: string;
        }[];
      };
      venue_chat_send_once: {
        Args: {
          expected_identity: string;
          min_interval_ms: number;
          new_body: string;
          new_client_id?: string;
          reply_to?: string;
          target_user_id: string;
          target_venue_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          message_id: string;
          replayed: boolean;
        }[];
      };
      venue_chat_topics: {
        Args: { target_venue_id: string };
        Returns: string[];
      };
      venue_chat_unmute: {
        Args: { target_mute_id: string; target_user_id: string };
        Returns: undefined;
      };
      venue_contains: {
        Args: {
          lat: number;
          lng: number;
          radius_m: number;
          target_venue_id: string;
          tolerance_m: number;
        };
        Returns: boolean;
      };
      venue_feed_delete: {
        Args: { target_post_id: string; target_user_id: string };
        Returns: string;
      };
      venue_feed_like: {
        Args: {
          liked: boolean;
          new_kind?: string;
          target_post_id: string;
          target_user_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          changed: boolean;
          post_venue_id: string;
        }[];
      };
      venue_feed_mine_for: {
        Args: { before?: string; page_size?: number; target_user_id: string };
        Returns: {
          body: string;
          created_at: string;
          id: string;
          likes: number;
          my_reaction: string;
          quotes: number;
          replies: number;
          top_reactions: string[];
          venue_id: string;
          venue_name: string;
        }[];
      };
      venue_feed_mute: {
        Args: { target_post_id: string; target_user_id: string };
        Returns: string;
      };
      venue_feed_own_reactions: {
        Args: {
          page_size: number;
          target_post_id: string;
          target_user_id: string;
        };
        Returns: {
          birth_date: string;
          created_at: string;
          display_name: string;
          friend: boolean;
          kind: string;
          photo_path: string;
          ref: string;
          sent_id: string;
          total: number;
        }[];
      };
      venue_feed_page_for: {
        Args: {
          before?: string;
          before_id?: string;
          page_size?: number;
          target_user_id: string;
          target_venue_id: string;
        };
        Returns: {
          body: string;
          created_at: string;
          display_name: string;
          from_me: boolean;
          id: string;
          last_reply_body: string;
          last_reply_created_at: string;
          last_reply_name: string;
          last_reply_photo_path: string;
          liked: boolean;
          likes: number;
          my_reaction: string;
          photo_path: string;
          quote_body: string;
          quote_created_at: string;
          quote_display_name: string;
          quote_gone: boolean;
          quote_id: string;
          quote_photo_path: string;
          quotes: number;
          replies: number;
          top_reactions: string[];
        }[];
      };
      venue_feed_post_once: {
        Args: {
          answer_of?: string;
          min_interval_ms: number;
          new_body: string;
          new_client_id?: string;
          quote_of?: string;
          reply_to?: string;
          target_user_id: string;
          target_venue_id: string;
          window_max: number;
          window_seconds: number;
        };
        Returns: {
          post_id: string;
          replayed: boolean;
        }[];
      };
      venue_feed_reactions_for: {
        Args: {
          page_size: number;
          target_post_id: string;
          target_user_id: string;
        };
        Returns: {
          created_at: string;
          display_name: string;
          kind: string;
          photo_path: string;
          reactor_id: string;
          total: number;
        }[];
      };
      venue_feed_replies_for: {
        Args: {
          before?: string;
          before_id?: string;
          page_size?: number;
          target_post_id: string;
          target_user_id: string;
        };
        Returns: {
          answer_body: string;
          answer_display_name: string;
          answer_gone: boolean;
          answer_id: string;
          body: string;
          created_at: string;
          display_name: string;
          from_me: boolean;
          id: string;
          liked: boolean;
          likes: number;
          my_reaction: string;
          photo_path: string;
          top_reactions: string[];
        }[];
      };
      venue_feed_today_for: {
        Args: { target_user_id: string; target_venue_id: string };
        Returns: number;
      };
      venue_post_profile_owner: {
        Args: { target_post_id: string; target_user_id: string };
        Returns: string;
      };
      venue_tables: {
        Args: { target_venue_id: string };
        Returns: {
          game_tag: string;
          icon: string;
          intent: string;
          name: string;
          open: boolean;
          opener_look: string;
          opener_name: string;
          opener_profiled: boolean;
          phones: number;
          room_id: string;
          spot_id: string;
          spot_name: string;
          waiting_since: string;
          words: string;
        }[];
      };
      venue_week_games: {
        Args: { target_venue_id: string };
        Returns: {
          concept: string;
          plays: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
