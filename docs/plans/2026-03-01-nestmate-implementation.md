# NestMate Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build NestMate - a React Native/Expo mobile app for couples to collaboratively evaluate homes during their house hunt, with a reveal-based rating mechanic and real-time sync.

**Architecture:** React Native (Expo SDK 55) frontend with Supabase backend (Postgres + Auth + Realtime + Storage + Edge Functions). Zustand v5 for client state. File-based routing via Expo Router. All collaborative access enforced via RLS with a shared `hunt_members` table.

**Tech Stack:** Expo SDK 55, React Native, Expo Router, Supabase (Postgres, Auth, Realtime, Storage, Edge Functions), Zustand v5, TypeScript

**Image Generation:** Use `nano-banana` skill (Gemini CLI) for app icon, splash screen, marketing images, and app store assets.

---

## Phase 1: Project Bootstrap & Infrastructure (Days 1-2)

### Task 1: Scaffold Expo Project

**Files:**
- Create: project root via CLI
- Modify: `app.config.ts`
- Modify: `package.json`

**Step 1: Create Expo project**

Run:
```bash
npx create-expo-app@latest nestmate --template default@sdk-55
cd nestmate
```

Expected: Project created with `src/app/` directory structure.

**Step 2: Install core dependencies**

Run:
```bash
npx expo install @supabase/supabase-js expo-sqlite react-native-url-polyfill expo-image-picker expo-camera expo-notifications
npm install zustand
```

Expected: All packages installed without errors.

**Step 3: Configure app.config.ts**

Replace contents of `app.config.ts`:

```typescript
import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'NestMate',
  slug: 'nestmate',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'nestmate',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  splash: {
    image: './assets/images/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#1a1a2e',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.nestmate.app',
    infoPlist: {
      NSCameraUsageDescription: 'NestMate uses your camera to photograph properties.',
      NSPhotoLibraryUsageDescription: 'NestMate accesses your photos to add property images.',
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#1a1a2e',
    },
    package: 'com.nestmate.app',
  },
  plugins: [
    'expo-router',
    [
      'expo-image-picker',
      {
        photosPermission: 'NestMate accesses your photos to add property images.',
        cameraPermission: 'NestMate uses your camera to photograph properties.',
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission: 'NestMate uses your camera to photograph properties.',
      },
    ],
  ],
});
```

**Step 4: Create .env file**

Create `.env` in project root:
```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**Step 5: Add .env to .gitignore**

Ensure `.env` is in `.gitignore` (should already be there from template).

**Step 6: Verify project runs**

Run:
```bash
npx expo start
```

Expected: Metro bundler starts, app loads on simulator/device.

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold Expo SDK 55 project with core dependencies"
```

---

### Task 2: Set Up Supabase Project & Schema

**Files:**
- Create: `supabase/schemas/00_types.sql`
- Create: `supabase/schemas/01_profiles.sql`
- Create: `supabase/schemas/02_hunts.sql`
- Create: `supabase/schemas/03_hunt_members.sql`
- Create: `supabase/schemas/04_properties.sql`
- Create: `supabase/schemas/05_ratings.sql`
- Create: `supabase/schemas/06_comments.sql`
- Create: `supabase/schemas/07_photos.sql`
- Create: `supabase/schemas/08_realtime.sql`
- Create: `supabase/schemas/09_storage.sql`

**Step 1: Initialize Supabase locally**

Run:
```bash
npx supabase init
```

Expected: `supabase/` directory created with `config.toml`.

**Step 2: Create enum types**

Create `supabase/schemas/00_types.sql`:

```sql
create type public.hunt_member_role as enum ('owner', 'member');

create type public.property_status as enum (
  'interested',
  'toured',
  'shortlisted',
  'offer',
  'rejected'
);
```

**Step 3: Create profiles table**

Create `supabase/schemas/01_profiles.sql`:

```sql
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.email)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create policy "Users can view profiles of hunt members"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.hunt_members hm1
      join public.hunt_members hm2 on hm1.hunt_id = hm2.hunt_id
      where hm1.user_id = (select auth.uid())
        and hm2.user_id = profiles.id
    )
  );

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
```

**Step 4: Create hunts table**

Create `supabase/schemas/02_hunts.sql`:

```sql
create table public.hunts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text unique default encode(gen_random_bytes(6), 'hex'),
  created_by  uuid not null references public.profiles (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.hunts enable row level security;

create or replace function public.is_hunt_member(p_hunt_id uuid)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.hunt_members
    where hunt_id = p_hunt_id
      and user_id = (select auth.uid())
  );
$$;

create policy "Hunt members can view hunts"
  on public.hunts for select
  to authenticated
  using (public.is_hunt_member(id));

create policy "Authenticated users can create hunts"
  on public.hunts for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

create policy "Hunt members can update hunts"
  on public.hunts for update
  to authenticated
  using (public.is_hunt_member(id));
```

**Step 5: Create hunt_members table**

Create `supabase/schemas/03_hunt_members.sql`:

```sql
create table public.hunt_members (
  hunt_id   uuid not null references public.hunts (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.hunt_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (hunt_id, user_id)
);

create index hunt_members_user_id_idx on public.hunt_members (user_id);
create index hunt_members_hunt_id_idx on public.hunt_members (hunt_id);

alter table public.hunt_members enable row level security;

create policy "Hunt members can view membership"
  on public.hunt_members for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt owner can add members"
  on public.hunt_members for insert
  to authenticated
  with check (
    exists (
      select 1 from public.hunts
      where id = hunt_id
        and created_by = (select auth.uid())
    )
    or user_id = (select auth.uid())
  );

create or replace function public.add_hunt_creator_as_owner()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.hunt_members (hunt_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger on_hunt_created
  after insert on public.hunts
  for each row execute function public.add_hunt_creator_as_owner();

-- Function to join a hunt via invite code
create or replace function public.join_hunt_by_code(p_invite_code text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_hunt_id uuid;
begin
  select id into v_hunt_id
  from public.hunts
  where invite_code = p_invite_code;

  if v_hunt_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.hunt_members (hunt_id, user_id, role)
  values (v_hunt_id, (select auth.uid()), 'member')
  on conflict (hunt_id, user_id) do nothing;

  return v_hunt_id;
end;
$$;
```

