import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { Coordinates, LocationPoint, RouteData, TrafficIncident, RouteComparisonResult, PoiLocationPoint, SimulationState } from '../types/navigation';

interface MapViewProps {
  routeData: RouteData | null;
  comparisonResult: RouteComparisonResult | null;
  currentPosition: Coordinates | null;
  incidents: TrafficIncident[];
  simulationState?: SimulationState;
  onMapClick?: (coords: Coordinates) => void;
}

export const MapView: React.FC<MapViewProps> = ({ 
  routeData, 
  comparisonResult, 
  currentPosition, 
  incidents,
  simulationState,
  onMapClick 
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const incidentMarkersRef = useRef<maplibregl.Marker[]>([]);
  const currentPosMarkerRef = useRef<maplibregl.Marker | null>(null);
  const simulationCarMarkerRef = useRef<maplibregl.Marker | null>(null);

  // マップの初期化
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          'carto-dark': {
            type: 'raster',
            tiles: [
              'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
              'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
              'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
            ],
            tileSize: 256,
            attribution: '&copy; <a href="https://carto.com/">CARTO</a>, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          }
        },
        layers: [
          {
            id: 'carto-dark-layer',
            type: 'raster',
            source: 'carto-dark',
            minzoom: 0,
            maxzoom: 20
          }
        ]
      },
      center: [139.767125, 35.681236], // 東京駅
      zoom: 13,
      pitch: 35,
      attributionControl: false
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    map.on('click', (e) => {
      if (onMapClick) {
        onMapClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      }
    });

    map.on('load', () => {
      // 1. いつものルート（渋滞ライン）
      map.addSource('usual-route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } }
      });

      map.addLayer({
        id: 'usual-route-glow',
        type: 'line',
        source: 'usual-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#EF4444',
          'line-width': 10,
          'line-opacity': 0.35,
          'line-blur': 3
        }
      });

      map.addLayer({
        id: 'usual-route-main',
        type: 'line',
        source: 'usual-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#EF4444',
          'line-width': 4,
          'line-opacity': 0.85,
          'line-dasharray': [2, 2]
        }
      });

      // 2. メイン / 推奨ルート
      map.addSource('route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } }
      });

      map.addLayer({
        id: 'route-glow',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#00F0FF',
          'line-width': 12,
          'line-opacity': 0.4,
          'line-blur': 4
        }
      });

      map.addLayer({
        id: 'route-main',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#00F0FF',
          'line-width': 5,
          'line-opacity': 0.95
        }
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 現在地マーカーの更新（静止時）
  useEffect(() => {
    if (!mapRef.current || !currentPosition || simulationState?.isActive) {
      if (currentPosMarkerRef.current && simulationState?.isActive) {
        currentPosMarkerRef.current.remove();
        currentPosMarkerRef.current = null;
      }
      return;
    }

    if (!currentPosMarkerRef.current) {
      const el = document.createElement('div');
      el.className = 'marker-current';
      currentPosMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([currentPosition.lng, currentPosition.lat])
        .addTo(mapRef.current);
    } else {
      currentPosMarkerRef.current.setLngLat([currentPosition.lng, currentPosition.lat]);
    }
  }, [currentPosition, simulationState?.isActive]);

  // 走行シミュレーションの自車マーカー & カメラ追従 (Phase 4)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!simulationState || !simulationState.isActive) {
      if (simulationCarMarkerRef.current) {
        simulationCarMarkerRef.current.remove();
        simulationCarMarkerRef.current = null;
      }
      return;
    }

    const { currentPosition: carPos, currentHeading } = simulationState;

    if (!simulationCarMarkerRef.current) {
      const el = document.createElement('div');
      el.className = 'simulation-car-marker';
      el.innerHTML = `
        <div class="car-arrow-cone" style="transform: rotate(${currentHeading}deg);">
          <div class="car-body-pulse"></div>
          <div class="car-arrow-head"></div>
        </div>
      `;
      simulationCarMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([carPos.lng, carPos.lat])
        .addTo(map);
    } else {
      simulationCarMarkerRef.current.setLngLat([carPos.lng, carPos.lat]);
      const arrowEl = simulationCarMarkerRef.current.getElement().querySelector('.car-arrow-cone') as HTMLElement;
      if (arrowEl) {
        arrowEl.style.transform = `rotate(${currentHeading}deg)`;
      }
    }

    // カメラ自動追従
    map.easeTo({
      center: [carPos.lng, carPos.lat],
      zoom: 16,
      pitch: 45,
      bearing: currentHeading,
      duration: 150
    });
  }, [simulationState]);

  // 交通事象マーカーの更新
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    incidentMarkersRef.current.forEach(m => m.remove());
    incidentMarkersRef.current = [];

    const activeIncidents = incidents.filter(i => i.isActive);
    for (const inc of activeIncidents) {
      const el = document.createElement('div');
      el.className = `incident-map-marker incident-${inc.type}`;
      el.innerHTML = inc.type === 'accident' ? '⚠️ 事故' : inc.type === 'construction' ? '🚧 工事' : '🔥 渋滞';
      el.title = `${inc.roadName}: ${inc.description} (+${Math.round(inc.delaySeconds / 60)}分)`;

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([inc.lng, inc.lat])
        .addTo(map);

      incidentMarkersRef.current.push(marker);
    }
  }, [incidents]);

  // ルート描画の更新
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const mainSource = map.getSource('route') as maplibregl.GeoJSONSource;
    const usualSource = map.getSource('usual-route') as maplibregl.GeoJSONSource;

    const clearSources = () => {
      if (mainSource) mainSource.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
      if (usualSource) usualSource.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
    };

    if (!routeData && !comparisonResult) {
      clearSources();
      return;
    }

    const createCustomMarker = (point: LocationPoint, type: 'origin' | 'waypoint' | 'destination' | 'poi', label: string, isPoi = false) => {
      const container = document.createElement('div');
      container.className = 'marker-wrapper';
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.alignItems = 'center';
      container.style.cursor = 'pointer';

      const el = document.createElement('div');
      el.className = isPoi ? 'custom-marker marker-poi' : `custom-marker marker-${type}`;
      el.innerHTML = label;
      el.title = point.name;

      const labelEl = document.createElement('div');
      labelEl.className = 'marker-label-badge';
      labelEl.innerText = point.name;
      labelEl.style.marginTop = '4px';
      labelEl.style.padding = '2px 8px';
      labelEl.style.background = isPoi ? 'rgba(139, 92, 246, 0.85)' : 'rgba(7, 10, 17, 0.85)';
      labelEl.style.border = isPoi ? '1px solid #C4B5FD' : '1px solid var(--border-glow)';
      labelEl.style.borderRadius = '6px';
      labelEl.style.color = '#FFFFFF';
      labelEl.style.fontSize = '11px';
      labelEl.style.fontWeight = '600';
      labelEl.style.whiteSpace = 'nowrap';
      labelEl.style.boxShadow = '0 2px 8px rgba(0,0,0,0.5)';
      labelEl.style.backdropFilter = 'blur(8px)';

      container.appendChild(el);
      container.appendChild(labelEl);

      const marker = new maplibregl.Marker({ element: container, anchor: 'top' })
        .setLngLat([point.lng, point.lat])
        .addTo(map);

      markersRef.current.push(marker);
    };

    const updateLayers = () => {
      const bounds = new maplibregl.LngLatBounds();

      if (comparisonResult) {
        if (usualSource) {
          usualSource.setData({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: comparisonResult.usualRouteData.coordinates }
          });
        }
        if (mainSource) {
          mainSource.setData({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: comparisonResult.recommendedRouteData.coordinates }
          });
        }

        createCustomMarker(comparisonResult.usualProfile.origin, 'origin', 'S');
        comparisonResult.usualProfile.defaultWaypoints.forEach((wp, idx) => {
          createCustomMarker(wp, 'waypoint', `W${idx + 1}`);
        });
        createCustomMarker(comparisonResult.usualProfile.destination, 'destination', 'G');

        comparisonResult.usualRouteData.coordinates.forEach(c => bounds.extend(c as [number, number]));
        comparisonResult.recommendedRouteData.coordinates.forEach(c => bounds.extend(c as [number, number]));
      } else if (routeData) {
        if (usualSource) {
          usualSource.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
        }
        if (mainSource) {
          mainSource.setData({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: routeData.coordinates }
          });
        }

        createCustomMarker(routeData.origin, 'origin', 'S');
        routeData.waypoints.forEach((wp, idx) => {
          const isPoiPoint = 'category' in wp;
          const poiLabel = (wp as PoiLocationPoint).category === 'convenience' ? '🏪' : (wp as PoiLocationPoint).category === 'gas_station' ? '⛽' : '☕';
          createCustomMarker(wp, isPoiPoint ? 'poi' : 'waypoint', isPoiPoint ? poiLabel : `W${idx + 1}`, isPoiPoint);
        });
        createCustomMarker(routeData.destination, 'destination', 'G');

        routeData.coordinates.forEach(c => bounds.extend(c as [number, number]));
      }

      if (!bounds.isEmpty() && (!simulationState || !simulationState.isActive)) {
        map.fitBounds(bounds, {
          padding: { top: 120, bottom: 280, left: 60, right: 380 },
          maxZoom: 15,
          duration: 1000
        });
      }
    };

    if (map.isStyleLoaded()) {
      updateLayers();
    } else {
      map.once('load', updateLayers);
    }
  }, [routeData, comparisonResult]);

  return <div ref={mapContainerRef} className="map-container" />;
};
