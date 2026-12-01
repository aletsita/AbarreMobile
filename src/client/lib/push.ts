import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { api } from '../../api';

// Notificaciones push (Firebase Cloud Messaging): el servidor avisa cuando cambia un pedido aunque la app esté
// cerrada. Con la app abierta no se muestran (capacitor.config.ts → presentationOptions: []): ahí avisa el toast.
// Mientras el push está activo, notify.ts deja de mostrar sus avisos locales para que no salgan repetidos.
// Necesita android/app/google-services.json (no está en el repositorio: se descarga de la consola de Firebase).

let active = false;
let started = false;
let handles: PluginListenerHandle[] = [];
// Último token mandado al servidor en esta sesión: Firebase puede entregar el mismo varias veces seguidas
// (register() al arrancar y otra vez al dar permiso; React StrictMode monta dos veces en desarrollo)
let sentToken: string | null = null;

function sendToken(token: string) {
  if (token === sentToken) return;
  sentToken = token;
  api
    .registerPush(token, Capacitor.getPlatform() === 'ios' ? 'ios' : 'android')
    .then((r) => (active = started && r.push))
    .catch((e) => {
      if (sentToken === token) sentToken = null; // que el siguiente intento sí lo mande
      console.warn('[push] El servidor no guardó el token', e);
    });
}

// ¿El servidor ya tiene el token de este celular y manda push? Entonces no hacen falta los avisos locales.
export const pushActive = () => active;

const available = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PushNotifications');

// Al entrar el cliente (y cada vez que abre la app): prepara los listeners y, si ya dio permiso, se registra
export async function startPush(onOpen: (orderId: string) => void) {
  await stopPush(false);
  if (!available()) return;
  started = true;
  handles = await Promise.all([
    PushNotifications.addListener('registration', ({ value }) => sendToken(value)),
    PushNotifications.addListener('registrationError', (e) => {
      active = false;
      console.warn('[push] No se pudo registrar con Firebase', e.error);
    }),
    PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
      const id = (notification.data as { orderId?: string } | undefined)?.orderId;
      if (id) onOpen(id);
    }),
  ]);
  await enablePush();
}

// Después de que el cliente da permiso (o al arrancar si ya lo tenía). Sin permiso no hace nada.
export async function enablePush() {
  if (!started || !available()) return;
  try {
    const { receive } = await PushNotifications.checkPermissions();
    if (receive === 'granted') await PushNotifications.register();
  } catch (e) {
    console.warn('[push] No se pudo activar', e);
  }
}

// Al cerrar sesión: se invalida el token en Firebase para que este celular ya no reciba avisos de esta cuenta
// aunque el servidor no se haya enterado del cierre de sesión (sin internet). Al volver a entrar recibe otro.
export async function stopPush(unregister = true) {
  const wasStarted = started;
  started = false;
  active = false;
  if (unregister) sentToken = null; // otra cuenta puede entrar en este celular: tendrá que mandarlo de nuevo
  await Promise.all(handles.map((h) => h.remove()));
  handles = [];
  if (unregister && wasStarted && available()) {
    await PushNotifications.unregister().catch(() => undefined);
    await PushNotifications.removeAllDeliveredNotifications().catch(() => undefined);
  }
}
