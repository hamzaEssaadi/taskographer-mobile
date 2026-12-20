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
            :class="[`status-${option.value}`, { active: currentStatus === option.value }]"
            :disabled="statusChanging || !task"
            @click="changeStatus(option.value)"
          >
            <span class="status-dot" :class="`dot-${option.value}`" />
            {{ option.label }}
          </button>
        </div>
      </div>

      <div v-if="location" class="location-section">
        <label>Location</label>
        <TaskLocationMap :lat="location.lat" :lng="location.lng" :radius="location.radius" />
        <p v-if="location.radius" class="radius-hint">Radius: {{ (location.radius / 1000).toFixed(1) }} km</p>
      </div>

      <div v-if="existingPhotos.length > 0" class="existing-photos">
        <label>Current photos</label>
        <div class="thumbs">
          <div v-for="(photo, index) in existingPhotos" :key="photo.id ?? index" class="thumb">
            <img :src="mediaUrl(photo.url)" :alt="`Current photo ${index + 1}`" />
            <button
              v-if="photo.id !== null"
              type="button"
              class="thumb-remove"
              :disabled="removingPhoto"
              @click="removeExistingPhoto(index)"
            >
              <ion-icon :icon="closeCircle" />
            </button>
          </div>
        </div>
      </div>

      <div class="photos-field">
        <label>Photos</label>
        <div class="photo-actions">
          <button type="button" class="photo-action" :disabled="photos.length >= MAX_PHOTOS" @click="takePhoto">
            <ion-icon :icon="cameraOutline" />
            Take photo
          </button>
          <button type="button" class="photo-action" :disabled="photos.length >= MAX_PHOTOS" @click="pickFromGallery">
            <ion-icon :icon="imagesOutline" />
            Gallery
          </button>
        </div>

        <div v-if="photos.length > 0" class="thumbs">
          <div v-for="(photo, index) in photos" :key="photo.preview" class="thumb">
            <img :src="photo.preview" :alt="`Photo ${index + 1}`" />
            <button type="button" class="thumb-remove" @click="removePhoto(index)">
              <ion-icon :icon="closeCircle" />
            </button>
          </div>
        </div>

        <p v-if="photos.length > 0" class="selected">{{ photos.length }} / {{ MAX_PHOTOS }} photos</p>
      </div>

      <div class="audios-field">
        <label>Audio</label>
        <button
          type="button"
          class="record-button"
          :class="{ recording }"
          :disabled="submitting"
          @click="toggleRecording"
        >
          <ion-icon :icon="recording ? stopCircleOutline : micOutline" />
          {{ recording ? `Stop (${formatDuration(recordElapsed)})` : 'Record audio' }}
        </button>

        <div v-if="existingAudios.length > 0" class="audio-list">
          <div v-for="(audio, index) in existingAudios" :key="audio.id ?? index" class="audio-item">
            <audio controls preload="none" :src="mediaUrl(audio.url)" />
            <button
              v-if="audio.id !== null"
              type="button"
              class="audio-remove"
              :disabled="removingAudio"
              @click="removeExistingAudio(index)"
            >
              <ion-icon :icon="closeCircle" />
            </button>
          </div>
        </div>

        <div v-if="audios.length > 0" class="audio-list">
          <div v-for="(audio, index) in audios" :key="audio.preview" class="audio-item">
            <audio controls preload="none" :src="audio.preview" />
            <button type="button" class="audio-remove" @click="removeAudio(index)">
              <ion-icon :icon="closeCircle" />
            </button>
          </div>
        </div>
      </div>

      <p v-if="error" class="error">{{ error }}</p>

      <ion-button
        expand="block"
        class="submit"
        :disabled="submitting || recording || !description.trim()"
        @click="submit"
      >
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
import { Camera, MediaTypeSelection, type MediaResult } from '@capacitor/camera';
import { VoiceRecorder } from '@independo/capacitor-voice-recorder';
import { cameraOutline, closeCircle, closeOutline, imagesOutline, micOutline, stopCircleOutline } from 'ionicons/icons';
import { computed, onBeforeUnmount, ref, watch } from 'vue';

