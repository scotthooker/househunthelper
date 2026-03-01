import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

export interface Comment {
  readonly id: string;
  readonly property_id: string;
  readonly hunt_id: string;
  readonly user_id: string;
  readonly parent_id: string | null;
  readonly body: string;
  readonly created_at: string;
  readonly updated_at: string;
}

interface CommentInsert {
  readonly property_id: string;
  readonly user_id: string;
  readonly body: string;
  readonly parent_id?: string;
}

interface CommentState {
  readonly comments: readonly Comment[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly fetchComments: (propertyId: string) => Promise<void>;
  readonly addComment: (
    propertyId: string,
    userId: string,
    body: string,
    parentId?: string,
  ) => Promise<void>;
  readonly clearComments: () => void;
}

export const useCommentStore = create<CommentState>()((set) => ({
  comments: [],
  loading: false,
  error: null,

  fetchComments: async (propertyId) => {
    set({ loading: true, error: null });

    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: true });

    if (error) {
      set({ loading: false, error: error.message });
      return;
    }

    set({ comments: data ?? [], loading: false });
  },

  addComment: async (propertyId, userId, body, parentId) => {
    set({ loading: true, error: null });

    const insertPayload: CommentInsert = parentId
      ? { property_id: propertyId, user_id: userId, body, parent_id: parentId }
      : { property_id: propertyId, user_id: userId, body };

    const { data, error } = await supabase
      .from('comments')
      .insert(insertPayload)
      .select()
      .single();

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    set((state) => ({
      comments: [...state.comments, data],
      loading: false,
    }));
  },

  clearComments: () => set({ comments: [], error: null }),
}));
