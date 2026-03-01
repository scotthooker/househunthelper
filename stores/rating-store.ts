import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

interface RatingRow {
  readonly id: string;
  readonly property_id: string;
  readonly hunt_id: string;
  readonly user_id: string;
  readonly criterion: string;
  readonly score: number;
  readonly created_at: string;
  readonly updated_at: string;
}

interface RatingState {
  readonly myRatings: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly partnerRatings: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly hasPartnerRated: Readonly<Record<string, boolean>>;
  readonly loading: boolean;
  readonly error: string | null;
  readonly submitRatings: (
    propertyId: string,
    userId: string,
    ratings: Readonly<Record<string, number>>,
  ) => Promise<void>;
  readonly fetchMyRatings: (propertyId: string, userId: string) => Promise<void>;
  readonly fetchPartnerRatings: (propertyId: string, userId: string) => Promise<void>;
  readonly canReveal: (propertyId: string) => boolean;
  readonly clearRatings: () => void;
}

function rowsToScoreMap(
  rows: readonly RatingRow[],
): Readonly<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const row of rows) {
    result[row.criterion] = row.score;
  }
  return result;
}

export const useRatingStore = create<RatingState>()((set, get) => ({
  myRatings: {},
  partnerRatings: {},
  hasPartnerRated: {},
  loading: false,
  error: null,

  submitRatings: async (propertyId, userId, ratings) => {
    set({ loading: true, error: null });

    const rows = Object.entries(ratings).map(([criterion, score]) => ({
      property_id: propertyId,
      user_id: userId,
      criterion,
      score,
    }));

    const { error } = await supabase
      .from('ratings')
      .upsert(rows, { onConflict: 'property_id,user_id,criterion' });

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    set((state) => ({
      myRatings: { ...state.myRatings, [propertyId]: { ...ratings } },
      loading: false,
    }));
  },

  fetchMyRatings: async (propertyId, userId) => {
    set({ loading: true, error: null });

    const { data, error } = await supabase
      .from('ratings')
      .select('*')
      .eq('property_id', propertyId)
      .eq('user_id', userId);

    if (error) {
      set({ loading: false, error: error.message });
      return;
    }

    const rows = (data ?? []) as readonly RatingRow[];
    const scoreMap = rowsToScoreMap(rows);

    set((state) => ({
      myRatings:
        Object.keys(scoreMap).length > 0
          ? { ...state.myRatings, [propertyId]: scoreMap }
          : state.myRatings,
      loading: false,
    }));
  },

  fetchPartnerRatings: async (propertyId, userId) => {
    set({ loading: true, error: null });

    const { data, error } = await supabase
      .from('ratings')
      .select('*')
      .eq('property_id', propertyId);

    if (error) {
      set({ loading: false, error: error.message });
      return;
    }

    const rows = (data ?? []) as readonly RatingRow[];
    const partnerRows = rows.filter((r) => r.user_id !== userId);
    const partnerHasRated = partnerRows.length > 0;

    const currentMyRatings = get().myRatings;
    const userHasRated =
      currentMyRatings[propertyId] !== undefined &&
      Object.keys(currentMyRatings[propertyId]).length > 0;

    if (partnerHasRated && userHasRated) {
      const partnerScoreMap = rowsToScoreMap(partnerRows);
      set((state) => ({
        hasPartnerRated: { ...state.hasPartnerRated, [propertyId]: true },
        partnerRatings: { ...state.partnerRatings, [propertyId]: partnerScoreMap },
        loading: false,
      }));
    } else {
      set((state) => ({
        hasPartnerRated: {
          ...state.hasPartnerRated,
          [propertyId]: partnerHasRated,
        },
        loading: false,
      }));
    }
  },

  canReveal: (propertyId) => {
    const state = get();
    const userHasRated =
      state.myRatings[propertyId] !== undefined &&
      Object.keys(state.myRatings[propertyId]).length > 0;
    const partnerHasRated = state.hasPartnerRated[propertyId] === true;
    return userHasRated && partnerHasRated;
  },

  clearRatings: () =>
    set({
      myRatings: {},
      partnerRatings: {},
      hasPartnerRated: {},
      error: null,
    }),
}));
