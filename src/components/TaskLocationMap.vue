<template>
  <div class="map-wrap">
    <div v-if="loadError" class="map-error">{{ loadError }}</div>
    <div v-else ref="mapEl" class="map" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{
  lat: number;
  lng: number;
  radius?: number | null;
}>();

const mapEl = ref<HTMLElement | null>(null);
const loadError = ref<string | null>(null);

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

let map: any = null;
let observer: ResizeObserver | null = null;

function googleMaps(): Promise<any> {
  return new Promise((resolve, reject) => {
    const existing = (window as any).google?.maps;

    if (existing) {
      resolve(existing);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`;
    script.async = true;
    script.onload = () => resolve((window as any).google.maps);
    script.onerror = () => reject(new Error('load failed'));
    document.head.appendChild(script);
  });
}

async function init() {
  if (!apiKey) {
    loadError.value = 'Map is not configured.';
    return;
  }

  try {
    const maps = await googleMaps();
    const position = { lat: props.lat, lng: props.lng };

    map = new maps.Map(mapEl.value, {
      center: position,
      zoom: 14,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'cooperative',
    });

    new maps.Marker({ position, map });

    new maps.Circle({
      strokeColor: '#4f46e5',
      strokeOpacity: 0.8,
      strokeWeight: 2,
      fillColor: '#4f46e5',
      fillOpacity: 0.12,
      map,
      center: position,
      radius: props.radius ?? 1000,
      editable: false,
      draggable: false,
    });

    // Google Maps needs a resize nudge when rendered inside a modal.
    observer = new ResizeObserver(() => {
      (window as any).google?.maps?.event?.trigger(map, 'resize');
    });
    observer.observe(mapEl.value as HTMLElement);
  } catch {
    loadError.value = 'Could not load the map.';
  }
}

onMounted(init);

onBeforeUnmount(() => {
  observer?.disconnect();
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
