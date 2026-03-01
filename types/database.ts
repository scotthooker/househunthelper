export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          push_token: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          push_token?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          push_token?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      hunts: {
        Row: {
          id: string;
          name: string;
          invite_code: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          invite_code?: string;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'hunts_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      hunt_members: {
        Row: {
          hunt_id: string;
          user_id: string;
          role: 'owner' | 'member';
          joined_at: string;
        };
        Insert: {
          hunt_id: string;
          user_id: string;
          role?: 'owner' | 'member';
          joined_at?: string;
        };
        Update: {
          role?: 'owner' | 'member';
        };
        Relationships: [
          {
            foreignKeyName: 'hunt_members_hunt_id_fkey';
            columns: ['hunt_id'];
            isOneToOne: false;
            referencedRelation: 'hunts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'hunt_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      properties: {
        Row: {
          id: string;
          hunt_id: string;
          added_by: string;
          name: string;
          address: string | null;
          url: string | null;
          price: number | null;
          bedrooms: number | null;
          bathrooms: number | null;
          square_feet: number | null;
          notes: string | null;
          status: 'interested' | 'toured' | 'shortlisted' | 'offer' | 'rejected';
          gut_feeling: string | null;
          scraped_data: Record<string, unknown> | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hunt_id: string;
          added_by: string;
          name: string;
          address?: string | null;
          url?: string | null;
          price?: number | null;
          bedrooms?: number | null;
          bathrooms?: number | null;
          square_feet?: number | null;
          notes?: string | null;
          status?: 'interested' | 'toured' | 'shortlisted' | 'offer' | 'rejected';
          gut_feeling?: string | null;
          scraped_data?: Record<string, unknown> | null;
        };
        Update: {
          name?: string;
          address?: string | null;
          url?: string | null;
          price?: number | null;
          bedrooms?: number | null;
          bathrooms?: number | null;
          square_feet?: number | null;
          notes?: string | null;
          status?: 'interested' | 'toured' | 'shortlisted' | 'offer' | 'rejected';
          gut_feeling?: string | null;
          scraped_data?: Record<string, unknown> | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'properties_hunt_id_fkey';
            columns: ['hunt_id'];
            isOneToOne: false;
            referencedRelation: 'hunts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'properties_added_by_fkey';
            columns: ['added_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      ratings: {
        Row: {
          id: string;
          property_id: string;
          hunt_id: string;
          user_id: string;
          criterion: string;
          score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          hunt_id?: string;
          user_id: string;
          criterion: string;
          score: number;
        };
        Update: {
          score?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ratings_property_id_fkey';
            columns: ['property_id'];
            isOneToOne: false;
            referencedRelation: 'properties';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ratings_hunt_id_fkey';
            columns: ['hunt_id'];
            isOneToOne: false;
            referencedRelation: 'hunts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ratings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      comments: {
        Row: {
          id: string;
          property_id: string;
          hunt_id: string;
          user_id: string;
          parent_id: string | null;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          hunt_id?: string;
          user_id: string;
          parent_id?: string | null;
          body: string;
        };
        Update: {
          body?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comments_property_id_fkey';
            columns: ['property_id'];
            isOneToOne: false;
            referencedRelation: 'properties';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_hunt_id_fkey';
            columns: ['hunt_id'];
            isOneToOne: false;
            referencedRelation: 'hunts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
        ];
      };
      photos: {
        Row: {
          id: string;
          property_id: string;
          hunt_id: string;
          uploaded_by: string;
          storage_path: string;
          caption: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          hunt_id?: string;
          uploaded_by: string;
          storage_path: string;
          caption?: string | null;
        };
        Update: {
          caption?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'photos_property_id_fkey';
            columns: ['property_id'];
            isOneToOne: false;
            referencedRelation: 'properties';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'photos_hunt_id_fkey';
            columns: ['hunt_id'];
            isOneToOne: false;
            referencedRelation: 'hunts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'photos_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_hunt_member: {
        Args: { p_hunt_id: string };
        Returns: boolean;
      };
      join_hunt_by_code: {
        Args: { p_invite_code: string };
        Returns: string;
      };
    };
    Enums: {
      hunt_member_role: 'owner' | 'member';
      property_status: 'interested' | 'toured' | 'shortlisted' | 'offer' | 'rejected';
    };
  };
}
