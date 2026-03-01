import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { supabase } from '@/lib/supabase';
import { uploadPropertyPhoto } from '@/lib/storage';

interface Photo {
  readonly id: string;
  readonly property_id: string;
  readonly hunt_id: string;
  readonly uploaded_by: string;
  readonly storage_path: string;
  readonly caption: string | null;
  readonly created_at: string;
  readonly signedUrl?: string;
}

interface UsePhotoPickerResult {
  readonly photos: readonly Photo[];
  readonly loading: boolean;
  readonly fetchPhotos: (propertyId: string) => Promise<void>;
  readonly pickFromLibrary: (huntId: string, propertyId: string, userId: string) => Promise<void>;
  readonly takePhoto: (huntId: string, propertyId: string, userId: string) => Promise<void>;
  readonly deletePhoto: (photoId: string, storagePath: string) => Promise<void>;
}

export function usePhotoPicker(): UsePhotoPickerResult {
  const [photos, setPhotos] = useState<readonly Photo[]>([]);
  const [loading, setLoading] = useState(false);

  async function fetchPhotos(propertyId: string) {
    setLoading(true);
    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false });

    if (error) {
      setLoading(false);
      return;
    }

    // Get signed URLs for all photos
    const photosWithUrls = await Promise.all(
      (data ?? []).map(async (photo) => {
        const { data: urlData } = await supabase.storage
          .from('property-photos')
          .createSignedUrl(photo.storage_path, 3600);
        return { ...photo, signedUrl: urlData?.signedUrl };
      })
    );

    setPhotos(photosWithUrls);
    setLoading(false);
  }

  async function uploadAndSave(
    huntId: string,
    propertyId: string,
    userId: string,
    asset: ImagePicker.ImagePickerAsset
  ) {
    setLoading(true);
    try {
      const { storagePath, signedUrl } = await uploadPropertyPhoto(
        huntId,
        propertyId,
        asset.uri,
        asset.mimeType ?? 'image/jpeg'
      );

      const { data, error } = await supabase
        .from('photos')
        .insert({
          property_id: propertyId,
          uploaded_by: userId,
          storage_path: storagePath,
        })
        .select()
        .single();

      if (error) throw error;

      setPhotos((prev) => [{ ...data, signedUrl }, ...prev]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed.';
      Alert.alert('Upload Error', message);
    } finally {
      setLoading(false);
    }
  }

  async function pickFromLibrary(huntId: string, propertyId: string, userId: string) {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted) {
      Alert.alert('Permission Required', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: false,
    });

    if (result.canceled || !result.assets[0]) return;
    await uploadAndSave(huntId, propertyId, userId, result.assets[0]);
  }

  async function takePhoto(huntId: string, propertyId: string, userId: string) {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      Alert.alert('Permission Required', 'Please allow camera access.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (result.canceled || !result.assets[0]) return;
    await uploadAndSave(huntId, propertyId, userId, result.assets[0]);
  }

  async function deletePhoto(photoId: string, storagePath: string) {
    try {
      await supabase.storage.from('property-photos').remove([storagePath]);
      await supabase.from('photos').delete().eq('id', photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Delete failed.';
      Alert.alert('Error', message);
    }
  }

  return { photos, loading, fetchPhotos, pickFromLibrary, takePhoto, deletePhoto };
}