**Step 6: Create properties table**

Create `supabase/schemas/04_properties.sql`:

```sql
create table public.properties (
  id           uuid primary key default gen_random_uuid(),
  hunt_id      uuid not null references public.hunts (id) on delete cascade,
  added_by     uuid not null references public.profiles (id) on delete restrict,
  name         text not null,
  address      text,
  url          text,
  price        numeric(12, 2),
  bedrooms     smallint,
  bathrooms    numeric(3, 1),
  square_feet  int,
  notes        text,
  status       public.property_status not null default 'interested',
  gut_feeling  text,
  scraped_data jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index properties_hunt_id_idx on public.properties (hunt_id);

alter table public.properties enable row level security;

create policy "Hunt members can view properties"
  on public.properties for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can add properties"
  on public.properties for insert
  to authenticated
  with check (
    public.is_hunt_member(hunt_id)
    and (select auth.uid()) = added_by
  );

create policy "Hunt members can update properties"
  on public.properties for update
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Property adder can delete"
  on public.properties for delete
  to authenticated
  using (added_by = (select auth.uid()));
```

**Step 7: Create ratings table**

Create `supabase/schemas/05_ratings.sql`:

```sql
create table public.ratings (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  hunt_id     uuid not null references public.hunts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  criterion   text not null,
  score       smallint not null check (score between 1 and 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (property_id, user_id, criterion)
);

create index ratings_property_id_idx on public.ratings (property_id);
create index ratings_hunt_id_idx on public.ratings (hunt_id);

alter table public.ratings enable row level security;

-- Trigger to auto-set hunt_id from property
create or replace function public.set_rating_hunt_id()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  select p.hunt_id into new.hunt_id
  from public.properties p
  where p.id = new.property_id;
  return new;
end;
$$;

create trigger set_rating_hunt_id_on_insert
  before insert on public.ratings
  for each row execute function public.set_rating_hunt_id();

create policy "Hunt members can view ratings"
  on public.ratings for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Users can create their own ratings"
  on public.ratings for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.is_hunt_member(hunt_id)
  );

create policy "Users can update their own ratings"
  on public.ratings for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own ratings"
  on public.ratings for delete
  to authenticated
  using ((select auth.uid()) = user_id);
```

**Step 8: Create comments table**

Create `supabase/schemas/06_comments.sql`:

```sql
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  hunt_id     uuid not null references public.hunts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  parent_id   uuid references public.comments (id) on delete cascade,
  body        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index comments_property_id_idx on public.comments (property_id);
create index comments_hunt_id_idx on public.comments (hunt_id);

alter table public.comments enable row level security;

create or replace function public.set_comment_hunt_id()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  select p.hunt_id into new.hunt_id
  from public.properties p
  where p.id = new.property_id;
  return new;
end;
$$;

create trigger set_comment_hunt_id_on_insert
  before insert on public.comments
  for each row execute function public.set_comment_hunt_id();

create policy "Hunt members can view comments"
  on public.comments for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can post comments"
  on public.comments for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.is_hunt_member(hunt_id)
  );

create policy "Users can update their own comments"
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own comments"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = user_id);
```

**Step 9: Create photos table**

Create `supabase/schemas/07_photos.sql`:

```sql
create table public.photos (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties (id) on delete cascade,
  hunt_id      uuid not null references public.hunts (id) on delete cascade,
  uploaded_by  uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null,
  caption      text,
  created_at   timestamptz not null default now()
);

create index photos_property_id_idx on public.photos (property_id);
create index photos_hunt_id_idx on public.photos (hunt_id);

alter table public.photos enable row level security;

create or replace function public.set_photo_hunt_id()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  select p.hunt_id into new.hunt_id
  from public.properties p
  where p.id = new.property_id;
  return new;
end;
$$;

create trigger set_photo_hunt_id_on_insert
  before insert on public.photos
  for each row execute function public.set_photo_hunt_id();

create policy "Hunt members can view photos"
  on public.photos for select
  to authenticated
  using (public.is_hunt_member(hunt_id));

create policy "Hunt members can upload photos"
  on public.photos for insert
  to authenticated
  with check (
    (select auth.uid()) = uploaded_by
    and public.is_hunt_member(hunt_id)
  );

create policy "Photo uploader can delete"
  on public.photos for delete
  to authenticated
  using (uploaded_by = (select auth.uid()));
```

**Step 10: Configure realtime**

Create `supabase/schemas/08_realtime.sql`:

```sql
alter table public.properties replica identity full;
alter table public.comments  replica identity full;
alter table public.ratings   replica identity full;
alter table public.photos    replica identity full;

alter publication supabase_realtime add table public.properties;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.ratings;
alter publication supabase_realtime add table public.photos;
```

**Step 11: Configure storage bucket**

Create `supabase/schemas/09_storage.sql`:

```sql
insert into storage.buckets (id, name, public)
values ('property-photos', 'property-photos', false);

create policy "Hunt members can upload photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'property-photos'
    and public.is_hunt_member(((storage.foldername(name))[1])::uuid)
  );

create policy "Hunt members can view photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'property-photos'
    and public.is_hunt_member(((storage.foldername(name))[1])::uuid)
  );

create policy "Photo owner can delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'property-photos'
    and owner = (select auth.uid())
  );
```

**Step 12: Apply schema locally**

Run:
```bash
npx supabase start
npx supabase db diff -f create_initial_schema
npx supabase migration up
```

Expected: All tables created, RLS policies applied, triggers active.

**Step 13: Commit**

```bash
git add supabase/
git commit -m "feat: add Supabase schema with RLS, triggers, realtime, and storage"
```

---

### Task 3: Set Up Supabase Client & Core Lib

