import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

export interface Property {
  readonly id: string;
  readonly hunt_id: string;
  readonly added_by: string;
  readonly name: string;
  readonly address: string | null;
  readonly url: string | null;
  readonly price: number | null;
  readonly bedrooms: number | null;
  readonly bathrooms: number | null;
  readonly square_feet: number | null;
  readonly notes: string | null;
  readonly status: 'interested' | 'toured' | 'shortlisted' | 'offer' | 'rejected';
  readonly gut_feeling: string | null;
  readonly scraped_data: Record<string, unknown> | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface NewProperty {
  readonly hunt_id: string;
  readonly added_by: string;
  readonly name: string;
  readonly address?: string | null;
  readonly url?: string | null;
  readonly price?: number | null;
  readonly bedrooms?: number | null;
  readonly bathrooms?: number | null;
  readonly square_feet?: number | null;
  readonly notes?: string | null;
  readonly gut_feeling?: string | null;
}

interface PropertyState {
  readonly properties: readonly Property[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly setProperties: (properties: readonly Property[]) => void;
  readonly addPropertyToList: (property: Property) => void;
  readonly updatePropertyInList: (id: string, updates: Partial<Property>) => void;
  readonly removePropertyFromList: (id: string) => void;
  readonly clearProperties: () => void;
  readonly fetchProperties: (huntId: string) => Promise<void>;
  readonly addProperty: (property: NewProperty) => Promise<Property>;
  readonly updateProperty: (id: string, updates: Partial<Property>) => Promise<void>;
  readonly deleteProperty: (id: string) => Promise<void>;
}

export const usePropertyStore = create<PropertyState>()((set) => ({
  properties: [],
  loading: false,
  error: null,

  setProperties: (properties) => set({ properties }),

  addPropertyToList: (property) =>
    set((state) => {
      if (state.properties.find((p) => p.id === property.id)) {
        return state;
      }
      return { properties: [...state.properties, property] };
    }),

  updatePropertyInList: (id, updates) =>
    set((state) => ({
      properties: state.properties.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      ),
    })),

  removePropertyFromList: (id) =>
    set((state) => ({
      properties: state.properties.filter((p) => p.id !== id),
    })),

  clearProperties: () => set({ properties: [], error: null }),

  fetchProperties: async (huntId) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .eq('hunt_id', huntId)
      .order('created_at', { ascending: false });

    if (error) {
      set({ loading: false, error: error.message });
      return;
    }

    set({ properties: data ?? [], loading: false });
  },

  addProperty: async (property) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from('properties')
      .insert(property)
      .select()
      .single();

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    set((state) => ({
      properties: [data, ...state.properties],
      loading: false,
    }));
    return data;
  },

  updateProperty: async (id, updates) => {
    const { error } = await supabase
      .from('properties')
      .update(updates)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      throw error;
    }

    set((state) => ({
      properties: state.properties.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      ),
    }));
  },

  deleteProperty: async (id) => {
    const { error } = await supabase
      .from('properties')
      .delete()
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      throw error;
    }

    set((state) => ({
      properties: state.properties.filter((p) => p.id !== id),
    }));
  },
}));
