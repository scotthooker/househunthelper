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
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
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
    [
      'expo-notifications',
      {
        icon: './assets/images/icon.png',
        color: '#1a1a2e',
      },
    ],
  ],
});
