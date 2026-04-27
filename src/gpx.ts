import { TrackPoint, GpxSegment } from './types';
import { XMLParser } from 'fast-xml-parser';
import * as fs from 'fs';

const SEGMENT_COLORS = [
  '#d00000', '#0066ff', '#00a86b', '#ff8c00', '#7b2cbf',
  '#111111', '#00b4d8', '#9d0208', '#2d6a4f', '#f72585',
];

/**
 * Returns a color from the palette, cycling if index exceeds available colors.
 */
export function getSegmentColor(index: number): string {
  return SEGMENT_COLORS[index % SEGMENT_COLORS.length];
}

/**
 * Haversine formula: calculates distance in meters between two lat/lon points.
 */
function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates the total distance in nautical miles for an array of track points.
 */
function calculateDistanceNm(points: TrackPoint[]): number {
  let totalMeters = 0;
  for (let i = 1; i < points.length; i++) {
    totalMeters += haversineMeters(
      points[i - 1].lat, points[i - 1].lon,
      points[i].lat, points[i].lon
    );
  }
  return totalMeters / 1852;
}

/**
 * Calculates duration in hours from track point timestamps.
 * Returns null if no valid time data exists.
 */
function calculateDurationHours(points: TrackPoint[]): number | null {
  const times = points
    .filter((p) => p.time !== undefined)
    .map((p) => p.time!.getTime());

  if (times.length < 2) return null;

  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const durationMs = maxTime - minTime;

  if (durationMs <= 0) return null;
  return durationMs / (1000 * 60 * 60);
}

/**
 * Extracts track points from parsed GPX XML structure.
 * Handles both single track segment and multiple track segments.
 */
function extractTrackPoints(parsed: any): TrackPoint[] {
  const points: TrackPoint[] = [];

  const gpx = parsed.gpx || parsed.GPX;
  if (!gpx) return points;

  let tracks = gpx.trk || gpx.TRK;
  if (!tracks) return points;
  if (!Array.isArray(tracks)) tracks = [tracks];

  for (const trk of tracks) {
    let segments = trk.trkseg || trk.TRKSEG;
    if (!segments) continue;
    if (!Array.isArray(segments)) segments = [segments];

    for (const seg of segments) {
      let trkpts = seg.trkpt || seg.TRKPT;
      if (!trkpts) continue;
      if (!Array.isArray(trkpts)) trkpts = [trkpts];

      for (const pt of trkpts) {
        const lat = parseFloat(pt['@_lat'] ?? pt['@_LAT'] ?? pt.lat ?? pt.LAT);
        const lon = parseFloat(pt['@_lon'] ?? pt['@_LON'] ?? pt.lon ?? pt.LON);

        if (isNaN(lat) || isNaN(lon)) continue;

        const timeStr = pt.time || pt.TIME;
        let time: Date | undefined;
        if (timeStr) {
          const parsed = new Date(timeStr);
          if (!isNaN(parsed.getTime())) {
            time = parsed;
          }
        }

        points.push({ lat, lon, time });
      }
    }
  }

  return points;
}

/**
 * Parses a GPX file and returns a GpxSegment with calculated metrics.
 */
export function parseGpxFile(filePath: string, segmentName: string, colorIndex: number): GpxSegment {
  const xmlContent = fs.readFileSync(filePath, 'utf-8');

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    allowBooleanAttributes: true,
  });

  const parsed = parser.parse(xmlContent);
  const points = extractTrackPoints(parsed);

  if (points.length === 0) {
    throw new Error(`No track points found in GPX file: ${segmentName}`);
  }

  const distanceNm = calculateDistanceNm(points);
  const durationHours = calculateDurationHours(points);
  const avgSpeedKnots = durationHours !== null && durationHours > 0
    ? distanceNm / durationHours
    : null;

  return {
    name: segmentName,
    points,
    distanceNm,
    durationHours,
    avgSpeedKnots,
    color: getSegmentColor(colorIndex),
  };
}