**Files:**
- Create: `src/lib/supabase.ts`
- Create: `src/lib/storage.ts`
- Create: `src/types/database.ts`

**Step 1: Create Supabase client singleton**

Create `src/lib/supabase.ts`:

```typescript
import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
```

**Step 2: Create storage helper**

Create `src/lib/storage.ts`:

```typescript
import { supabase } from './supabase';

interface UploadResult {
  storagePath: string;
  signedUrl: string;
}

export async function uploadPropertyPhoto(
  huntId: string,
  propertyId: string,
  uri: string,
  mimeType: string = 'image/jpeg'
): Promise<UploadResult> {
  const fileExt = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
  const storagePath = `${huntId}/${propertyId}/${filename}`;

  const arraybuffer = await fetch(uri).then((res) => res.arrayBuffer());

  const { error } = await supabase.storage
    .from('property-photos')
    .upload(storagePath, arraybuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) throw error;

  const { data } = await supabase.storage
    .from('property-photos')
    .createSignedUrl(storagePath, 3600);

  if (!data) throw new Error('Failed to create signed URL');

  return { storagePath, signedUrl: data.signedUrl };
}

export async function getSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('property-photos')
    .createSignedUrl(storagePath, 3600);

  if (error) throw error;
  return data.signedUrl;
}
```

**Step 3: Generate TypeScript types from Supabase**

Run:
```bash
npx supabase gen types typescript --local > src/types/database.ts
```

Expected: Type file generated matching schema.

**Step 4: Commit**

```bash
git add src/lib/ src/types/
git commit -m "feat: add Supabase client, storage helpers, and generated types"
```

---

### Task 4: Design System & Theme

**Files:**
- Create: `src/constants/theme.ts`
- Create: `src/constants/rating-criteria.ts`
- Create: `src/components/ui/Button.tsx`
- Create: `src/components/ui/Input.tsx`
- Create: `src/components/ui/Card.tsx`
- Create: `src/components/ui/Avatar.tsx`

**Step 1: Create theme constants**

Create `src/constants/theme.ts`:

```typescript
export const colors = {
  // Primary - warm coral/salmon (home, warmth, love)
  primary: '#E8614D',
  primaryLight: '#FF8A7A',
  primaryDark: '#C94435',

  // Secondary - deep navy (trust, stability)
  secondary: '#1A1A2E',
  secondaryLight: '#2D2D44',

  // Accent - soft gold (aspiration, achievement)
  accent: '#F2A341',
  accentLight: '#FFD699',

  // Backgrounds
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Text
  textPrimary: '#1A1A2E',
  textSecondary: '#6B7280',
  textInverse: '#FFFFFF',
  textMuted: '#9CA3AF',

  // Status
  success: '#22C55E',
  warning: '#F59E0B',
  error: '#EF4444',

  // Rating colors (for comparison views)
  ratingHigh: '#22C55E',
  ratingMed: '#F59E0B',
  ratingLow: '#EF4444',

  // Partner colors (for distinguishing ratings)
  partner1: '#6366F1',
  partner2: '#EC4899',

  // Borders
  border: '#E5E7EB',
  borderLight: '#F3F4F6',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 36 },
  h2: { fontSize: 22, fontWeight: '600' as const, lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodySmall: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  label: { fontSize: 14, fontWeight: '500' as const, lineHeight: 20 },
} as const;

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
} as const;
```

**Step 2: Create default rating criteria**

Create `src/constants/rating-criteria.ts`:

```typescript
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
```

**Step 3: Create base UI components**

Create `src/components/ui/Button.tsx`:

```typescript
import { Pressable, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import { colors, borderRadius, spacing, typography } from '@/constants/theme';

interface ButtonProps {
  readonly title: string;
  readonly onPress: () => void;
  readonly variant?: 'primary' | 'secondary' | 'ghost';
  readonly size?: 'sm' | 'md' | 'lg';
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly style?: ViewStyle;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const buttonStyle = [
    styles.base,
    styles[variant],
    styles[`size_${size}`],
    disabled && styles.disabled,
    style,
  ];

  const textStyle = [
    styles.text,
    styles[`text_${variant}`],
    styles[`textSize_${size}`],
  ];

  return (
    <Pressable
      style={({ pressed }) => [...buttonStyle, pressed && styles.pressed]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.textInverse : colors.primary} />
      ) : (
        <Text style={textStyle}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  size_sm: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
  },
  size_md: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
  },
  size_lg: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    minHeight: 56,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    fontWeight: '600',
  },
  text_primary: {
    color: colors.textInverse,
  },
  text_secondary: {
    color: colors.primary,
  },
  text_ghost: {
    color: colors.primary,
  },
  textSize_sm: {
    fontSize: 14,
  },
  textSize_md: {
    fontSize: 16,
  },
  textSize_lg: {
    fontSize: 18,
  },
});
```

Create `src/components/ui/Input.tsx`:

```typescript
import { TextInput, View, Text, StyleSheet, TextInputProps } from 'react-native';
import { colors, borderRadius, spacing, typography } from '@/constants/theme';

interface InputProps extends TextInputProps {
  readonly label?: string;
  readonly error?: string;
}

export function Input({ label, error, style, ...props }: InputProps) {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        style={[styles.input, error && styles.inputError, style]}
        placeholderTextColor={colors.textMuted}
        {...props}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
  input: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.textPrimary,
    minHeight: 48,
  },
  inputError: {
    borderColor: colors.error,
  },
  error: {
    ...typography.caption,
    color: colors.error,
  },
});
```

Create `src/components/ui/Card.tsx`:

```typescript
import { View, StyleSheet, ViewStyle } from 'react-native';
import { colors, borderRadius, spacing, shadows } from '@/constants/theme';

interface CardProps {
  readonly children: React.ReactNode;
  readonly style?: ViewStyle;
  readonly elevated?: boolean;
}

export function Card({ children, style, elevated = false }: CardProps) {
  return (
    <View style={[styles.card, elevated && shadows.md, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
});
```

