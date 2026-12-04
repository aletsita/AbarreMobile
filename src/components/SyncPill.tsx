import { IonIcon } from '@ionic/react';
import { cloudDoneOutline, cloudOfflineOutline, cloudUploadOutline, syncOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import './SyncPill.css';

// Los mismos cuatro estados en todas las pantallas:
// sincronizado (todo al día), sincronizando (conectando o subiendo cambios), sin sincronizar (hay internet pero
// no se llega a la tienda: sin vincular o el servidor no responde) y sin internet
export type SyncPillState = 'sincronizado' | 'sincronizando' | 'sin-sincronizar' | 'sin-internet';

const PILL: Record<SyncPillState, { icon: string; text: string }> = {
  sincronizado: { icon: cloudDoneOutline, text: 'Sincronizado' },
  sincronizando: { icon: syncOutline, text: 'Sincronizando…' },
  'sin-sincronizar': { icon: cloudUploadOutline, text: 'Sin sincronizar' },
  'sin-internet': { icon: cloudOfflineOutline, text: 'Sin internet' },
};

// Después de reconectar, «Sincronizando…» se queda un momento para que se note el cambio
const SETTLE_MS = 1200;

// Estado de la píldora a partir de la conexión de cada app: `offline` (no se llega al servidor), `busy`
// (conectando, enviando o actualizando) e `internet` (el celular tiene red). La usan el personal y el cliente.
export function useSyncPillState(offline: boolean, busy: boolean, internet = !offline): SyncPillState {
  const [settling, setSettling] = useState(false);
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) setSettling(true);
    wasOffline.current = offline;
  }, [offline]);
  useEffect(() => {
    if (!settling) return;
    const t = window.setTimeout(() => setSettling(false), SETTLE_MS);
    return () => window.clearTimeout(t);
  }, [settling]);
  if (!internet) return 'sin-internet';
  return offline ? 'sin-sincronizar' : busy || settling ? 'sincronizando' : 'sincronizado';
}

// Estado de la sincronización con la web, para el encabezado azul. El texto siempre acompaña al color.
export function SyncPill({ state }: { state: SyncPillState }) {
  const { icon, text } = PILL[state];
  return (
    <span className={`sync-pill is-${state}`} role="status" aria-live="polite">
      <IonIcon icon={icon} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
