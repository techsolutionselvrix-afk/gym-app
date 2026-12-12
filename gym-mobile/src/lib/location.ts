import * as Location from 'expo-location';

export type Coords = { latitude: number; longitude: number };

export class LocationError extends Error {
  /** True when the user denied the prompt, so the UI can explain how to undo it. */
  denied: boolean;
  constructor(message: string, denied = false) {
    super(message);
    this.denied = denied;
  }
}

/**
 * Ask for permission and read the device's current position.
 * expo-location uses the browser's Geolocation API on web, so this is one
 * code path for both.
 */
export async function getCurrentCoords(): Promise<Coords> {
  let status: Location.PermissionStatus;
  try {
    ({ status } = await Location.requestForegroundPermissionsAsync());
  } catch {
    throw new LocationError('Location is not available on this device.');
  }

  if (status !== 'granted') {
    throw new LocationError(
      'Location permission was denied. Allow location access for this site in your browser or device settings, then try again.',
      true,
    );
  }

  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  } catch {
    throw new LocationError(
      "Couldn't get a fix on your location. Make sure location services are on and try again.",
    );
  }
}

/** Google Maps link for a pin — opens in the app on mobile, the site on desktop. */
export function mapsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function formatCoords(lat: number, lng: number) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