**Step 4: Commit**

```bash
git add src/constants/ src/components/
git commit -m "feat: add design system theme, rating criteria, and base UI components"
```

---

### Task 5: Generate App Icon & Splash Screen

**Skill:** Use `nano-banana` skill (Gemini CLI) for image generation.

**Step 1: Generate app icon**

Use nano-banana to generate an app icon with this prompt:
> "App icon for 'NestMate' - a house hunting app for couples. Design: A stylized house silhouette with a heart integrated into the roof or door. Color palette: warm coral (#E8614D) house on deep navy (#1A1A2E) background. Modern, clean, minimal, suitable for iOS/Android app icon at 1024x1024px. No text."

Save to `assets/images/icon.png` (1024x1024).

**Step 2: Generate adaptive icon foreground**

Use nano-banana with prompt:
> "Adaptive icon foreground for 'NestMate' app. Same house-heart design but centered in the safe zone (inner 66% of canvas). Transparent background. 1024x1024px."

Save to `assets/images/adaptive-icon.png`.

**Step 3: Generate splash screen icon**

Use nano-banana with prompt:
> "Splash screen graphic for 'NestMate' house hunting app. The NestMate house-heart logo centered, slightly larger. Clean, minimal. Transparent background. 512x512px."

Save to `assets/images/splash-icon.png`.

**Step 4: Commit**

```bash
git add assets/images/
git commit -m "feat: add app icon, adaptive icon, and splash screen"
```

---

### Task 6: Navigation Structure

**Files:**
- Modify: `src/app/_layout.tsx`
- Create: `src/app/index.tsx`
- Create: `src/app/(auth)/_layout.tsx`
- Create: `src/app/(auth)/login.tsx`
- Create: `src/app/(auth)/register.tsx`
- Create: `src/app/(auth)/join-hunt.tsx`
- Create: `src/app/(tabs)/_layout.tsx`
- Create: `src/app/(tabs)/index.tsx`
- Create: `src/app/(tabs)/compare.tsx`
- Create: `src/app/(tabs)/profile.tsx`
- Create: `src/app/property/[id].tsx`
- Create: `src/app/property/add.tsx`
- Create: `src/app/property/[id]/rate.tsx`
- Create: `src/app/property/[id]/photos.tsx`
- Create: `src/app/hunt/create.tsx`
- Create: `src/app/hunt/invite.tsx`

**Step 1: Create root layout with auth gate**

Modify `src/app/_layout.tsx`:

```typescript
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      SplashScreen.hideAsync();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {session ? (
        <Stack.Screen name="(tabs)" />
      ) : (
        <Stack.Screen name="(auth)" />
      )}
      <Stack.Screen name="property/[id]" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="property/add" options={{ presentation: 'modal', headerShown: true, title: 'Add Property' }} />
      <Stack.Screen name="property/[id]/rate" options={{ presentation: 'modal', headerShown: true, title: 'Rate Property' }} />
      <Stack.Screen name="property/[id]/photos" options={{ headerShown: true, title: 'Photos' }} />
      <Stack.Screen name="hunt/create" options={{ presentation: 'modal', headerShown: true, title: 'Start a Hunt' }} />
      <Stack.Screen name="hunt/invite" options={{ presentation: 'modal', headerShown: true, title: 'Invite Partner' }} />
    </Stack>
  );
}
```

**Step 2: Create index redirect**

Create `src/app/index.tsx`:

```typescript
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/(tabs)" />;
}
```

**Step 3: Create auth layout**

Create `src/app/(auth)/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="join-hunt" />
    </Stack>
  );
}
```

**Step 4: Create tab layout**

Create `src/app/(tabs)/_layout.tsx`:

```typescript
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerShown: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Properties',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="compare"
        options={{
          title: 'Compare',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="git-compare-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
```

**Step 5: Create placeholder screens**

Create placeholder files for each screen (just a View with screen name text) for: `(auth)/login.tsx`, `(auth)/register.tsx`, `(auth)/join-hunt.tsx`, `(tabs)/index.tsx`, `(tabs)/compare.tsx`, `(tabs)/profile.tsx`, `property/[id].tsx`, `property/add.tsx`, `property/[id]/rate.tsx`, `property/[id]/photos.tsx`, `hunt/create.tsx`, `hunt/invite.tsx`.

Each placeholder:

```typescript
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '@/constants/theme';

export default function ScreenName() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Screen Name</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  text: { ...typography.h2, color: colors.textPrimary },
});
```

**Step 6: Verify navigation works**

Run: `npx expo start`
Expected: App loads, tabs visible, navigation between screens works.

**Step 7: Commit**

```bash
git add src/app/
git commit -m "feat: add navigation structure with auth gate and tab layout"
```

---

## Phase 2: Auth & Hunt Setup (Days 3-5)

### Task 7: Zustand Auth Store

**Files:**
- Create: `src/stores/auth-store.ts`
- Test: `src/stores/__tests__/auth-store.test.ts`

**Step 1: Write failing test**

Create `src/stores/__tests__/auth-store.test.ts`:

```typescript
import { useAuthStore } from '../auth-store';

// Reset store between tests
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
```

**Step 2: Run test to verify it fails**

Run: `npx jest src/stores/__tests__/auth-store.test.ts`
Expected: FAIL - module not found.

**Step 3: Implement auth store**

Create `src/stores/auth-store.ts`:

```typescript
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
```

**Step 4: Run test to verify it passes**

Run: `npx jest src/stores/__tests__/auth-store.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/stores/
git commit -m "feat: add auth store with session and profile management"
```

---

### Task 8: Auth Screens (Login & Register)

**Files:**
- Modify: `src/app/(auth)/login.tsx`
- Modify: `src/app/(auth)/register.tsx`

**Step 1: Implement login screen**

