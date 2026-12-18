<template>
  <ion-modal :is-open="task !== null" @did-dismiss="$emit('close')">
    <ion-header>
      <ion-toolbar>
        <ion-title>Report — {{ task?.title }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="$emit('close')">
            <ion-icon slot="icon-only" :icon="closeOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <p class="hint">Describe the work done. Photos are optional.</p>

      <ion-textarea
        v-model="description"
        label="Description"
        label-placement="floating"
        placeholder="What was done?"
        :rows="5"
        :auto-grow="true"
      />

      <div class="status-section">
        <label>Status</label>
        <div class="status-switch" role="group" aria-label="Task status">
          <button
            v-for="option in statusOptions"
            :key="option.value"
            type="button"
            class="status-option"
            :class="{ active: currentStatus === option.value }"
            :disabled="statusChanging || !task"
            @click="changeStatus(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>

      <div v-if="location" class="location-section">
        <label>Location</label>
        <TaskLocationMap :lat="location.lat" :lng="location.lng" :radius="location.radius" />
        <p v-if="location.radius" class="radius-hint">Radius: {{ (location.radius / 1000).toFixed(1) }} km</p>
      </div>

      <div class="photos-field">
        <label for="report-photos">Photos</label>
        <input id="report-photos" type="file" accept="image/*" multiple @change="onPhotos" />
        <p v-if="selectedPhotos.length > 0" class="selected">{{ selectedPhotos.length }} photo(s) selected</p>
      </div>

      <p v-if="error" class="error">{{ error }}</p>

      <ion-button expand="block" class="submit" :disabled="submitting || !description.trim()" @click="submit">
        <ion-spinner v-if="submitting" slot="start" name="crescent" />
        {{ submitting ? 'Submitting…' : 'Submit report' }}
      </ion-button>
    </ion-content>
  </ion-modal>
</template>

<script setup lang="ts">
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import { closeOutline } from 'ionicons/icons';
import { computed, ref, watch } from 'vue';

import TaskLocationMap from '@/components/TaskLocationMap.vue';
import { api, ApiError, type ApiTask, type ApiTaskStatus } from '@/services/api';

const props = defineProps<{
  task: ApiTask | null;
}>();

const emit = defineEmits<{
  close: [];
  submitted: [task: ApiTask];
  updated: [task: ApiTask];
}>();

const description = ref('');
const selectedPhotos = ref<File[]>([]);
const submitting = ref(false);
const error = ref<string | null>(null);

const location = computed(() => {
  const task = props.task;

  if (task?.location_lat == null || task.location_lng == null) {
    return null;
  }

  return { lat: task.location_lat, lng: task.location_lng, radius: task.location_radius };
});

const statusOptions: { value: ApiTaskStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'validated', label: 'Validated' },
  { value: 'blocked', label: 'Blocked' },
];

const statusChanging = ref(false);
const currentStatus = ref<ApiTaskStatus>('pending');

async function changeStatus(status: ApiTaskStatus): Promise<void> {
  if (!props.task || statusChanging.value || currentStatus.value === status) {
    return;
  }

  statusChanging.value = true;

  try {
    const { task } = await api.updateStatus(props.task.id, status);
    currentStatus.value = task.status;
    emit('updated', task);
  } catch {
    error.value = 'Could not update the status. Please try again.';
  } finally {
    statusChanging.value = false;
  }
}

watch(
  () => props.task,
  (task) => {
    if (task) {
      description.value = task.reports[0]?.description ?? '';
      selectedPhotos.value = [];
      error.value = null;
      currentStatus.value = task.status;
    }
  },
);

function onPhotos(event: Event): void {
  const input = event.target as HTMLInputElement;
  selectedPhotos.value = input.files ? Array.from(input.files) : [];
}

async function submit(): Promise<void> {
  if (!props.task) {
    return;
  }

  submitting.value = true;
  error.value = null;

  try {
    const { task } = await api.submitReport(props.task.id, {
      description: description.value.trim(),
      photos: selectedPhotos.value,
    });
    emit('submitted', task);
    emit('close');
  } catch (err) {
    error.value =
      err instanceof ApiError ? 'Could not submit the report. Please try again.' : 'Network error. Please try again.';
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.hint {
  margin: 0 0 1rem;
  font-size: 0.875rem;
  color: #64748b;
}

ion-textarea {
  --background: #fff;
  --color: #0f172a;
  --padding-start: 0.75rem;
  --padding-end: 0.75rem;
  --padding-top: 0.5rem;
  --padding-bottom: 0.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
}

.status-section {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

.status-section label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
}

.status-switch {
  display: flex;
  gap: 0.375rem;
}

.status-option {
  flex: 1;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  background: #fff;
  padding: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #64748b;
  cursor: pointer;
}

.status-option.active {
  border-color: #4f46e5;
  background: #eef2ff;
  color: #4f46e5;
}

.status-option:disabled {
  opacity: 0.6;
  cursor: default;
}

.location-section {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

.location-section label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
}

.radius-hint {
  margin: 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

.photos-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

.photos-field label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
}

.photos-field input {
  font-size: 0.875rem;
  color: #64748b;
}

.selected {
  margin: 0;
  font-size: 0.75rem;
  color: #64748b;
}

.error {
  margin: 0 0 1rem;
  font-size: 0.8125rem;
  color: #dc2626;
}

.submit {
  --background: #4f46e5;
  --background-hover: #6366f1;
  --background-activated: #4638c9;
  --border-radius: 0.5rem;
  height: 2.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  text-transform: none;
}
</style>
