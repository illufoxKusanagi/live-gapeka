import { useCallback, useEffect, useRef, useState } from 'react';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import {
    AttributionControl,
    type GeoJSONSource,
    Map as MapLibreMap,
    type MapLayerMouseEvent,
    NavigationControl,
    Popup,
    ScaleControl,
    setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {
    buildArticulatedTrainCarsGeoJson,
    CAR_ICON_SIZE_EXPRESSION,
    formatMapTrainLabel,
} from '@/lib/trainsets/articulation';
import { resolveTrainConsist } from '@/lib/trainsets/catalog';
import { ensureCarUnitSprite, registerAllCarUnitSprites } from '@/lib/trainsets/unit-sprites';
import { cn } from '@/lib/utils';
import type { ActiveTrainState, BasemapStyle, RailOverlayLayer, RailSpinesMap, Station } from '@/types/gapeka';

setWorkerUrl(maplibreWorkerUrl);

function escapeHtml(value: unknown): string {
    const raw =
        typeof value === 'string'
            ? value
            : typeof value === 'number' || typeof value === 'boolean'
              ? String(value)
              : '';
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export interface FlyToTarget {
    center: [number, number];
    zoom: number;
    key: number;
}

export interface SelectedRouteData {
    passedCoords: [number, number][];
    remainingCoords: [number, number][];
    color: string;
}

interface RailMapProps {
    basemap: BasemapStyle;
    railOverlay: RailOverlayLayer;
    stations: Station[];
    stationsMap: Map<string, Station>;
    spines: RailSpinesMap;
    railNetwork: FeatureCollection | null;
    activeTrains: ActiveTrainState[];
    selectedTrainId: string | null;
    selectedStationCode: string | null;
    selectedRoute: SelectedRouteData | null;
    followTrain: boolean;
    flyToTarget: FlyToTarget | null;
    hasRightPanelOpen?: boolean;
    onSelectTrain: (trainId: string) => void;
    onSelectStation: (stationCode: string) => void;
}

const BASEMAP_URLS: Record<'dark' | 'darkRef' | 'satellite' | 'light' | 'lightRef', string[]> = {
    dark: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    darkRef: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    satellite: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    light: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    lightRef: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
};

function buildStationsGeoJson(stations: Station[]): FeatureCollection<Point> {
    return {
        type: 'FeatureCollection',
        features: stations.map((s) => ({
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [s.lng, s.lat],
            },
            properties: {
                code: s.code,
                name: s.name,
                daop: s.daop,
                network: s.network,
                isMajor: s.isMajor ? 1 : 0,
            },
        })),
    };
}

function buildTrainsGeoJson(trains: ActiveTrainState[], selectedTrainId: string | null): FeatureCollection<Point> {
    const features: Feature<Point>[] = trains.map((t) => {
        const consist = resolveTrainConsist(t.train);
        const sortKey =
            t.train.id === selectedTrainId
                ? 100
                : t.train.category === 'whoosh'
                  ? 20
                  : t.train.category === 'intercity' || t.train.category === 'freight'
                    ? 10
                    : 1;
        return {
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [t.lng, t.lat],
            },
            properties: {
                id: t.train.id,
                kaNumber: t.train.kaNumber,
                shortLabel: formatMapTrainLabel(t.train.category, t.train.kaNumber),
                name: t.train.name,
                category: t.train.category,
                color: t.train.lineColor || '#f97316',
                bearing: t.bearingDeg,
                speedKmh: t.speedKmh,
                status: t.status,
                currentStopCode: t.currentStopCode ?? '',
                nextStopCode: t.nextCommercialStop?.code ?? '',
                rollingStock: consist.rollingStock,
                formationShort: consist.formationShort,
                sortKey,
            },
        };
    });
    return {
        type: 'FeatureCollection',
        features,
    };
}