Replace `src/app/(auth)/login.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (error) {
      Alert.alert('Sign In Failed', error.message);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.title}>NestMate</Text>
        <Text style={styles.subtitle}>Find your home together</Text>

        <View style={styles.form}>
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secureTextEntry
          />
          <Button
            title="Sign In"
            onPress={handleLogin}
            loading={loading}
          />
        </View>

        <Link href="/(auth)/register" style={styles.link}>
          <Text style={styles.linkText}>Don't have an account? <Text style={styles.linkBold}>Sign Up</Text></Text>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  title: { ...typography.h1, color: colors.primary, textAlign: 'center', fontSize: 36 },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl },
  form: { gap: spacing.md },
  link: { marginTop: spacing.lg, alignSelf: 'center' },
  linkText: { ...typography.body, color: colors.textSecondary },
  linkBold: { color: colors.primary, fontWeight: '600' },
});
```

**Step 2: Implement register screen**

Replace `src/app/(auth)/register.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function RegisterScreen() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!displayName.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: displayName.trim() },
      },
    });
    setLoading(false);

    if (error) {
      Alert.alert('Sign Up Failed', error.message);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Start your house hunt together</Text>

        <View style={styles.form}>
          <Input
            label="Display Name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your name"
            autoCapitalize="words"
          />
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            secureTextEntry
          />
          <Button
            title="Create Account"
            onPress={handleRegister}
            loading={loading}
          />
        </View>

        <Link href="/(auth)/login" style={styles.link}>
          <Text style={styles.linkText}>Already have an account? <Text style={styles.linkBold}>Sign In</Text></Text>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  title: { ...typography.h1, color: colors.textPrimary, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl },
  form: { gap: spacing.md },
  link: { marginTop: spacing.lg, alignSelf: 'center' },
  linkText: { ...typography.body, color: colors.textSecondary },
  linkBold: { color: colors.primary, fontWeight: '600' },
});
```

**Step 3: Verify auth flow works**

Run: `npx expo start`
Expected: Login and register screens render, form inputs work, auth calls hit Supabase.

**Step 4: Commit**

```bash
git add src/app/\(auth\)/
git commit -m "feat: implement login and register screens with Supabase auth"
```

---

### Task 9: Hunt Store & Create Hunt Flow

**Files:**
- Create: `src/stores/hunt-store.ts`
- Modify: `src/app/hunt/create.tsx`
- Modify: `src/app/hunt/invite.tsx`
- Modify: `src/app/(auth)/join-hunt.tsx`
- Test: `src/stores/__tests__/hunt-store.test.ts`

**Step 1: Write failing test for hunt store**

Create `src/stores/__tests__/hunt-store.test.ts`:

```typescript
import { useHuntStore } from '../hunt-store';

beforeEach(() => {
  useHuntStore.setState({
    currentHunt: null,
    members: [],
    loading: false,
  });
});

describe('hunt-store', () => {
  it('should initialize with no hunt', () => {
    const state = useHuntStore.getState();
    expect(state.currentHunt).toBeNull();
    expect(state.members).toEqual([]);
  });

  it('should set current hunt', () => {
    const hunt = { id: 'h1', name: 'Our Hunt', invite_code: 'abc123' };
    useHuntStore.getState().setCurrentHunt(hunt as any);
    expect(useHuntStore.getState().currentHunt).toEqual(hunt);
  });

  it('should set members', () => {
    const members = [{ user_id: 'u1', role: 'owner' }];
    useHuntStore.getState().setMembers(members as any);
    expect(useHuntStore.getState().members).toEqual(members);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest src/stores/__tests__/hunt-store.test.ts`
Expected: FAIL.

**Step 3: Implement hunt store**

Create `src/stores/hunt-store.ts`:

```typescript
import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

interface Hunt {
  readonly id: string;
  readonly name: string;
  readonly invite_code: string;
  readonly created_by: string;
  readonly created_at: string;
}

interface HuntMember {
  readonly hunt_id: string;
  readonly user_id: string;
  readonly role: 'owner' | 'member';
  readonly joined_at: string;
  readonly profiles?: {
    readonly display_name: string | null;
    readonly avatar_url: string | null;
  };
}

interface HuntState {
  readonly currentHunt: Hunt | null;
  readonly members: readonly HuntMember[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly setCurrentHunt: (hunt: Hunt | null) => void;
  readonly setMembers: (members: readonly HuntMember[]) => void;
  readonly setLoading: (loading: boolean) => void;
  readonly createHunt: (name: string, userId: string) => Promise<Hunt>;
  readonly fetchUserHunt: (userId: string) => Promise<void>;
  readonly joinHunt: (inviteCode: string) => Promise<void>;
}

export const useHuntStore = create<HuntState>()((set, get) => ({
  currentHunt: null,
  members: [],
  loading: false,
  error: null,

  setCurrentHunt: (hunt) => set({ currentHunt: hunt }),
  setMembers: (members) => set({ members }),
  setLoading: (loading) => set({ loading }),

  createHunt: async (name, userId) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from('hunts')
      .insert({ name, created_by: userId })
      .select()
      .single();

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    set({ currentHunt: data, loading: false });
    return data;
  },

  fetchUserHunt: async (userId) => {
    set({ loading: true, error: null });

    const { data: memberRows, error: memberError } = await supabase
      .from('hunt_members')
      .select('hunt_id')
      .eq('user_id', userId)
      .limit(1);

    if (memberError || !memberRows?.length) {
      set({ loading: false, currentHunt: null });
      return;
    }

    const huntId = memberRows[0].hunt_id;

    const { data: hunt, error: huntError } = await supabase
      .from('hunts')
      .select('*')
      .eq('id', huntId)
      .single();

    if (huntError) {
      set({ loading: false, error: huntError.message });
      return;
    }

    const { data: members } = await supabase
      .from('hunt_members')
      .select('*, profiles(display_name, avatar_url)')
      .eq('hunt_id', huntId);

    set({
      currentHunt: hunt,
      members: members ?? [],
      loading: false,
    });
  },

  joinHunt: async (inviteCode) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase.rpc('join_hunt_by_code', {
      p_invite_code: inviteCode,
    });

    if (error) {
      set({ loading: false, error: error.message });
      throw error;
    }

    // Fetch the full hunt after joining
    const { data: hunt } = await supabase
      .from('hunts')
      .select('*')
      .eq('id', data)
      .single();

    if (hunt) {
      set({ currentHunt: hunt, loading: false });
    }
  },
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest src/stores/__tests__/hunt-store.test.ts`
Expected: PASS.

