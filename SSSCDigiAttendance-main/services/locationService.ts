import * as Location from 'expo-location';
import { COLLEGE_LOCATION } from '@/constants/config';

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function checkIfAtCollege(): Promise<{
  isAtCollege: boolean;
  distance: number;
  error?: string;
}> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return { isAtCollege: false, distance: -1, error: 'Location permission denied' };
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const distance = getDistanceMeters(
      location.coords.latitude,
      location.coords.longitude,
      COLLEGE_LOCATION.latitude,
      COLLEGE_LOCATION.longitude
    );

    const isAtCollege = distance <= COLLEGE_LOCATION.radius;
    return { isAtCollege, distance: Math.round(distance) };
  } catch (e: any) {
    return { isAtCollege: false, distance: -1, error: e.message };
  }
}
