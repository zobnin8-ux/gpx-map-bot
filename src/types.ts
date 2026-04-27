/** A single track point from a GPX file */
export interface TrackPoint {
  lat: number;
  lon: number;
  time?: Date;
}

/** Parsed segment data from one GPX file */
export interface GpxSegment {
  name: string;
  points: TrackPoint[];
  distanceNm: number;
  durationHours: number | null;
  avgSpeedKnots: number | null;
  color: string;
}

/** Uploaded file metadata stored during a user session */
export interface UploadedFile {
  originalName: string;
  filePath: string;
}

/** A user's active upload session */
export interface UserSession {
  userId: number;
  sessionDir: string;
  files: UploadedFile[];
  createdAt: Date;
}