**Step 5: Implement create hunt screen**

Replace `src/app/hunt/create.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@/stores/auth-store';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function CreateHuntScreen() {
  const [name, setName] = useState('');
  const session = useAuthStore((s) => s.session);
  const createHunt = useHuntStore((s) => s.createHunt);
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert('Error', 'Give your hunt a name.');
      return;
    }
    if (!session?.user?.id) return;

    setLoading(true);
    try {
      await createHunt(name.trim(), session.user.id);
      router.replace('/hunt/invite');
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to create hunt.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Start Your House Hunt</Text>
      <Text style={styles.description}>
        Create a shared hunt to start evaluating properties together with your partner.
      </Text>

      <Input
        label="Hunt Name"
        value={name}
        onChangeText={setName}
        placeholder='e.g. "Our First Home"'
      />

      <Button title="Create Hunt" onPress={handleCreate} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
});
```

**Step 6: Implement invite screen**

Replace `src/app/hunt/invite.tsx`:

```typescript
import { View, Text, StyleSheet, Share, Alert } from 'react-native';
import { router } from 'expo-router';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

export default function InviteScreen() {
  const currentHunt = useHuntStore((s) => s.currentHunt);

  if (!currentHunt) return null;

  async function handleShare() {
    try {
      await Share.share({
        message: `Join my house hunt on NestMate! Use invite code: ${currentHunt!.invite_code}`,
      });
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Invite Your Partner</Text>
      <Text style={styles.description}>
        Share this code with your partner so they can join your hunt.
      </Text>

      <Card elevated style={styles.codeCard}>
        <Text style={styles.codeLabel}>Invite Code</Text>
        <Text style={styles.code}>{currentHunt.invite_code}</Text>
      </Card>

      <Button title="Share Invite" onPress={handleShare} />
      <Button title="Done" variant="ghost" onPress={() => router.replace('/(tabs)')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
  codeCard: { alignItems: 'center', padding: spacing.xl },
  codeLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  code: { fontSize: 32, fontWeight: '700', color: colors.primary, letterSpacing: 4 },
});
```

**Step 7: Implement join hunt screen**

Replace `src/app/(auth)/join-hunt.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useHuntStore } from '@/stores/hunt-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors, spacing, typography } from '@/constants/theme';

export default function JoinHuntScreen() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const joinHunt = useHuntStore((s) => s.joinHunt);

  async function handleJoin() {
    if (!code.trim()) {
      Alert.alert('Error', 'Please enter an invite code.');
      return;
    }

    setLoading(true);
    try {
      await joinHunt(code.trim());
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('Invalid Code', err.message ?? 'Could not join hunt.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Join a Hunt</Text>
      <Text style={styles.description}>
        Enter the invite code your partner shared with you.
      </Text>

      <Input
        label="Invite Code"
        value={code}
        onChangeText={setCode}
        placeholder="Enter code"
        autoCapitalize="none"
      />

      <Button title="Join Hunt" onPress={handleJoin} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.textPrimary },
  description: { ...typography.body, color: colors.textSecondary },
});
```

**Step 8: Commit**

```bash
git add src/stores/ src/app/
git commit -m "feat: add hunt store, create hunt, invite partner, and join hunt flows"
```

---

## Phase 3: Property Management (Days 6-9)

### Task 10: Property Store

**Files:**
- Create: `src/stores/property-store.ts`
- Test: `src/stores/__tests__/property-store.test.ts`

This follows the same TDD pattern as Tasks 7 and 9. The property store manages:
- `properties: readonly Property[]`
- `fetchProperties(huntId: string): Promise<void>`
- `addProperty(property: NewProperty): Promise<Property>`
- `updateProperty(id: string, updates: Partial<Property>): Promise<void>`
- Real-time subscription setup via `subscribeToProperties(huntId: string)`

Key implementation detail: Use Supabase real-time `postgres_changes` filtered by `hunt_id` to keep the list in sync when the partner adds a property.

**Commit:** `feat: add property store with real-time sync`

---

### Task 11: Add Property Screen

**Files:**
- Modify: `src/app/property/add.tsx`

Implement a form with:
- Name (required)
- Address
- URL (listing link)
- Price (numeric input)
- Bedrooms / Bathrooms (steppers)
- Notes (multiline text)
- Gut feeling (emoji selector from `GUT_FEELINGS` constant)
- "Add Property" button

On submit: call `propertyStore.addProperty()`, then navigate back.

**Commit:** `feat: implement add property screen with form`

---

### Task 12: Property List Screen (Home Tab)

**Files:**
- Modify: `src/app/(tabs)/index.tsx`
- Create: `src/components/PropertyCard.tsx`

Implement:
- On mount: fetch hunt, then fetch properties for that hunt
- FlatList of `PropertyCard` components
- Each card shows: name, price (formatted), address, gut feeling emoji, photo thumbnail (if any), status badge
- Tap card navigates to `property/[id]`
- FAB (floating action button) to add new property
- Empty state: "No properties yet. Tap + to add your first!"
- Show partner's activity indicator if they've rated a property you haven't

**Commit:** `feat: implement property list with cards and FAB`

---

### Task 13: Property Detail Screen

**Files:**
- Modify: `src/app/property/[id].tsx`

Implement:
- Header with property name, price, status badge
- Photo gallery (horizontal scroll, tap to fullscreen)
- Property details section (address, beds, baths, sqft, listing link)
- Notes section
- Comments section (scrollable, with input to add comment)
- Action buttons: "Rate This Property", "Add Photos", "Edit"
- Show rating status: checkmark if you've rated, clock if waiting on partner
- If both partners have rated: show "See Results" button

