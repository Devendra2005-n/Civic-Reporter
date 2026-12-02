import { useJsApiLoader } from '@react-google-maps/api';

// Shared constants prevent @react-google-maps/api from throwing
// "Loader must not be called again with different options" across routes.
export const GOOGLE_MAPS_LIBRARIES = ['marker'];
export const GOOGLE_MAPS_IDS = ['civic_map'];

export const GOOGLE_MAPS_LOADER_OPTIONS = {
  id: 'google-map-script',
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  mapIds: GOOGLE_MAPS_IDS,
  libraries: GOOGLE_MAPS_LIBRARIES,
};

export const useSharedGoogleMaps = () => useJsApiLoader(GOOGLE_MAPS_LOADER_OPTIONS);
