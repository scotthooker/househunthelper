import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

interface Hunt {
  readonly id: string;
  readonly name: string;
  readonly invite_code: string;
  readonly created_by: string;
  readonly created_at: string;
  readonly updated_at: string;
}

interface HuntMember {
  readonly hunt_id: string;
  readonly user_id: string;
  readonly role: 'owner' | 'member';
  readonly joined_at: string;
  readonly profiles?: {
    readonly display_name: string | null;
    readonly avatar_url: string | null;
  };
}

interface HuntState {
  readonly currentHunt: Hunt | null;
  readonly members: readonly HuntMember[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly setCurrentHunt: (hunt: Hunt | null) => void;
  readonly setMembers: (members: readonly HuntMember[]) => void;
  readonly setLoading: (loading: boolean) => void;
  readonly clearHunt: () => void;
  readonly createHunt: (name: string, userId: string) => Promise<Hunt>;
  readonly fetchUserHunt: (userId: string) => Promise<void>;
  readonly joinHunt: (inviteCode: string) => Promise<void>;
}

export const useHuntStore = create<HuntState>()((set) => ({
  currentHunt: null,
  members: [],
  loading: false,
  error: null,

  setCurrentHunt: (hunt) => set({ currentHunt: hunt }),
  setMembers: (members) => set({ members }),
  setLoading: (loading) => set({ loading }),
  clearHunt: () => set({ currentHunt: null, members: [] }),

  createHunt: async (name, userId) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from('hunts')
      .insert({ name, created_by: userId })
      .select()
      .single();

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    set({ currentHunt: data, loading: false });
    return data;
  },

  fetchUserHunt: async (userId) => {
    set({ loading: true, error: null });

    const { data: memberRows, error: memberError } = await supabase
      .from('hunt_members')
      .select('hunt_id')
      .eq('user_id', userId)
      .limit(1);

    if (memberError || !memberRows?.length) {
      set({ loading: false, currentHunt: null });
      return;
    }

    const huntId = memberRows[0].hunt_id;

    const { data: hunt, error: huntError } = await supabase
      .from('hunts')
      .select('*')
      .eq('id', huntId)
      .single();

    if (huntError) {
      set({ loading: false, error: huntError.message });
      return;
    }

    const { data: members } = await supabase
      .from('hunt_members')
      .select('*, profiles(display_name, avatar_url)')
      .eq('hunt_id', huntId);

    set({
      currentHunt: hunt,
      members: members ?? [],
      loading: false,
    });
  },

  joinHunt: async (inviteCode) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase.rpc('join_hunt_by_code', {
      p_invite_code: inviteCode,
    });

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    const { data: hunt } = await supabase
      .from('hunts')
      .select('*')
      .eq('id', data)
      .single();

    if (hunt) {
      set({ currentHunt: hunt, loading: false });
    }
  },
}));
