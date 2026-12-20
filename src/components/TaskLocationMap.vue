<template>
  <div class="map-wrap">
    <div v-if="loadError" class="map-error">{{ loadError }}</div>
    <div v-else ref="mapEl" class="map" />
  </div>
</template>

<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { onBeforeUnmount, onMounted, ref } from 'vue';

maplibregl.config.WORKER_URL = workerUrl;

const props = defineProps<{
  lat: number;
  lng: number;
  radius?: number | null;
}>();

const mapEl = ref<HTMLElement | null>(null);
const loadError = ref<string | null>(null);

let map: maplibregl.Map | null = null;
let observer: ResizeObserver | null = null;

function circlePolygon(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
): GeoJSON.Feature {
  const points: [number, number][] = [];
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos((centerLat * Math.PI) / 180));

  for (let i = 0; i <= 128; i++) {
    const angle = (i / 128) * Math.PI * 2;
    points.push([
      centerLng + dLng * Math.cos(angle),
      centerLat + dLat * Math.sin(angle),
    ]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [points] },
  };
}

/**
 * Fetch the OpenFreeMap style and strip Western Sahara references:
 * the place label and every admin boundary layer.
 */
async function loadStyle(): Promise<any> {
  const response = await fetch('https://tiles.openfreemap.org/styles/liberty');
  const style = await response.json();

  style.layers = (style.layers ?? []).filter(
    (layer: any) =>
      !layer.id.startsWith('boundary_') &&
      layer.type !== 'raster' &&
      layer.type !== 'raster-particle' &&
      layer.type !== 'hillshade' &&
      layer.id !== 'background',
  );

  const exclusion = [
    'all',
    ['!=', ['get', 'name:en'], 'Western Sahara'],
    ['!=', ['get', 'name'], 'Western Sahara'],
  ];

  for (const layer of style.layers ?? []) {
    layer.filter = layer.filter
      ? ['all', layer.filter, ...exclusion.slice(1)]
      : exclusion;
  }

  return style;
}

async function init() {
  if (!mapEl.value) {
    return;
  }

  try {
    const style = await loadStyle();

    map = new maplibregl.Map({
      container: mapEl.value,
      style,
      center: [props.lng, props.lat],
      zoom: 13,
      attributionControl: { compact: true },
    });

    map.on('load', () => {
      if (!map) {
        return;
      }

      // Task area marker + circle.
      const element = document.createElement('div');
      element.style.cssText =
        'width:14px;height:14px;border-radius:9999px;background:#4f46e5;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)';

      new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([props.lng, props.lat])
        .addTo(map);

      map.addSource('task-area', {
        type: 'geojson',
        data: circlePolygon(props.lat, props.lng, props.radius ?? 1000),
      });
      map.addLayer({
        id: 'task-area-fill',
        type: 'fill',
        source: 'task-area',
        paint: { 'fill-color': '#4f46e5', 'fill-opacity': 0.12 },
      });
      map.addLayer({
        id: 'task-area-line',
        type: 'line',
        source: 'task-area',
        paint: {
          'line-color': '#4f46e5',
          'line-width': 2,
          'line-opacity': 0.8,
        },
      });

      // Morocco boundary overlay.
      fetch('/geo/morocco.geojson')
        .then((response) => response.json())
        .then((data) => {
          if (!map) {
            return;
          }

          map.addSource('morocco-boundary', {
            type: 'geojson',
            data,
          });
          map.addLayer({
            id: 'morocco-boundary-fill',
            type: 'fill',
            source: 'morocco-boundary',
            paint: { 'fill-color': '#4f46e5', 'fill-opacity': 0.04 },
          });
          map.addLayer({
            id: 'morocco-boundary-line',
            type: 'line',
            source: 'morocco-boundary',
            paint: {
              'line-color': '#4f46e5',
              'line-width': 2,
              'line-opacity': 0.9,
            },
          });
        })
        .catch(() => {});
    });

    // MapLibre needs a resize nudge when rendered inside a modal.
    observer = new ResizeObserver(() => {
      map?.resize();
    });
    observer.observe(mapEl.value);
  } catch {
    loadError.value = 'Could not load the map.';
  }
}

onMounted(init);

onBeforeUnmount(() => {
  observer?.disconnect();
  map?.remove();
  map = null;
});
</script>

<style scoped>
.map-wrap {
  overflow: hidden;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
}

.map {
  height: 14rem;
  width: 100%;
  background: #f1f5f9;
}

.map-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 8rem;
  padding: 1rem;
  background: #f8fafc;
  font-size: 0.8125rem;
  color: #64748b;
  text-align: center;
}
</style>
