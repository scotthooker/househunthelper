import { supabase } from './supabase';

interface UploadResult {
  readonly storagePath: string;
  readonly signedUrl: string;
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