**Commit:** `feat: implement property detail screen`

---

## Phase 4: Photos (Days 10-11)

### Task 14: Photo Capture & Upload

**Files:**
- Create: `src/hooks/use-photo-picker.ts`
- Modify: `src/app/property/[id]/photos.tsx`

Implement `usePhotoPicker` hook:
- `pickFromLibrary()` - uses expo-image-picker
- `takePhoto()` - uses expo-image-picker's camera launch
- Both convert to ArrayBuffer and upload to Supabase Storage
- Insert row into `photos` table with storage_path
- Return signed URL for display

Photo screen:
- Grid of photos for the property
- "Take Photo" and "Choose from Library" buttons
- Tap photo for fullscreen view
- Long press to delete (only own photos)

**Commit:** `feat: implement photo capture, upload, and gallery`

---

## Phase 5: Rating & Reveal System (Days 12-14)

### Task 15: Rating Store

**Files:**
- Create: `src/stores/rating-store.ts`
- Test: `src/stores/__tests__/rating-store.test.ts`

The rating store manages:
- `myRatings: Record<propertyId, Record<criterion, score>>`
- `partnerRatings: Record<propertyId, Record<criterion, score>>` (only populated after reveal)
- `hasPartnerRated(propertyId: string): boolean`
- `hasUserRated(propertyId: string): boolean`
- `submitRatings(propertyId, ratings): Promise<void>`
- `fetchRatingsForProperty(propertyId): Promise<void>`
- `canReveal(propertyId): boolean` (both have rated)

**Critical reveal mechanic:** When fetching ratings, only return the current user's ratings AND a boolean indicating whether the partner has rated. Do NOT return the partner's actual scores until the user has submitted their own. This is enforced client-side with the store logic, but for extra safety could also be an RPC function.

**Commit:** `feat: add rating store with reveal mechanic logic`

---

### Task 16: Rate Property Screen

**Files:**
- Modify: `src/app/property/[id]/rate.tsx`
- Create: `src/components/RatingSlider.tsx`

Implement:
- List of criteria from `DEFAULT_CRITERIA`
- Each criterion: emoji + label + slider (1-5 stars or 1-5 scale)
- Description text below each criterion
- "Submit Ratings" button at bottom
- After submit: show "Waiting for [partner name]..." or "Ready to reveal!" based on partner status
- If both rated: "Reveal Results" button

`RatingSlider` component:
- 5 tappable circles/stars
- Selected state with primary color fill
- Haptic feedback on selection

**Commit:** `feat: implement rate property screen with star ratings`

---

### Task 17: Reveal & Comparison View

**Files:**
- Modify: `src/app/(tabs)/compare.tsx`
- Create: `src/components/ComparisonCard.tsx`
- Create: `src/components/RatingComparison.tsx`

This is the **centerpiece feature**.

Comparison tab shows:
- Only properties where BOTH partners have rated
- Each property as a `ComparisonCard`:
  - Property photo + name
  - Side-by-side rating bars for each criterion (partner1 color vs partner2 color)
  - Overall score comparison
  - Agreement indicator (green = aligned, yellow = some disagreement, red = far apart)
- Sort options: by agreement level, by your score, by partner score, by price

`RatingComparison` component:
- Criterion label + emoji
- Two horizontal bars (partner1 and partner2 colors) showing 1-5 scale
- Highlight criteria where scores differ by 2+

Reveal animation (on first view):
- Scores animate in from 0 to their actual value
- Partner's scores appear after yours with a slight delay
- Satisfying "unveil" feel

**Commit:** `feat: implement comparison view with reveal animation`

---

## Phase 6: Comments & Real-time (Days 15-16)

### Task 18: Comments System

**Files:**
- Create: `src/stores/comment-store.ts`
- Create: `src/components/CommentThread.tsx`
- Create: `src/components/CommentInput.tsx`

Implement:
- `CommentThread`: renders flat list of comments for a property, grouped by parent
- `CommentInput`: text input with send button, fixed at bottom
- Comments show: avatar, display name, timestamp, body
- Real-time: new comments from partner appear immediately via Supabase subscription

**Commit:** `feat: implement comments with real-time updates`

---

### Task 19: Real-time Subscriptions

**Files:**
- Create: `src/hooks/use-hunt-realtime.ts`

Implement a hook `useHuntRealtime(huntId: string)` that:
- Subscribes to `postgres_changes` on properties, ratings, comments, photos filtered by `hunt_id`
- On property INSERT/UPDATE: updates property store
- On rating INSERT: updates rating store (just the "hasPartnerRated" flag, not scores)
- On comment INSERT: updates comment store
- On photo INSERT: updates photo count on property
- Cleanup on unmount

Wire this into the tabs layout so it's active whenever the user is in the main app.

**Commit:** `feat: add real-time subscription hook for hunt activity`

---

## Phase 7: Profile & Settings (Day 17)

### Task 20: Profile Screen

**Files:**
- Modify: `src/app/(tabs)/profile.tsx`

Implement:
- Display name and avatar
- Hunt info (name, partner name, invite code)
- "Share Invite Code" button
- "Sign Out" button
- "No hunt" state with "Create Hunt" or "Join Hunt" buttons

**Commit:** `feat: implement profile screen with hunt info and sign out`

---

## Phase 8: Marketing Assets & Landing Page (Days 18-19)

### Task 21: Generate Marketing Images

**Skill:** Use `nano-banana` skill (Gemini CLI) for all image generation.

**Step 1: Hero image for landing page**

Prompt for nano-banana:
> "Marketing hero image for 'NestMate' house hunting app. Show a young couple standing in front of a charming house, both looking at a phone together and smiling. Warm, aspirational, diverse representation. Modern illustration style, not photorealistic. Color palette: coral, navy, warm gold accents. 1920x1080px landscape."

Save to `marketing/images/hero.png`.

**Step 2: App store feature graphic**