import TaskLocationMap from '@/components/TaskLocationMap.vue';
import { api, ApiError, mediaUrl, type ApiTask, type ApiTaskStatus } from '@/services/api';
import { audioFileExtension, normalizeAudioMime, validateAudioClip } from '@/services/audio';

const props = defineProps<{
  task: ApiTask | null;
}>();

const emit = defineEmits<{
  close: [];
  submitted: [task: ApiTask];
  updated: [task: ApiTask];
}>();

const MAX_PHOTOS = 10;

interface PickedPhoto {
  file: File;
  preview: string;
}

interface RecordedAudio {
  file: File;
  preview: string;
}

const description = ref('');
const photos = ref<PickedPhoto[]>([]);
const audios = ref<RecordedAudio[]>([]);
const submitting = ref(false);
const error = ref<string | null>(null);

const recording = ref(false);
const recordElapsed = ref(0);
let recordTimer: ReturnType<typeof setInterval> | null = null;
const removingAudio = ref(false);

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
const removingPhoto = ref(false);

const existingPhotos = computed(() => {
  const report = props.task?.reports[0];

  if (!report) {
    return [];
  }

  return report.photo_thumbnails.map((url, index) => ({
    url,
    id: report.photo_ids[index] ?? null,
  }));
});

const existingAudios = computed(() => {
  const report = props.task?.reports[0];

  if (!report) {
    return [];
  }

  return report.audio_urls.map((url, index) => ({
    url,
    id: report.audio_ids[index] ?? null,
  }));
});

async function removeExistingAudio(index: number): Promise<void> {
  const audio = existingAudios.value[index];

  if (!audio?.id || !props.task || removingAudio.value) {
    return;
  }

  removingAudio.value = true;

  try {
    const { task } = await api.deleteReportAudio(props.task.id, audio.id);
    emit('updated', task);
  } catch {
    error.value = 'Could not remove the audio. Please try again.';
  } finally {
    removingAudio.value = false;
  }
}

async function removeExistingPhoto(index: number): Promise<void> {
  const photo = existingPhotos.value[index];

  if (!photo?.id || !props.task || removingPhoto.value) {
    return;
  }

  removingPhoto.value = true;

  try {
    const { task } = await api.deleteReportPhoto(props.task.id, photo.id);
    emit('updated', task);
  } catch {
    error.value = 'Could not remove the photo. Please try again.';
  } finally {
    removingPhoto.value = false;
  }
}

async function changeStatus(status: ApiTaskStatus): Promise<void> {
  if (!props.task || statusChanging.value || currentStatus.value === status) {
    return;
  }

  statusChanging.value = true;

  try {
    const { task } = await api.updateStatus(props.task.id, status);
    currentStatus.value = task.employee_status;
    emit('updated', task);
  } catch {
    error.value = 'Could not update the status. Please try again.';
  } finally {
    statusChanging.value = false;
  }
}

let lastTaskId: number | null = null;

watch(
  () => props.task,
  (task) => {
    if (!task) {
      lastTaskId = null;
      void discardActiveRecording();
      clearAudios();
      return;
    }

    if (task.id === lastTaskId) {
      return;
    }

    lastTaskId = task.id;
    description.value = task.reports[0]?.description ?? '';
    void discardActiveRecording();
    clearPhotos();
    clearAudios();
    error.value = null;
    currentStatus.value = task.employee_status ?? task.status;
  },
);

function clearPhotos(): void {
  for (const photo of photos.value) {
    URL.revokeObjectURL(photo.preview);
  }

  photos.value = [];
}

function removePhoto(index: number): void {
  const [removed] = photos.value.splice(index, 1);

  if (removed) {
    URL.revokeObjectURL(removed.preview);
  }
}

