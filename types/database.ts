export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          updated_at?: string;
        };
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
      };
    };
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
