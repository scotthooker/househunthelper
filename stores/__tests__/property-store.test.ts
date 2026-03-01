jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
    channel: jest.fn(() => ({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockReturnThis(),
    })),
    removeChannel: jest.fn(),
  },
}));

import { usePropertyStore } from '../property-store';

const mockProperty = {
  id: 'p1',
  hunt_id: 'h1',
  added_by: 'u1',
  name: '123 Main St',
  address: '123 Main St, Anytown',
  url: null,
  price: 450000,
  bedrooms: 3,
  bathrooms: 2,
  square_feet: 1800,
  notes: null,
  status: 'interested' as const,
  gut_feeling: null,
  scraped_data: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  usePropertyStore.setState({
    properties: [],
    loading: false,
    error: null,
  });
});

describe('property-store', () => {
  it('should initialize with empty properties', () => {
    const state = usePropertyStore.getState();
    expect(state.properties).toEqual([]);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should set properties', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    expect(usePropertyStore.getState().properties).toEqual([mockProperty]);
  });

  it('should add a property to the list', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    const newProperty = { ...mockProperty, id: 'p2', name: '456 Oak Ave' };
    usePropertyStore.getState().addPropertyToList(newProperty);
    expect(usePropertyStore.getState().properties).toHaveLength(2);
    expect(usePropertyStore.getState().properties[1].name).toBe('456 Oak Ave');
  });

  it('should not add duplicate property', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    usePropertyStore.getState().addPropertyToList(mockProperty);
    expect(usePropertyStore.getState().properties).toHaveLength(1);
  });

  it('should update a property in the list', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    usePropertyStore.getState().updatePropertyInList('p1', { name: 'Updated Name' });
    expect(usePropertyStore.getState().properties[0].name).toBe('Updated Name');
  });

  it('should remove a property from the list', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    usePropertyStore.getState().removePropertyFromList('p1');
    expect(usePropertyStore.getState().properties).toHaveLength(0);
  });

  it('should clear properties', () => {
    usePropertyStore.getState().setProperties([mockProperty]);
    usePropertyStore.getState().clearProperties();
    expect(usePropertyStore.getState().properties).toEqual([]);
  });
});