async function mediaResultToPhoto(result: MediaResult, index: number): Promise<PickedPhoto | null> {
  if (!result.webPath) {
    return null;
  }

  const blob = await (await fetch(result.webPath)).blob();
  const extension = blob.type.split('/')[1] || 'jpeg';
  const file = new File([blob], `report-photo-${Date.now()}-${index}.${extension}`, {
    type: blob.type || 'image/jpeg',
  });

  return { file, preview: URL.createObjectURL(file) };
}

async function takePhoto(): Promise<void> {
  try {
    const result = await Camera.takePhoto({ quality: 80, correctOrientation: true, targetWidth: 1600 });
    const photo = await mediaResultToPhoto(result, photos.value.length);

    if (photo && photos.value.length < MAX_PHOTOS) {
      photos.value.push(photo);
    }
  } catch (err) {
    if (!isUserCancel(err)) {
      error.value = 'Could not open the camera. Please try again.';
    }
  }
}

function isUserCancel(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    String((err as { message: unknown }).message)
      .toLowerCase()
      .includes('cancel')
  );
}

async function compressPhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  try {
    const bitmap = await createImageBitmap(photo.file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));

    if (!blob) {
      return photo;
    }

    const file = new File([blob], `${photo.file.name.replace(/\.\w+$/, '')}.jpg`, {
      type: 'image/jpeg',
    });

    URL.revokeObjectURL(photo.preview);

    return { file, preview: URL.createObjectURL(file) };
  } catch {
    return photo;
  }
}

async function pickFromGallery(): Promise<void> {
  try {
    const remaining = MAX_PHOTOS - photos.value.length;
    const { results } = await Camera.chooseFromGallery({
      mediaType: MediaTypeSelection.Photo,
      allowMultipleSelection: true,
      limit: remaining,
    });

    const picked = await Promise.all(results.map((result, index) => mediaResultToPhoto(result, index)));
    const valid = picked.filter((photo): photo is PickedPhoto => photo !== null);
    photos.value.push(...(await Promise.all(valid.map(compressPhoto))));
  } catch (err) {
    if (!isUserCancel(err)) {
      error.value = 'Could not open the photo gallery. Please try again.';
    }
  }
}

function clearAudios(): void {
  for (const audio of audios.value) {
    URL.revokeObjectURL(audio.preview);
  }

  audios.value = [];
}

function removeAudio(index: number): void {
  const [removed] = audios.value.splice(index, 1);

  if (removed) {
    URL.revokeObjectURL(removed.preview);
  }
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: mimeType });
}

async function toggleRecording(): Promise<void> {
  if (recording.value) {
    await stopRecording();
    return;
  }

  try {
    error.value = null;

    const permission = await VoiceRecorder.requestAudioRecordingPermission();

    if (!permission.value) {
      error.value = 'Microphone permission was denied. Enable it in system settings to record audio.';
      return;
    }

    await VoiceRecorder.startRecording();
    recording.value = true;
    recordElapsed.value = 0;
    recordTimer = setInterval(() => recordElapsed.value++, 1000);
  } catch {
    error.value = 'Could not start recording. Check microphone permission.';
  }
}

async function stopRecording(): Promise<void> {
  if (recordTimer) {
    clearInterval(recordTimer);
    recordTimer = null;
  }

  try {
    const data = await VoiceRecorder.stopRecording();
    const value = data.value;

    if ('recordDataBase64' in value && value.recordDataBase64) {
      const mimeType = normalizeAudioMime(value.mimeType);
      const blob = base64ToBlob(value.recordDataBase64, mimeType);
      const validationError = validateAudioClip(blob.size, mimeType);

      if (validationError) {
        error.value = validationError;
        return;
      }

      const extension = value.fileExtension || audioFileExtension(mimeType);
      const file = new File([blob], `recording-${Date.now()}.${extension}`, { type: mimeType });

      audios.value.push({ file, preview: URL.createObjectURL(file) });
    }
  } catch {
    error.value = 'Could not save the recording. Please try again.';
  } finally {
    recording.value = false;
    recordElapsed.value = 0;
  }
}

/**
 * Stop and throw away an in-progress recording, e.g. when the modal closes.
 */
