import { useSyncPillState } from '../../components/SyncPill';
import { useApp } from '../context/AppContext';

// Sincronización del celular de la tienda con la web, igual en Pedidos y Actividad.
// Sin conexión: sin vincular, sin internet o sin respuesta del servidor. Sincronizando: conectando, o con
// cambios por enviar (pedidos movidos sin conexión, envíos, productos o inventario).
export function useStoreSync() {
  const { online, serverStatus, thisDevice, syncingOrders, unsyncedOrders, uploading, pending } = useApp();
  const offline = !thisDevice || !online || serverStatus === 'sin-respuesta' || serverStatus === 'sin-servidor';
  const busy = serverStatus === 'conectando' || syncingOrders || uploading || unsyncedOrders.length > 0 || pending.length > 0;
  return { state: useSyncPillState(offline, busy), online };
}
