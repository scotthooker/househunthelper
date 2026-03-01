export interface RatingCriterion {
  readonly key: string;
  readonly label: string;
  readonly emoji: string;
  readonly description: string;
}

export const DEFAULT_CRITERIA: readonly RatingCriterion[] = [
  { key: 'location', label: 'Location', emoji: '📍', description: 'Neighborhood, safety, walkability' },
  { key: 'size', label: 'Size & Layout', emoji: '📐', description: 'Square footage, room layout, flow' },
  { key: 'condition', label: 'Condition', emoji: '🔧', description: 'Age, maintenance, needed repairs' },
  { key: 'natural_light', label: 'Natural Light', emoji: '☀️', description: 'Windows, brightness, orientation' },
  { key: 'kitchen', label: 'Kitchen', emoji: '🍳', description: 'Appliances, counter space, storage' },
  { key: 'outdoor', label: 'Outdoor Space', emoji: '🌳', description: 'Yard, patio, balcony, garden' },
  { key: 'commute', label: 'Commute', emoji: '🚗', description: 'Distance to work, transit access' },
  { key: 'vibe', label: 'Overall Vibe', emoji: '✨', description: 'How it feels walking in' },
] as const;

export const GUT_FEELINGS = [
  { emoji: '😍', label: 'Love it' },
  { emoji: '😊', label: 'Like it' },
  { emoji: '🤔', label: 'Unsure' },
  { emoji: '😐', label: 'Meh' },
  { emoji: '👎', label: 'Pass' },
] as const;
