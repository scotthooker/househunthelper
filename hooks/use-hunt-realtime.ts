import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { usePropertyStore } from '@/stores/property-store';
import { useRatingStore } from '@/stores/rating-store';
import type { Database } from '@/types/database';

type PropertyRow = Database['public']['Tables']['properties']['Row'];
type RatingRow = Database['public']['Tables']['ratings']['Row'];
type CommentRow = Database['public']['Tables']['comments']['Row'];
type PhotoRow = Database['public']['Tables']['photos']['Row'];

const CHANNEL_NAME = 'hunt-realtime';

function handlePropertyInsert(row: PropertyRow): void {
  usePropertyStore.getState().addPropertyToList(row);
}

function handlePropertyUpdate(row: PropertyRow): void {
  usePropertyStore.getState().updatePropertyInList(row.id, row);
}

function handleRatingInsert(row: RatingRow): void {
  const propertyId = row.property_id;

  useRatingStore.setState((state) => ({
    hasPartnerRated: {
      ...state.hasPartnerRated,
      [propertyId]: true,
    },
  }));
}

function handleCommentInsert(row: CommentRow): void {
  try {
    // The comment store is being built in parallel and may not exist yet.
    // Use a dynamic require wrapped in try/catch to avoid hard failures.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useCommentStore } = require('@/stores/comment-store') as {
      useCommentStore: {
        getState: () => { readonly comments: readonly CommentRow[] };
        setState: (
          updater:
            | Partial<{ readonly comments: readonly CommentRow[] }>
            | ((state: {
                readonly comments: readonly CommentRow[];
              }) => Partial<{ readonly comments: readonly CommentRow[] }>),
        ) => void;
      };
    };

    useCommentStore.setState((state) => {
      const alreadyExists = state.comments.some((c) => c.id === row.id);
      if (alreadyExists) {
        return state;
      }
      return { comments: [...state.comments, row] };
    });
  } catch {
    // Comment store not available yet - this is expected during parallel development
  }
}

function handlePhotoInsert(row: PhotoRow): void {
  // Photo handling is a placeholder for now.
  // Log the event for debugging; a refresh flag can be added later.
  if (__DEV__) {
    console.log('[hunt-realtime] New photo added:', row.id);
  }
}

/**
 * Subscribes to Supabase Realtime postgres_changes for a given hunt.
 * Listens to inserts/updates on properties, ratings, comments, and photos
 * filtered by hunt_id, and dispatches updates to the relevant Zustand stores.
 *
 * Pass `null` to disable the subscription (e.g. when no hunt is active).
 */
export function useHuntRealtime(huntId: string | null): void {
  useEffect(() => {
    if (!huntId) {
      return;
    }

    const channel = supabase
      .channel(CHANNEL_NAME)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'properties',
          filter: `hunt_id=eq.${huntId}`,
        },
        (payload) => {
          handlePropertyInsert(payload.new as PropertyRow);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'properties',
          filter: `hunt_id=eq.${huntId}`,
        },
        (payload) => {
          handlePropertyUpdate(payload.new as PropertyRow);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ratings',
          filter: `hunt_id=eq.${huntId}`,
        },
        (payload) => {
          handleRatingInsert(payload.new as RatingRow);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'comments',
          filter: `hunt_id=eq.${huntId}`,
        },
        (payload) => {
          handleCommentInsert(payload.new as CommentRow);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'photos',
          filter: `hunt_id=eq.${huntId}`,
        },
        (payload) => {
          handlePhotoInsert(payload.new as PhotoRow);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [huntId]);
}
