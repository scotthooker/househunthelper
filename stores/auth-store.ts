import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';

interface Profile {
  readonly id: string;
  readonly display_name: string | null;
  readonly avatar_url: string | null;
}

interface AuthState {
  readonly session: Session | null;
  readonly profile: Profile | null;
  readonly loading: boolean;
  readonly setSession: (session: Session | null) => void;
  readonly setProfile: (profile: Profile | null) => void;
  readonly setLoading: (loading: boolean) => void;
  readonly clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  session: null,
  profile: null,
  loading: true,
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setLoading: (loading) => set({ loading }),
  clearAuth: () => set({ session: null, profile: null }),
}));