function buildSelectedRouteGeoJson(route: SelectedRouteData | null): {
    passed: FeatureCollection<LineString>;
    remaining: FeatureCollection<LineString>;
} {
    if (!route) {
        return {
            passed: { type: 'FeatureCollection', features: [] },
            remaining: { type: 'FeatureCollection', features: [] },
        };
    }
    return {
        passed:
            route.passedCoords.length >= 2
                ? {
                      type: 'FeatureCollection',
                      features: [
                          {
                              type: 'Feature',
                              geometry: { type: 'LineString', coordinates: route.passedCoords },
                              properties: { color: route.color },
                          },
                      ],
                  }
                : { type: 'FeatureCollection', features: [] },
        remaining:
            route.remainingCoords.length >= 2
                ? {
                      type: 'FeatureCollection',
                      features: [
                          {
                              type: 'Feature',
                              geometry: { type: 'LineString', coordinates: route.remainingCoords },
                              properties: { color: route.color },
                          },
                      ],
                  }
                : { type: 'FeatureCollection', features: [] },
    };
}

export function RailMap({
    basemap,
    railOverlay,
    stations,
    stationsMap,
    spines,
    railNetwork,
    activeTrains,
    selectedTrainId,
    selectedStationCode,
    selectedRoute,
    followTrain,
    flyToTarget,
    hasRightPanelOpen = false,
    onSelectTrain,
    onSelectStation,
}: RailMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const mapReadyRef = useRef(false);
    const [mapReady, setMapReady] = useState(false);
    const userInteractingRef = useRef(false);
    const isZoomingRef = useRef(false);
    const onSelectTrainRef = useRef(onSelectTrain);
    const onSelectStationRef = useRef(onSelectStation);
    const stationsRef = useRef(stations);
    const stationsMapRef = useRef(stationsMap);
    const spinesRef = useRef(spines);
    const railNetworkRef = useRef(railNetwork);
    const activeTrainsRef = useRef(activeTrains);
    const selectedTrainIdRef = useRef(selectedTrainId);
    const selectedRouteRef = useRef(selectedRoute);
    const basemapRef = useRef(basemap);
    const railOverlayRef = useRef(railOverlay);

    onSelectTrainRef.current = onSelectTrain;
    onSelectStationRef.current = onSelectStation;
    stationsRef.current = stations;
    stationsMapRef.current = stationsMap;
    spinesRef.current = spines;
    railNetworkRef.current = railNetwork;
    activeTrainsRef.current = activeTrains;
    selectedTrainIdRef.current = selectedTrainId;
    selectedRouteRef.current = selectedRoute;
    basemapRef.current = basemap;
    railOverlayRef.current = railOverlay;

    const syncArticulatedCars = useCallback(() => {
        const map = mapRef.current;
        if (!map || !mapReadyRef.current) return;
        const carsSrc = map.getSource('trains-cars-source') as GeoJSONSource | undefined;
        if (!carsSrc) return;
        void carsSrc.setData(
            buildArticulatedTrainCarsGeoJson(
                map,
                activeTrainsRef.current,
                spinesRef.current,
                stationsMapRef.current,
                selectedTrainIdRef.current,
            ),
        );
    }, []);

    // Initialize MapLibre GL instance once
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const map = new MapLibreMap({
            container: containerRef.current,
            center: [109.5, -7.1],
            zoom: 6.8,
            minZoom: 4.5,
            maxZoom: 17.5,
            attributionControl: false,
            style: {
                version: 8,
                glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
                sources: {
                    'basemap-dark': {
                        type: 'raster',
                        tiles: BASEMAP_URLS.dark,
                        tileSize: 256,
                        maxzoom: 15,
                        attribution: '© Esri, HERE, Garmin, © OpenStreetMap',
                    },
                    'basemap-dark-ref': {
                        type: 'raster',
                        tiles: BASEMAP_URLS.darkRef,
                        tileSize: 256,
                        maxzoom: 15,
                    },
                    'basemap-satellite': {
                        type: 'raster',
                        tiles: BASEMAP_URLS.satellite,
                        tileSize: 256,
                        maxzoom: 17,
                        attribution: '© Esri World Imagery',
                    },
                    'basemap-light': {
                        type: 'raster',
                        tiles: BASEMAP_URLS.light,
                        tileSize: 256,
                        maxzoom: 15,
                        attribution: '© Esri, HERE, Garmin, © OpenStreetMap',
                    },
                    'basemap-light-ref': {
                        type: 'raster',
                        tiles: BASEMAP_URLS.lightRef,
                        tileSize: 256,
                        maxzoom: 15,
                    },
                },
                layers: [
                    {
                        id: 'basemap-dark-layer',
                        type: 'raster',
                        source: 'basemap-dark',
                        layout: { visibility: basemapRef.current === 'dark' ? 'visible' : 'none' },
                    },
                    {
                        id: 'basemap-dark-ref-layer',
                        type: 'raster',
                        source: 'basemap-dark-ref',
                        layout: { visibility: basemapRef.current === 'dark' ? 'visible' : 'none' },
                    },
                    {
                        id: 'basemap-satellite-layer',
                        type: 'raster',
                        source: 'basemap-satellite',
                        layout: { visibility: basemapRef.current === 'satellite' ? 'visible' : 'none' },
                    },
                    {
                        id: 'basemap-light-layer',
                        type: 'raster',
                        source: 'basemap-light',
                        layout: { visibility: basemapRef.current === 'light' ? 'visible' : 'none' },
                    },
                    {
                        id: 'basemap-light-ref-layer',
                        type: 'raster',
                        source: 'basemap-light-ref',
                        layout: { visibility: basemapRef.current === 'light' ? 'visible' : 'none' },
                    },
                ],
            },
        });

        map.addControl(new NavigationControl({ showCompass: true, visualizePitch: false }), 'bottom-right');
        map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
        map.addControl(new AttributionControl({ compact: true }), 'bottom-right');

        const hoverPopup = new Popup({
            closeButton: false,
            closeOnClick: false,
            offset: 12,
            maxWidth: '280px',
        });

        map.on('dragstart', () => {
            userInteractingRef.current = true;
        });
        map.on('dragend', () => {
            userInteractingRef.current = false;
        });
        map.on('zoomstart', () => {
            isZoomingRef.current = true;
        });
        map.on('zoomend', () => {
            isZoomingRef.current = false;
        });

        let initialized = false;
        let disposed = false;

        const setupCustomLayers = async () => {
            if (initialized || disposed) return;
            initialized = true;

            map.on('styleimagemissing', (e) => {
                if (!disposed && e.id) {
                    void ensureCarUnitSprite(map, e.id);
                }
            });

            await registerAllCarUnitSprites(map, () => disposed);
            if (disposed) return;

            // National Rail Network GeoJSON
            map.addSource('rail-network-source', {
                type: 'geojson',
                data: railNetworkRef.current ?? { type: 'FeatureCollection', features: [] },
            });

            map.addLayer({
                id: 'rail-network-casing',
                type: 'line',
                source: 'rail-network-source',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': '#020617',
                    'line-opacity': 0.55,
                    'line-width': ['match', ['get', 'network'], 'WHOOSH', 6, 'KRL', 4, 'MRT', 4.5, 'LRT', 4, 3.2],
                },
            });

            map.addLayer({
                id: 'rail-network-line',
                type: 'line',
                source: 'rail-network-source',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': [
                        'match',
                        ['get', 'network'],
                        'WHOOSH',
                        '#ef4444',
                        'KRL',
                        '#06b6d4',
                        'MRT',
                        '#14b8a6',
                        'LRT',
                        '#a855f7',
                        'SUMATRA',
                        '#f59e0b',
                        '#64748b',
                    ],
                    'line-opacity': [
                        'match',
                        ['get', 'network'],
                        'WHOOSH',
                        0.92,
                        'KRL',
                        0.82,
                        'MRT',
                        0.88,
                        'LRT',
                        0.85,
                        0.68,
                    ],
                    'line-width': ['match', ['get', 'network'], 'WHOOSH', 3.2, 'KRL', 2.1, 'MRT', 2.5, 'LRT', 2.2, 1.6],
                },
            });

            // Selected Train Route Highlight
            const initialRoute = buildSelectedRouteGeoJson(selectedRouteRef.current);
            map.addSource('selected-route-passed-source', {
                type: 'geojson',
                data: initialRoute.passed,
            });
            map.addSource('selected-route-remaining-source', {
                type: 'geojson',
                data: initialRoute.remaining,
            });

            map.addLayer({
                id: 'selected-route-passed-layer',
                type: 'line',
                source: 'selected-route-passed-source',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': '#94a3b8',
                    'line-width': 3,
                    'line-opacity': 0.55,
                    'line-dasharray': [2, 2],
                },
            });

            map.addLayer({
                id: 'selected-route-remaining-glow',
                type: 'line',
                source: 'selected-route-remaining-source',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': ['coalesce', ['get', 'color'], '#f97316'],
                    'line-width': 8,
                    'line-opacity': 0.28,
                },
            });

            map.addLayer({
                id: 'selected-route-remaining-layer',
                type: 'line',
                source: 'selected-route-remaining-source',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: {
                    'line-color': ['coalesce', ['get', 'color'], '#f97316'],
                    'line-width': 3.6,
                    'line-opacity': 0.96,
                },
            });

            // Stations Source & Layers
            map.addSource('stations-source', {
                type: 'geojson',
                data: buildStationsGeoJson(stationsRef.current),
            });

            map.addLayer({
                id: 'stations-minor-circle',
                type: 'circle',
                source: 'stations-source',
                minzoom: 10.2,
                filter: ['==', ['get', 'isMajor'], 0],
                paint: {
                    'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.2, 2.5, 14, 4.5],
                    'circle-color': '#0f172a',
                    'circle-stroke-color': '#94a3b8',
                    'circle-stroke-width': 1.25,
                },
            });

            map.addLayer({
                id: 'stations-major-circle',
                type: 'circle',
                source: 'stations-source',
                minzoom: 5.5,
                filter: ['==', ['get', 'isMajor'], 1],
                paint: {
                    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5.5, 3.5, 10, 5.5, 14, 7],
                    'circle-color': '#0f172a',
                    'circle-stroke-color': '#f8fafc',
                    'circle-stroke-width': 1.8,
                },
            });

            map.addLayer({
                id: 'stations-selected-ring',
                type: 'circle',
                source: 'stations-source',
                filter: ['==', ['get', 'code'], ''],
                paint: {
                    'circle-radius': 11,
                    'circle-color': 'rgba(249, 115, 22, 0.18)',
                    'circle-stroke-color': '#f97316',
                    'circle-stroke-width': 2.5,
                },
            });

            const initialLabelColor = basemapRef.current === 'light' ? '#0f172a' : '#e2e8f0';
            const initialHaloColor = basemapRef.current === 'light' ? '#f8fafc' : '#090d16';

            map.addLayer({
                id: 'stations-major-label',
                type: 'symbol',
                source: 'stations-source',
                minzoom: 7.2,
                filter: ['==', ['get', 'isMajor'], 1],
                layout: {
                    'text-field': ['get', 'code'],
                    'text-font': ['Noto Sans Bold'],
                    'text-size': ['step', ['zoom'], 10, 11, 11],
                    'text-offset': [0, 1.15],
                    'text-anchor': 'top',
                    'text-optional': true,
                },
                paint: {
                    'text-color': initialLabelColor,
                    'text-halo-color': initialHaloColor,
                    'text-halo-width': 1.5,
                },
            });

            map.addLayer({
                id: 'stations-minor-label',
                type: 'symbol',
                source: 'stations-source',
                minzoom: 11.2,
                filter: ['==', ['get', 'isMajor'], 0],
                layout: {
                    'text-field': ['get', 'code'],
                    'text-font': ['Noto Sans Bold'],
                    'text-size': ['step', ['zoom'], 10, 11, 11],
                    'text-offset': [0, 1.15],
                    'text-anchor': 'top',
                    'text-optional': true,
                },
                paint: {
                    'text-color': initialLabelColor,
                    'text-halo-color': initialHaloColor,
                    'text-halo-width': 1.5,
                },
            });

            // Live Trains GeoJSON Sources & Layers
            map.addSource('trains-source', {
                type: 'geojson',
                data: buildTrainsGeoJson(activeTrainsRef.current, selectedTrainIdRef.current),
            });

            map.addSource('trains-cars-source', {
                type: 'geojson',
                data: { type: 'FeatureCollection', features: [] },
            });

            map.addLayer({
                id: 'trains-dwell-ring',
                type: 'circle',
                source: 'trains-source',
                filter: ['==', ['get', 'status'], 'dwelling'],
                paint: {
                    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 8, 10, 11.5, 14, 14, 17, 17],
                    'circle-color': 'rgba(245, 158, 11, 0.14)',
                    'circle-stroke-color': '#f59e0b',
                    'circle-stroke-width': 1.8,
                },
            });

            map.addLayer({
                id: 'trains-selected-ring',
                type: 'circle',
                source: 'trains-source',
                filter: ['==', ['get', 'id'], ''],
                paint: {
                    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 11.5, 10, 15.5, 14, 18.5, 17, 22],
                    'circle-color': 'rgba(255, 255, 255, 0.14)',
                    'circle-stroke-color': '#ffffff',
                    'circle-stroke-width': 2.2,
                    'circle-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 1, 13.2, 0.35],
                    'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 1, 13.2, 0.65],
                },
            });

            map.addLayer({
                id: 'trains-dot',
                type: 'circle',
                source: 'trains-source',
                maxzoom: 13.0,
                paint: {
                    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 4.5, 9, 6.2, 12.2, 7.2],
                    'circle-color': ['get', 'color'],
                    'circle-stroke-color': '#090d16',
                    'circle-stroke-width': 1.4,
                    'circle-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 1, 12.85, 0],
                    'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 1, 12.85, 0],
                },
            });

            map.addLayer({
                id: 'trains-cars',
                type: 'symbol',
                source: 'trains-cars-source',
                minzoom: 12.2,
                layout: {
                    'icon-image': ['get', 'iconId'],
                    'icon-size': CAR_ICON_SIZE_EXPRESSION,
                    'icon-rotate': ['get', 'bearing'],
                    'icon-rotation-alignment': 'map',
                    'icon-pitch-alignment': 'map',
                    'icon-allow-overlap': true,
                    'icon-ignore-placement': true,
                    'symbol-sort-key': ['get', 'sortKey'],
                },
                paint: {
                    'icon-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 0, 12.85, 1],
                },
            });

            map.addLayer({
                id: 'trains-label',
                type: 'symbol',
                source: 'trains-source',
                layout: {
                    'text-field': ['get', 'shortLabel'],
                    'text-font': ['Noto Sans Bold'],
                    'text-size': 10.5,
                    'text-offset': [0, -1.65],
                    'text-anchor': 'bottom',
                    'text-optional': true,
                },
                paint: {
                    'text-color': '#f8fafc',
                    'text-halo-color': '#090d16',
                    'text-halo-width': 1.8,
                    'text-opacity': ['step', ['zoom'], 0, 9.2, 1],
                },
            });

            // Click handlers
            map.on('click', 'trains-dot', (e: MapLayerMouseEvent) => {
                const feat = e.features?.[0];
                const id = feat?.properties?.id;
                if (typeof id === 'string' && id) {
                    onSelectTrainRef.current(id);
                }
            });

            map.on('click', 'trains-cars', (e: MapLayerMouseEvent) => {
                const feat = e.features?.[0];
                const trainId = feat?.properties?.trainId;
                if (typeof trainId === 'string' && trainId) {
                    onSelectTrainRef.current(trainId);
                }
            });

            map.on('click', 'stations-major-circle', (e: MapLayerMouseEvent) => {
                const feat = e.features?.[0];
                const code = feat?.properties?.code;
                if (typeof code === 'string' && code) {
                    onSelectStationRef.current(code);
                }
            });

            map.on('click', 'stations-minor-circle', (e: MapLayerMouseEvent) => {
                const feat = e.features?.[0];
                const code = feat?.properties?.code;
                if (typeof code === 'string' && code) {
                    onSelectStationRef.current(code);
                }
            });

            // Hover handlers
            map.on('mouseenter', 'trains-dot', (e: MapLayerMouseEvent) => {
                map.getCanvas().style.cursor = 'pointer';
                const feat = e.features?.[0];
                if (!feat || feat.geometry.type !== 'Point') return;
                const props = feat.properties ?? {};
                const coords = feat.geometry.coordinates as [number, number];
                const statusText =
                    props.status === 'dwelling'
                        ? `Berhenti di ${escapeHtml(props.currentStopCode)}`
                        : `${escapeHtml(props.speedKmh)} km/j`;

                hoverPopup
                    .setLngLat(coords)
                    .setHTML(
                        `<div style="line-height:1.35">
                            <div style="font-weight:600;font-size:12px">${escapeHtml(props.shortLabel)} • ${escapeHtml(props.name)}</div>
                            <div style="font-size:11px;opacity:0.86;margin-top:2px">${escapeHtml(props.rollingStock)} • ${escapeHtml(props.formationShort)}</div>
                            <div style="font-size:11px;opacity:0.74;margin-top:2px">${statusText}</div>
                        </div>`,
                    )
                    .addTo(map);
            });

            map.on('mouseleave', 'trains-dot', () => {
                map.getCanvas().style.cursor = '';
                hoverPopup.remove();
            });

            map.on('mouseenter', 'trains-cars', (e: MapLayerMouseEvent) => {
                map.getCanvas().style.cursor = 'pointer';
                const feat = e.features?.[0];
                if (!feat || feat.geometry.type !== 'Point') return;
                const props = feat.properties ?? {};
                const coords = feat.geometry.coordinates as [number, number];
                const statusText =
                    props.status === 'dwelling'
                        ? `Berhenti di ${escapeHtml(props.currentStopCode)}`
                        : `${escapeHtml(props.speedKmh)} km/j`;

                hoverPopup
                    .setLngLat(coords)
                    .setHTML(
                        `<div style="line-height:1.35">
                            <div style="font-weight:600;font-size:12px">${escapeHtml(props.shortLabel)} • ${escapeHtml(props.name)}</div>
                            <div style="font-size:11px;opacity:0.9;margin-top:2px">${escapeHtml(props.unitCode)} — ${escapeHtml(props.unitLabel)}</div>
                            <div style="font-size:11px;opacity:0.74;margin-top:2px">${escapeHtml(props.rollingStock)} • ${escapeHtml(props.formationShort)} • ${statusText}</div>
                        </div>`,
                    )
                    .addTo(map);
            });

            map.on('mouseleave', 'trains-cars', () => {
                map.getCanvas().style.cursor = '';
                hoverPopup.remove();
            });

            const handleStationEnter = (e: MapLayerMouseEvent) => {
                map.getCanvas().style.cursor = 'pointer';
                const feat = e.features?.[0];
                if (!feat || feat.geometry.type !== 'Point') return;
                const props = feat.properties ?? {};
                const coords = feat.geometry.coordinates as [number, number];
                hoverPopup
                    .setLngLat(coords)
                    .setHTML(
                        `<div style="line-height:1.35">
                            <div style="font-weight:600;font-size:12px">${escapeHtml(props.name)} (${escapeHtml(props.code)})</div>
                            <div style="font-size:11px;opacity:0.78">${escapeHtml(props.daop || props.network || 'KAI')}</div>
                        </div>`,
                    )
                    .addTo(map);
            };

            const handleStationLeave = () => {
                map.getCanvas().style.cursor = '';
                hoverPopup.remove();
            };

            map.on('mouseenter', 'stations-major-circle', handleStationEnter);
            map.on('mouseleave', 'stations-major-circle', handleStationLeave);
            map.on('mouseenter', 'stations-minor-circle', handleStationEnter);
            map.on('mouseleave', 'stations-minor-circle', handleStationLeave);

            map.on('zoom', syncArticulatedCars);
            map.on('move', syncArticulatedCars);
            map.on('moveend', syncArticulatedCars);

            mapReadyRef.current = true;
            syncArticulatedCars();
            setMapReady(true);
        };

        map.once('style.load', () => {
            void setupCustomLayers();
        });
        if (map.isStyleLoaded()) {
            void setupCustomLayers();
        }

        mapRef.current = map;

        return () => {
            disposed = true;
            mapReadyRef.current = false;
            setMapReady(false);
            hoverPopup.remove();
            map.remove();
            mapRef.current = null;
        };
    }, [syncArticulatedCars]);

    // Basemap switching
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;

        const visibilityMap: Record<string, 'visible' | 'none'> = {
            'basemap-dark-layer': basemap === 'dark' ? 'visible' : 'none',
            'basemap-dark-ref-layer': basemap === 'dark' ? 'visible' : 'none',
            'basemap-satellite-layer': basemap === 'satellite' ? 'visible' : 'none',
            'basemap-light-layer': basemap === 'light' ? 'visible' : 'none',
            'basemap-light-ref-layer': basemap === 'light' ? 'visible' : 'none',
        };

        for (const [layerId, visibility] of Object.entries(visibilityMap)) {
            if (map.getLayer(layerId)) {
                map.setLayoutProperty(layerId, 'visibility', visibility);
            }
        }

        const textColor = basemap === 'light' ? '#0f172a' : '#e2e8f0';
        const haloColor = basemap === 'light' ? '#f8fafc' : '#090d16';
        for (const labelLayerId of ['stations-major-label', 'stations-minor-label']) {
            if (map.getLayer(labelLayerId)) {
                map.setPaintProperty(labelLayerId, 'text-color', textColor);
                map.setPaintProperty(labelLayerId, 'text-halo-color', haloColor);
            }
        }
    }, [basemap, mapReady]);

    // OpenRailwayMap Overlay switching
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;

        const layerId = 'openrailway-layer';
        const sourceId = 'openrailway-source';

        if (map.getLayer(layerId)) {
            map.removeLayer(layerId);
        }
        if (map.getSource(sourceId)) {
            map.removeSource(sourceId);
        }

        if (railOverlay === 'none') return;

        const tileUrls = [
            `https://a.tiles.openrailwaymap.org/${railOverlay}/{z}/{x}/{y}.png`,
            `https://b.tiles.openrailwaymap.org/${railOverlay}/{z}/{x}/{y}.png`,
            `https://c.tiles.openrailwaymap.org/${railOverlay}/{z}/{x}/{y}.png`,
        ];

        map.addSource(sourceId, {
            type: 'raster',
            tiles: tileUrls,
            tileSize: 256,
            attribution: '© OpenRailwayMap',
        });

        const beforeId = map.getLayer('rail-network-casing') ? 'rail-network-casing' : undefined;
        map.addLayer(
            {
                id: layerId,
                type: 'raster',
                source: sourceId,
                paint: {
                    'raster-opacity': 0.88,
                },
            },
            beforeId,
        );
    }, [railOverlay, mapReady]);

    // Sync railNetwork GeoJSON
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady || !railNetwork) return;
        const src = map.getSource('rail-network-source') as GeoJSONSource | undefined;
        void src?.setData(railNetwork);
    }, [railNetwork, mapReady]);

    // Sync stations GeoJSON
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;
        const src = map.getSource('stations-source') as GeoJSONSource | undefined;
        void src?.setData(buildStationsGeoJson(stations));
    }, [stations, mapReady]);

    // Sync live train markers at 60 FPS
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;
        const src = map.getSource('trains-source') as GeoJSONSource | undefined;
        void src?.setData(buildTrainsGeoJson(activeTrains, selectedTrainId));
        syncArticulatedCars();

        if (followTrain && selectedTrainId && !userInteractingRef.current && !isZoomingRef.current) {
            const target = activeTrains.find((t) => t.train.id === selectedTrainId);
            if (target) {
                map.panTo([target.lng, target.lat], {
                    duration: 200,
                    essential: true,
                });
            }
        }
    }, [activeTrains, followTrain, selectedTrainId, spines, stationsMap, mapReady, syncArticulatedCars]);

    // Sync selected train & station ring filters
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;
        if (map.getLayer('trains-selected-ring')) {
            map.setFilter('trains-selected-ring', ['==', ['get', 'id'], selectedTrainId ?? '']);
        }
        if (map.getLayer('stations-selected-ring')) {
            map.setFilter('stations-selected-ring', ['==', ['get', 'code'], selectedStationCode ?? '']);
        }
    }, [selectedTrainId, selectedStationCode, mapReady]);

    // Sync selected train route highlight
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapReady) return;
        const geo = buildSelectedRouteGeoJson(selectedRoute);
        const passedSrc = map.getSource('selected-route-passed-source') as GeoJSONSource | undefined;
        const remSrc = map.getSource('selected-route-remaining-source') as GeoJSONSource | undefined;
        void passedSrc?.setData(geo.passed);
        void remSrc?.setData(geo.remaining);
    }, [selectedRoute, mapReady]);

    // Fly to requested target
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !flyToTarget) return;
        map.flyTo({
            center: flyToTarget.center,
            zoom: flyToTarget.zoom,
            duration: 900,
            essential: true,
        });
    }, [flyToTarget]);

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative h-full w-full bg-background [&_.maplibregl-ctrl-bottom-right]:transition-[margin] [&_.maplibregl-ctrl-bottom-right]:duration-200',
                hasRightPanelOpen && 'sm:[&_.maplibregl-ctrl-bottom-right]:mr-[400px]',
            )}
            role="application"
            aria-label="Peta Radar Kereta Api Indonesia Live GAPEKA 2026"
        />
    );
}
