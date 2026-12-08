import { VIT_CHENNAI_VECTOR, type VectorMapData } from './vitChennaiData';

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface MapRegion {
  id: string;
  name: string;
  subtitle: string;
  aspectRatio: number;
  vector: VectorMapData;
  /**
   * WGS84 bounding box matching the edges of the map coordinate frame.
   * Used by `projectGeoToMapPct` once drone/EXIF geotags are calibrated.
   */
  bounds: GeoBounds;
  /**
   * Set to true once drone GPS telemetry and map bounds are calibrated.
   * While false, pins are not plotted onto the map to avoid misleading placement.
   */
  geotagCalibrated: boolean;
}

export const MAP_REGIONS: MapRegion[] = [
  {
    id: 'vit-chennai',
    name: 'VIT Chennai',
    subtitle: 'CAMPUS SURVEY SECTOR',
    aspectRatio: VIT_CHENNAI_VECTOR.viewBoxWidth / VIT_CHENNAI_VECTOR.viewBoxHeight,
    vector: VIT_CHENNAI_VECTOR,
    // Approximate campus bounds (uncalibrated placeholder until drone geotags are available)
    bounds: {
      minLat: 12.8385,
      maxLat: 12.8455,
      minLon: 80.1505,
      maxLon: 80.1585,
    },
    geotagCalibrated: false,
  },
];

export const DEFAULT_MAP_REGION = MAP_REGIONS[0];

/**
 * Project a WGS84 coordinate onto normalized percentage coordinates (0–100)
 * within a calibrated MapRegion. Returns null if uncalibrated or out of bounds.
 */
export function projectGeoToMapPct(
  lat: number,
  lon: number,
  region: MapRegion,
): { leftPct: number; topPct: number } | null {
  if (!region.geotagCalibrated) return null;
  const { minLat, maxLat, minLon, maxLon } = region.bounds;
  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) {
    return null;
  }
  const spanLon = maxLon - minLon;
  const spanLat = maxLat - minLat;
  if (spanLon <= 0 || spanLat <= 0) return null;

  const leftPct = ((lon - minLon) / spanLon) * 100;
  const topPct = (1 - (lat - minLat) / spanLat) * 100;
  return { leftPct, topPct };
}