Prompt for nano-banana:
> "App store feature graphic for 'NestMate'. Split screen showing two phones side-by-side with the app's rating comparison view. 'Find your home together' tagline. NestMate logo. Color palette: coral on navy. 1024x500px (Google Play feature graphic size)."

Save to `marketing/images/feature-graphic.png`.

**Step 3: Social media preview images**

Prompt for nano-banana:
> "Social media card image for 'NestMate' house hunting app announcement. Show the app icon (house with heart) large and centered. 'Rate. Reveal. Decide. Together.' tagline below. Deep navy background with coral accents. 1200x630px (Open Graph size)."

Save to `marketing/images/og-image.png`.

**Step 4: App store screenshots (mockups)**

Generate 3-4 screenshot frame images:

1. "Property list view" - prompt: "Phone mockup screenshot showing a list of house cards with photos, prices, and emoji ratings. Clean white UI with coral accents. iPhone 15 frame. 1290x2796px."

2. "Rating screen" - prompt: "Phone mockup showing star ratings for a house with criteria like Location, Kitchen, Natural Light. Clean UI. iPhone 15 frame. 1290x2796px."

3. "Comparison reveal" - prompt: "Phone mockup showing side-by-side rating bars in purple and pink for two partners comparing a house. Agreement indicators in green/yellow. iPhone 15 frame. 1290x2796px."

4. "Invite partner" - prompt: "Phone mockup showing a share screen with an invite code and 'Share with your partner' text. Warm coral tones. iPhone 15 frame. 1290x2796px."

Save to `marketing/images/screenshot-1.png` through `screenshot-4.png`.

**Step 5: Commit**

```bash
git add marketing/
git commit -m "feat: add marketing images - hero, feature graphic, OG image, screenshots"
```

---

### Task 22: Landing Page

**Files:**
- Create: `marketing/index.html`
- Create: `marketing/styles.css`

Build a single-page marketing site with sections:
- Hero: headline "Find Your Home Together", subline, app store badges (placeholder), hero image
- Problem: "Spreadsheets weren't built for two" - describe the pain
- Solution: 3-column feature cards (Rate, Reveal, Decide)
- How It Works: 4-step visual flow
- Screenshots: carousel of app screenshots
- CTA: "Download NestMate" with email signup for launch notification
- Footer: links, social, copyright

Use the marketing images generated in Task 21.

This is a static HTML/CSS page deployable to any host (Vercel, Netlify, GitHub Pages).

**Commit:** `feat: add marketing landing page`

---

## Phase 9: Polish & Launch Prep (Days 20-21)

### Task 23: URL Auto-Extract Edge Function

**Files:**
- Create: `supabase/functions/scrape-listing/index.ts`

Implement the Supabase Edge Function that:
- Accepts `{ propertyId, url }` POST body
- Validates user auth and property access
- Fetches the URL HTML
- Extracts: title, price, address, description, images from meta tags
- Updates the property's `scraped_data` jsonb column
- Returns extracted data

Deploy:
```bash
supabase functions deploy scrape-listing
```

Wire into the Add Property screen: when a URL is pasted, call the edge function to auto-populate fields.

**Commit:** `feat: add URL scraping edge function for auto-populating listing data`

---

### Task 24: Push Notifications

**Files:**
- Create: `src/hooks/use-push-notifications.ts`
- Modify: `src/app/_layout.tsx`

Implement:
- Register for push tokens via Expo Notifications
- Store push token in Supabase profiles table
- Send notifications when: partner rates a property, partner adds a property, partner comments
- Notification triggers via Supabase database webhooks or Edge Functions

**Commit:** `feat: add push notifications for partner activity`

---

### Task 25: Final QA & Testing

**Step 1: Run all tests**

```bash
npx jest --coverage
```

Expected: 80%+ coverage.

**Step 2: Test complete user flows**

Manual testing checklist:
- [ ] Register new account
- [ ] Create hunt
- [ ] Share invite code
- [ ] Partner joins hunt
- [ ] Add property (manual)
- [ ] Add property (URL paste with auto-extract)
- [ ] Take/upload photos
- [ ] Rate property (both partners)
- [ ] View comparison reveal
- [ ] Add comments
- [ ] Real-time: see partner's activity appear instantly
- [ ] Push notifications received
- [ ] Sign out and sign back in

**Step 3: Fix any issues found**

**Step 4: Commit**

```bash
git commit -m "test: add comprehensive test coverage and fix QA issues"
```

---

### Task 26: EAS Build & App Store Prep

**Step 1: Configure EAS**

Run:
```bash
npx eas init
npx eas build:configure
```

**Step 2: Create production build**

```bash
eas build --platform ios --profile production
eas build --platform android --profile production
```

**Step 3: Submit to stores**

```bash
eas submit --platform ios
eas submit --platform android
```

**Commit:** `chore: configure EAS build and prepare for store submission`

---

## Summary

| Phase | Days | Tasks | Key Deliverable |
|---|---|---|---|
| 1. Bootstrap | 1-2 | 1-6 | Running Expo app with Supabase schema, theme, navigation |
| 2. Auth & Hunt | 3-5 | 7-9 | Login/register, create/join hunt with invite codes |
| 3. Properties | 6-9 | 10-13 | Add, list, detail views for properties |
| 4. Photos | 10-11 | 14 | Camera capture, upload, gallery |
| 5. Ratings | 12-14 | 15-17 | Rate, reveal mechanic, comparison view |
| 6. Comments | 15-16 | 18-19 | Threaded comments, real-time sync |
| 7. Profile | 17 | 20 | Profile screen, settings |
| 8. Marketing | 18-19 | 21-22 | Generated images (nano-banana), landing page |
| 9. Launch | 20-21 | 23-26 | URL scraping, push notifications, QA, store submission |

**Total: 26 tasks across 9 phases over ~21 days.**

**Image generation tasks using nano-banana skill:** Tasks 5 (app icon, splash) and 21 (hero, feature graphic, OG image, app store screenshots).
