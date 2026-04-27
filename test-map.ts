import * as fs from 'fs';
import * as path from 'path';
import { parseGpxFile } from './src/gpx';
import { generateMapHtml } from './src/mapGenerator';

const gpxFiles = ['1.gpx', '2.gpx', '3.gpx', '4.gpx', '5.gpx', '6.gpx'];
const segments = [];

for (let i = 0; i < gpxFiles.length; i++) {
  const filePath = path.join(__dirname, gpxFiles[i]);
  if (fs.existsSync(filePath)) {
    try {
      const seg = parseGpxFile(filePath, gpxFiles[i].replace('.gpx', ''), i);
      console.log(`✅ ${gpxFiles[i]}: ${seg.points.length} points, ${seg.distanceNm.toFixed(1)} NM, ${seg.avgSpeedKnots !== null ? seg.avgSpeedKnots.toFixed(1) + ' kt' : 'N/A'}`);
      segments.push(seg);
    } catch (e: any) {
      console.error(`❌ ${gpxFiles[i]}: ${e.message}`);
    }
  }
}

if (segments.length > 0) {
  const html = generateMapHtml(segments);
  const outDir = path.join(__dirname, 'public', 'maps', 'test');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf-8');
  console.log(`\n🗺 Map saved to: public/maps/test/index.html`);
  console.log(`🌐 Open: http://localhost:3000/maps/test/index.html`);
}
