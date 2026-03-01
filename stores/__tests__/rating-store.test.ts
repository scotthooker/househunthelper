jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      upsert: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

import { useRatingStore } from '../rating-store';
import { supabase } from '@/lib/supabase';

const PROPERTY_ID = 'prop-1';
const USER_ID = 'user-1';
const PARTNER_ID = 'user-2';

const mockMyRatingsRows = [
  { id: 'r1', property_id: PROPERTY_ID, hunt_id: 'h1', user_id: USER_ID, criterion: 'location', score: 4, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: 'r2', property_id: PROPERTY_ID, hunt_id: 'h1', user_id: USER_ID, criterion: 'size', score: 3, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: 'r3', property_id: PROPERTY_ID, hunt_id: 'h1', user_id: USER_ID, criterion: 'vibe', score: 5, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
];

const mockPartnerRatingsRows = [
  { id: 'r4', property_id: PROPERTY_ID, hunt_id: 'h1', user_id: PARTNER_ID, criterion: 'location', score: 5, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: 'r5', property_id: PROPERTY_ID, hunt_id: 'h1', user_id: PARTNER_ID, criterion: 'size', score: 2, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
];

function createMockChain(resolvedValue: { data: unknown; error: unknown }) {
  // Supabase query builders are PromiseLike - awaiting them resolves to { data, error }.
  // We make the chain thenable so `await chain.eq(...)` works correctly.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chain: any = {};
  chain.select = jest.fn().mockReturnValue(chain);
  chain.upsert = jest.fn().mockReturnValue(chain);
  chain.eq = jest.fn().mockReturnValue(chain);
  chain.order = jest.fn().mockReturnValue(chain);
  chain.then = (resolve: (v: unknown) => void) => resolve(resolvedValue);
  return chain;
}

beforeEach(() => {
  useRatingStore.setState({
    myRatings: {},
    partnerRatings: {},
    hasPartnerRated: {},
    loading: false,
    error: null,
  });
  jest.clearAllMocks();
});

describe('rating-store', () => {
  it('should initialize with empty state', () => {
    const state = useRatingStore.getState();
    expect(state.myRatings).toEqual({});
    expect(state.partnerRatings).toEqual({});
    expect(state.hasPartnerRated).toEqual({});
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should submit ratings via upsert and store them locally', async () => {
    const ratings: Record<string, number> = { location: 4, size: 3, vibe: 5 };

    const mockChain = createMockChain({ data: null, error: null });
    // Override order to just resolve (upsert doesn't chain to order)
    mockChain.upsert.mockResolvedValue({ data: null, error: null });

    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().submitRatings(PROPERTY_ID, USER_ID, ratings);

    expect(supabase.from).toHaveBeenCalledWith('ratings');
    expect(mockChain.upsert).toHaveBeenCalledWith(
      [
        { property_id: PROPERTY_ID, user_id: USER_ID, criterion: 'location', score: 4 },
        { property_id: PROPERTY_ID, user_id: USER_ID, criterion: 'size', score: 3 },
        { property_id: PROPERTY_ID, user_id: USER_ID, criterion: 'vibe', score: 5 },
      ],
      { onConflict: 'property_id,user_id,criterion' },
    );

    const state = useRatingStore.getState();
    expect(state.myRatings[PROPERTY_ID]).toEqual({ location: 4, size: 3, vibe: 5 });
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should fetch my ratings and populate myRatings', async () => {
    const mockChain = createMockChain({ data: mockMyRatingsRows, error: null });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().fetchMyRatings(PROPERTY_ID, USER_ID);

    expect(supabase.from).toHaveBeenCalledWith('ratings');
    expect(mockChain.select).toHaveBeenCalledWith('*');
    expect(mockChain.eq).toHaveBeenCalledWith('property_id', PROPERTY_ID);
    expect(mockChain.eq).toHaveBeenCalledWith('user_id', USER_ID);

    const state = useRatingStore.getState();
    expect(state.myRatings[PROPERTY_ID]).toEqual({ location: 4, size: 3, vibe: 5 });
    expect(state.loading).toBe(false);
  });

  it('should set hasPartnerRated but NOT expose partner scores when user has not rated', async () => {
    // User has NOT rated (myRatings is empty for this property)
    const allRatingsRows = [...mockPartnerRatingsRows];

    const mockChain = createMockChain({ data: allRatingsRows, error: null });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().fetchPartnerRatings(PROPERTY_ID, USER_ID);

    const state = useRatingStore.getState();
    expect(state.hasPartnerRated[PROPERTY_ID]).toBe(true);
    // Partner scores must NOT be exposed since user hasn't rated
    expect(state.partnerRatings[PROPERTY_ID]).toBeUndefined();
  });

  it('should expose partner scores when user has already rated (reveal)', async () => {
    // First, set the user's own ratings so the reveal mechanic is unlocked
    useRatingStore.setState({
      myRatings: { [PROPERTY_ID]: { location: 4, size: 3, vibe: 5 } },
    });

    const allRatingsRows = [...mockPartnerRatingsRows];

    const mockChain = createMockChain({ data: allRatingsRows, error: null });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().fetchPartnerRatings(PROPERTY_ID, USER_ID);

    const state = useRatingStore.getState();
    expect(state.hasPartnerRated[PROPERTY_ID]).toBe(true);
    // Partner scores ARE exposed because user has rated
    expect(state.partnerRatings[PROPERTY_ID]).toEqual({ location: 5, size: 2 });
  });

  it('should return correct canReveal value', () => {
    // Neither user nor partner has rated
    expect(useRatingStore.getState().canReveal(PROPERTY_ID)).toBe(false);

    // Only user has rated
    useRatingStore.setState({
      myRatings: { [PROPERTY_ID]: { location: 4 } },
      hasPartnerRated: {},
    });
    expect(useRatingStore.getState().canReveal(PROPERTY_ID)).toBe(false);

    // Only partner has rated
    useRatingStore.setState({
      myRatings: {},
      hasPartnerRated: { [PROPERTY_ID]: true },
    });
    expect(useRatingStore.getState().canReveal(PROPERTY_ID)).toBe(false);

    // Both have rated
    useRatingStore.setState({
      myRatings: { [PROPERTY_ID]: { location: 4 } },
      hasPartnerRated: { [PROPERTY_ID]: true },
    });
    expect(useRatingStore.getState().canReveal(PROPERTY_ID)).toBe(true);
  });

  it('should clear all ratings state', () => {
    useRatingStore.setState({
      myRatings: { [PROPERTY_ID]: { location: 4 } },
      partnerRatings: { [PROPERTY_ID]: { location: 5 } },
      hasPartnerRated: { [PROPERTY_ID]: true },
      error: 'some error',
    });

    useRatingStore.getState().clearRatings();

    const state = useRatingStore.getState();
    expect(state.myRatings).toEqual({});
    expect(state.partnerRatings).toEqual({});
    expect(state.hasPartnerRated).toEqual({});
    expect(state.error).toBeNull();
  });

  it('should set error when submitRatings fails', async () => {
    const mockChain = createMockChain({ data: null, error: null });
    mockChain.upsert.mockResolvedValue({ data: null, error: { message: 'DB error' } });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await expect(
      useRatingStore.getState().submitRatings(PROPERTY_ID, USER_ID, { location: 4 }),
    ).rejects.toEqual({ message: 'DB error' });

    const state = useRatingStore.getState();
    expect(state.error).toBe('DB error');
    expect(state.loading).toBe(false);
  });

  it('should set error when fetchMyRatings fails', async () => {
    const mockChain = createMockChain({ data: null, error: { message: 'Fetch error' } });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().fetchMyRatings(PROPERTY_ID, USER_ID);

    const state = useRatingStore.getState();
    expect(state.error).toBe('Fetch error');
    expect(state.loading).toBe(false);
  });

  it('should set hasPartnerRated to false when no partner ratings exist', async () => {
    // Return only the current user's ratings (no partner data)
    const mockChain = createMockChain({ data: [], error: null });
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useRatingStore.getState().fetchPartnerRatings(PROPERTY_ID, USER_ID);

    const state = useRatingStore.getState();
    expect(state.hasPartnerRated[PROPERTY_ID]).toBe(false);
    expect(state.partnerRatings[PROPERTY_ID]).toBeUndefined();
  });
});
