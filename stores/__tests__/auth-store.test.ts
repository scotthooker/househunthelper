import { useAuthStore } from '../auth-store';

beforeEach(() => {
  useAuthStore.setState({
    session: null,
    profile: null,
    loading: true,
  });
});

describe('auth-store', () => {
  it('should initialize with null session', () => {
    const state = useAuthStore.getState();
    expect(state.session).toBeNull();
    expect(state.profile).toBeNull();
    expect(state.loading).toBe(true);
  });

  it('should set session', () => {
    const mockSession = { user: { id: '123' } } as any;
    useAuthStore.getState().setSession(mockSession);
    expect(useAuthStore.getState().session).toEqual(mockSession);
  });

  it('should set profile', () => {
    const mockProfile = { id: '123', display_name: 'Test' };
    useAuthStore.getState().setProfile(mockProfile as any);
    expect(useAuthStore.getState().profile).toEqual(mockProfile);
  });

  it('should clear on sign out', () => {
    useAuthStore.getState().setSession({ user: { id: '123' } } as any);
    useAuthStore.getState().setProfile({ id: '123' } as any);
    useAuthStore.getState().clearAuth();
    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().profile).toBeNull();
  });
});
