jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

import { useHuntStore } from '../hunt-store';

beforeEach(() => {
  useHuntStore.setState({
    currentHunt: null,
    members: [],
    loading: false,
    error: null,
  });
});

describe('hunt-store', () => {
  it('should initialize with no hunt', () => {
    const state = useHuntStore.getState();
    expect(state.currentHunt).toBeNull();
    expect(state.members).toEqual([]);
    expect(state.loading).toBe(false);
  });

  it('should set current hunt', () => {
    const hunt = { id: 'h1', name: 'Our Hunt', invite_code: 'abc123', created_by: 'u1', created_at: '', updated_at: '' };
    useHuntStore.getState().setCurrentHunt(hunt);
    expect(useHuntStore.getState().currentHunt).toEqual(hunt);
  });

  it('should set members', () => {
    const members = [{ hunt_id: 'h1', user_id: 'u1', role: 'owner' as const, joined_at: '' }];
    useHuntStore.getState().setMembers(members);
    expect(useHuntStore.getState().members).toEqual(members);
  });

  it('should clear hunt state', () => {
    useHuntStore.getState().setCurrentHunt({ id: 'h1', name: 'Test', invite_code: 'x', created_by: 'u1', created_at: '', updated_at: '' });
    useHuntStore.getState().setMembers([{ hunt_id: 'h1', user_id: 'u1', role: 'owner' as const, joined_at: '' }]);
    useHuntStore.getState().clearHunt();
    expect(useHuntStore.getState().currentHunt).toBeNull();
    expect(useHuntStore.getState().members).toEqual([]);
  });
});
