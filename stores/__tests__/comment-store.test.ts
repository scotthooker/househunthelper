jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

import { useCommentStore, Comment } from '../comment-store';
import { supabase } from '@/lib/supabase';

const mockComment: Comment = {
  id: 'c1',
  property_id: 'p1',
  hunt_id: 'h1',
  user_id: 'u1',
  parent_id: null,
  body: 'Love the backyard!',
  created_at: '2026-01-15T10:00:00Z',
  updated_at: '2026-01-15T10:00:00Z',
};

const mockComment2: Comment = {
  id: 'c2',
  property_id: 'p1',
  hunt_id: 'h1',
  user_id: 'u2',
  parent_id: null,
  body: 'Kitchen needs work though.',
  created_at: '2026-01-15T11:00:00Z',
  updated_at: '2026-01-15T11:00:00Z',
};

beforeEach(() => {
  useCommentStore.setState({
    comments: [],
    loading: false,
    error: null,
  });
  jest.clearAllMocks();
});

describe('comment-store', () => {
  it('should initialize with empty state', () => {
    const state = useCommentStore.getState();
    expect(state.comments).toEqual([]);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should fetch comments from the database', async () => {
    const mockChain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({
        data: [mockComment, mockComment2],
        error: null,
      }),
    };
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useCommentStore.getState().fetchComments('p1');

    expect(supabase.from).toHaveBeenCalledWith('comments');
    expect(mockChain.select).toHaveBeenCalledWith('*');
    expect(mockChain.eq).toHaveBeenCalledWith('property_id', 'p1');
    expect(mockChain.order).toHaveBeenCalledWith('created_at', { ascending: true });

    const state = useCommentStore.getState();
    expect(state.comments).toEqual([mockComment, mockComment2]);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should handle fetch comments error', async () => {
    const mockChain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({
        data: null,
        error: { message: 'Network error' },
      }),
    };
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useCommentStore.getState().fetchComments('p1');

    const state = useCommentStore.getState();
    expect(state.comments).toEqual([]);
    expect(state.loading).toBe(false);
    expect(state.error).toBe('Network error');
  });

  it('should add a comment and append to local state', async () => {
    const newComment: Comment = {
      id: 'c3',
      property_id: 'p1',
      hunt_id: 'h1',
      user_id: 'u1',
      parent_id: null,
      body: 'Great location!',
      created_at: '2026-01-15T12:00:00Z',
      updated_at: '2026-01-15T12:00:00Z',
    };

    const mockChain = {
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: newComment,
        error: null,
      }),
    };
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    // Pre-populate with existing comment
    useCommentStore.setState({ comments: [mockComment] });

    await useCommentStore.getState().addComment('p1', 'u1', 'Great location!');

    expect(mockChain.insert).toHaveBeenCalledWith({
      property_id: 'p1',
      user_id: 'u1',
      body: 'Great location!',
    });

    const state = useCommentStore.getState();
    expect(state.comments).toHaveLength(2);
    expect(state.comments[1]).toEqual(newComment);
    expect(state.loading).toBe(false);
  });

  it('should add a comment with parentId', async () => {
    const replyComment: Comment = {
      id: 'c4',
      property_id: 'p1',
      hunt_id: 'h1',
      user_id: 'u2',
      parent_id: 'c1',
      body: 'Agreed about the backyard!',
      created_at: '2026-01-15T13:00:00Z',
      updated_at: '2026-01-15T13:00:00Z',
    };

    const mockChain = {
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: replyComment,
        error: null,
      }),
    };
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await useCommentStore.getState().addComment('p1', 'u2', 'Agreed about the backyard!', 'c1');

    expect(mockChain.insert).toHaveBeenCalledWith({
      property_id: 'p1',
      user_id: 'u2',
      body: 'Agreed about the backyard!',
      parent_id: 'c1',
    });

    const state = useCommentStore.getState();
    expect(state.comments[0]).toEqual(replyComment);
  });

  it('should handle add comment error', async () => {
    const mockChain = {
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: null,
        error: { message: 'Insert failed' },
      }),
    };
    (supabase.from as jest.Mock).mockReturnValue(mockChain);

    await expect(
      useCommentStore.getState().addComment('p1', 'u1', 'Test comment'),
    ).rejects.toEqual({ message: 'Insert failed' });

    const state = useCommentStore.getState();
    expect(state.comments).toEqual([]);
    expect(state.loading).toBe(false);
    expect(state.error).toBe('Insert failed');
  });

  it('should clear comments and reset state', () => {
    useCommentStore.setState({
      comments: [mockComment, mockComment2],
      error: 'some error',
    });

    useCommentStore.getState().clearComments();

    const state = useCommentStore.getState();
    expect(state.comments).toEqual([]);
    expect(state.error).toBeNull();
  });
});
