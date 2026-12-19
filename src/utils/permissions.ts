// Unified App Permissions Helper: Notifications (Web Push) & Microphone (Voice Marks / Course Upload)

export type AppPermState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function getMicrophonePermissionState(): Promise<AppPermState> {
  if (typeof navigator === 'undefined') return 'unsupported';
  try {
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // browsers like Safari may not support permissions.query({ name: 'microphone' })
  }
  return typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'prompt' : 'unsupported';
}

export async function getCameraPermissionState(): Promise<AppPermState> {
  if (typeof navigator === 'undefined') return 'unsupported';
  try {
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // ignore unsupported query
  }
  return typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'prompt' : 'unsupported';
}

export async function requestMicrophonePermission(): Promise<AppPermState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function requestCameraPermission(): Promise<AppPermState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}
