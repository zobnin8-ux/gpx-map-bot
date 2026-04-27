import { GpxSegment } from './types';

/**
 * Generates a self-contained HTML file with an interactive Leaflet map
 * displaying all GPX segments with a legend and click popups.
 */
export function generateMapHtml(segments: GpxSegment[]): string {
  // Prepare segment data for embedding in the HTML
  const segmentData = segments.map((seg) => ({
    name: seg.name,
    color: seg.color,
    distanceNm: seg.distanceNm,
    avgSpeedKnots: seg.avgSpeedKnots,
    coords: seg.points.map((p) => [p.lat, p.lon]),
  }));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>GPX Track Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    html, body {
      width: 100%;
      height: 100%;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, sans-serif;
    }

    #map {
      width: 100%;
      height: 100%;
    }

    .legend {
      position: absolute;
      top: 12px;
      right: 12px;
      z-index: 1000;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      border-radius: 10px;
      padding: 14px 18px;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
      max-width: 280px;
      max-height: calc(100vh - 24px);
      overflow-y: auto;
    }

    .legend h3 {
      font-size: 13px;
      font-weight: 700;
      color: #1a1a2e;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid #e0e0e0;
    }

    .legend-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 10px;
      padding-bottom: 10px;
      border-bottom: 1px solid #f0f0f0;
    }

    .legend-item:last-child {
      margin-bottom: 0;
      padding-bottom: 0;
      border-bottom: none;
    }

    .legend-color {
      width: 20px;
      height: 4px;
      border-radius: 2px;
      flex-shrink: 0;
      margin-top: 7px;
    }

    .legend-info {
      flex: 1;
      min-width: 0;
    }

    .legend-name {
      font-size: 13px;
      font-weight: 600;
      color: #1a1a2e;
      word-break: break-word;
      line-height: 1.3;
    }

    .legend-metric {
      font-size: 11.5px;
      color: #555;
      margin-top: 2px;
      line-height: 1.4;
    }

    .leaflet-popup-content {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      color: #1a1a2e;
      margin: 10px 14px;
    }

    .popup-title {
      font-weight: 700;
      font-size: 14px;
      margin-bottom: 6px;
      color: #1a1a2e;
    }

    .popup-metric {
      color: #444;
      margin: 2px 0;
    }

    /* Scrollbar styling */
    .legend::-webkit-scrollbar {
      width: 4px;
    }
    .legend::-webkit-scrollbar-track {
      background: transparent;
    }
    .legend::-webkit-scrollbar-thumb {
      background: #ccc;
      border-radius: 4px;
    }

    /* Mobile adjustments */
    @media (max-width: 480px) {
      .legend {
        top: auto;
        bottom: 12px;
        right: 8px;
        left: 8px;
        max-width: none;
        max-height: 35vh;
        padding: 12px 14px;
      }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="legend" id="legend"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const segments = ${JSON.stringify(segmentData)};

    // Initialize map
    const map = L.map('map', {
      zoomControl: true,
      attributionControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    // Build legend
    const legendEl = document.getElementById('legend');
    let legendHtml = '<h3>Segments</h3>';

    const allBounds = [];

    segments.forEach(function(seg, idx) {
      // Format metrics
      const dist = seg.distanceNm.toFixed(1) + ' NM';
      const speed = seg.avgSpeedKnots !== null
        ? seg.avgSpeedKnots.toFixed(1) + ' kt'
        : 'N/A';

      // Add polyline to map
      const polyline = L.polyline(seg.coords, {
        color: seg.color,
        weight: 5,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);

      // Popup
      polyline.bindPopup(
        '<div class="popup-title">' + seg.name + '</div>' +
        '<div class="popup-metric">Distance: ' + dist + '</div>' +
        '<div class="popup-metric">Average speed: ' + speed + '</div>'
      );

      // Collect bounds
      if (seg.coords.length > 0) {
        allBounds.push(polyline.getBounds());
      }

      // Legend entry
      legendHtml += '<div class="legend-item">' +
        '<div class="legend-color" style="background:' + seg.color + '"></div>' +
        '<div class="legend-info">' +
          '<div class="legend-name">' + seg.name + '</div>' +
          '<div class="legend-metric">Distance: ' + dist + '</div>' +
          '<div class="legend-metric">Avg speed: ' + speed + '</div>' +
        '</div>' +
      '</div>';
    });

    legendEl.innerHTML = legendHtml;

    // Fit bounds
    if (allBounds.length > 0) {
      let combined = allBounds[0];
      for (let i = 1; i < allBounds.length; i++) {
        combined = combined.extend(allBounds[i]);
      }
      map.fitBounds(combined, { padding: [30, 30] });
    } else {
      map.setView([0, 0], 2);
    }
  </script>
</body>
</html>`;
}
