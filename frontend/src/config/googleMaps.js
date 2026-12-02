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

export const FALLBACK_MAP_CENTER = { lat: 20.5937, lng: 78.9629 };

export const useSharedGoogleMaps = () => useJsApiLoader(GOOGLE_MAPS_LOADER_OPTIONS);

export const getComplaintCoords = (complaint) => {
  if (!complaint?.location) return null;
  if (Array.isArray(complaint.location) && complaint.location.length >= 2) {
    const lat = Number(complaint.location[0]);
    const lng = Number(complaint.location[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      return { lat, lng };
    }
    return null;
  }
  const lat = Number(complaint.location.lat);
  const lng = Number(complaint.location.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return { lat, lng };
  }
  return null;
};

const haversineKm = (a, b) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const isDefaultDelhiFallback = (point) =>
  Math.abs(point.lat - 28.6139) < 0.0005 &&
  Math.abs(point.lng - 77.209) < 0.0005 &&
  !point.hasAddress;

/**
 * Finds the densest geographic hotspot cluster (areas where multiple complaints
 * are submitted within `radiusKm`) so maps open directly on active hotspots
 * instead of a hardcoded default city or zoomed-out view.
 */
export const getHotspotCluster = (complaints = [], radiusKm = 25) => {
  const points = [];
  for (const c of complaints) {
    const coords = getComplaintCoords(c);
    if (!coords) continue;
    points.push({
      lat: coords.lat,
      lng: coords.lng,
      hasAddress: Boolean(c.locationAddress || c.location?.address || c.city || c.area),
      createdAt: c.createdAt ? new Date(c.createdAt).getTime() : 0,
    });
  }

  if (points.length === 0) {
    return { center: FALLBACK_MAP_CENTER, points: [] };
  }

  // Prefer real geocoded points over empty-address Delhi fallbacks when possible
  const realPoints = points.filter((p) => !isDefaultDelhiFallback(p));
  const candidates = realPoints.length > 0 ? realPoints : points;

  let bestCluster = [candidates[0]];
  let bestScore = -1;
  let bestLatest = 0;

  for (const anchor of candidates) {
    const cluster = candidates.filter((p) => haversineKm(anchor, p) <= radiusKm);
    const latest = cluster.reduce((max, p) => Math.max(max, p.createdAt), 0);
    if (
      cluster.length > bestScore ||
      (cluster.length === bestScore && latest > bestLatest)
    ) {
      bestCluster = cluster;
      bestScore = cluster.length;
      bestLatest = latest;
    }
  }

  const avgLat = bestCluster.reduce((sum, p) => sum + p.lat, 0) / bestCluster.length;
  const avgLng = bestCluster.reduce((sum, p) => sum + p.lng, 0) / bestCluster.length;

  return {
    center: { lat: avgLat, lng: avgLng },
    points: bestCluster,
  };
};

export const focusMapOnHotspot = (map, complaints = []) => {
  if (!map || !window.google?.maps) return;
  const { center, points } = getHotspotCluster(complaints);
  if (points.length === 0) return;

  if (points.length === 1) {
    map.setCenter(center);
    map.setZoom(14);
    return;
  }

  const bounds = new window.google.maps.LatLngBounds();
  for (const p of points) {
    bounds.extend({ lat: p.lat, lng: p.lng });
  }

  const ne = bounds.getNorthEast();
  const sw = bounds.getSouthWest();
  const span = Math.max(Math.abs(ne.lat() - sw.lat()), Math.abs(ne.lng() - sw.lng()));

  if (span < 0.002) {
    map.setCenter(center);
    map.setZoom(14);
    return;
  }

  map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  window.google.maps.event.addListenerOnce(map, 'idle', () => {
    const z = map.getZoom();
    if (typeof z === 'number' && z > 15) {
      map.setZoom(15);
    }
  });
};
