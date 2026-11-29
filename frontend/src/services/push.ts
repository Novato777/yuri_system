import { apiRequest } from './api';

/**
 * Notificaciones con la app cerrada. Los navegadores solo las permiten con https (o en localhost).
 */
export const pushSupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const registration = () => navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);

function keyToBytes(base64: string) {
  const padded = base64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/');
  return (await reg?.pushManager.getSubscription()) ?? null;
}

const save = (subscription: PushSubscription) =>
  apiRequest('/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription.toJSON()) });

export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('No diste permiso. Actívalo en los ajustes del navegador, en “Notificaciones”.');
  }
  const { publicKey } = await apiRequest<{ publicKey: string }>('/api/push/key');
  const reg = await registration();
  let subscription = await reg.pushManager.getSubscription();
  // Si el servidor cambió de claves, la suscripción anterior ya no sirve
  const oldKey = subscription?.options.applicationServerKey;
  if (subscription && oldKey && new Uint8Array(oldKey).join() !== keyToBytes(publicKey).join()) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
  await save(subscription);
}

/** Al entrar se vuelve a registrar el equipo (por ejemplo, después de cambiar la contraseña) */
export async function syncPush() {
  if (!pushSupported()) return;
  await registration();
  if (Notification.permission === 'granted' && (await currentSubscription())) await enablePush();
}

export async function disablePush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await apiRequest('/api/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => {});
  await subscription.unsubscribe();
}

export const sendTestPush = () => apiRequest('/api/push/test', { method: 'POST', body: '{}' });