async function discardActiveRecording(): Promise<void> {
  if (!recording.value) {
    return;
  }

  if (recordTimer) {
    clearInterval(recordTimer);
    recordTimer = null;
  }

  recording.value = false;
  recordElapsed.value = 0;

  try {
    await VoiceRecorder.stopRecording();
  } catch {
    // The recording is being discarded, so there is nothing to recover.
  }
}

onBeforeUnmount(() => {
  clearPhotos();
  clearAudios();
  void discardActiveRecording();
});

async function submit(): Promise<void> {
  if (!props.task) {
    return;
  }

  submitting.value = true;
  error.value = null;

  try {
    const { task } = await api.submitReport(props.task.id, {
      description: description.value.trim(),
      photos: photos.value.map((photo) => photo.file),
      audios: audios.value.map((audio) => audio.file),
    });
    emit('submitted', task);
    emit('close');
  } catch (err) {
    if (err instanceof ApiError) {
      const data = err.data as { message?: string; errors?: Record<string, string[]> } | null;
      const firstError = data?.errors ? Object.values(data.errors).flat()[0] : data?.message;
      error.value = firstError ?? 'Could not submit the report. Please try again.';
    } else {
      error.value = 'Network error. Please try again.';
    }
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
  --background: #f8fafc;
  --color: #0f172a;
  --padding-start: 0.75rem;
  --padding-end: 0.75rem;
  --padding-top: 0.625rem;
  --padding-bottom: 0.625rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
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
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.625rem;
  background: #fff;
  padding: 0.625rem 0.5rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #64748b;
  cursor: pointer;
}

.status-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  flex-shrink: 0;
}

.dot-pending {
  background: #f59e0b;
}

.dot-validated {
  background: #10b981;
}

.dot-blocked {
  background: #ef4444;
}

.status-option.status-pending.active {
  border-color: #f59e0b;
  background: #fffbeb;
  color: #b45309;
}

.status-option.status-validated.active {
  border-color: #10b981;
  background: #ecfdf5;
  color: #047857;
}

.status-option.status-blocked.active {
  border-color: #ef4444;
  background: #fef2f2;
  color: #dc2626;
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

.existing-photos {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

.existing-photos label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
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

.photo-actions {
  display: flex;
  gap: 0.5rem;
}

.photo-action {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  border: 1px dashed #cbd5e1;
  border-radius: 0.5rem;
  background: #f8fafc;
  padding: 0.625rem 0.5rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #475569;
}

.photo-action:disabled {
  opacity: 0.5;
}

.thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.thumb {
  position: relative;
  width: 4.5rem;
  height: 4.5rem;
}

.thumb img {
  width: 100%;
  height: 100%;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
  object-fit: cover;
}

.thumb-remove {
  position: absolute;
  top: -0.375rem;
  right: -0.375rem;
  display: flex;
  color: #dc2626;
  background: #fff;
  border-radius: 50%;
  font-size: 1.25rem;
  line-height: 1;
}

.selected {
  margin: 0;
  font-size: 0.75rem;
  color: #64748b;
}

.record-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  border: 1px dashed #cbd5e1;
  border-radius: 0.5rem;
  background: #f8fafc;
  padding: 0.75rem 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
}

.record-button.recording {
  border-color: #ef4444;
  background: #fef2f2;
  color: #dc2626;
}

.record-button ion-icon {
  font-size: 1.25rem;
}

.audio-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.audio-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  background: #fff;
  padding: 0.5rem 2rem 0.5rem 0.5rem;
}

.audio-item audio {
  flex: 1;
  height: 2rem;
}

.audio-remove {
  position: absolute;
  top: -0.375rem;
  right: -0.375rem;
  display: flex;
  color: #dc2626;
  background: #fff;
  border-radius: 50%;
  font-size: 1.25rem;
  line-height: 1;
  padding: 0;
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
  --border-radius: 0.75rem;
  height: 2.75rem;
  margin-top: 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: none;
  letter-spacing: 0.01em;
  box-shadow: 0 4px 12px -2px rgb(79 70 229 / 0.35);
}
</style>
