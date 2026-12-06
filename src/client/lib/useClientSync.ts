import { useSyncPillState } from '../../components/SyncPill';
import { useOnline } from '../../lib/online';
import { useCatalog } from './catalog';
import { useOrders } from './orders';

// Sincronización del cliente con la tienda, igual en todas sus pantallas.
// Sin conexión: el teléfono no tiene internet. Sincronizando: cargando el catálogo o los pedidos.
export function useClientSync() {
  const online = useOnline();
  const { loading: catalogLoading } = useCatalog();
  const { loading: ordersLoading } = useOrders();
  return { state: useSyncPillState(!online, catalogLoading || ordersLoading, online), online };
}
