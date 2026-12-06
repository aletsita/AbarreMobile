import { apiBaseOf, getServer } from '../lib/server';
import { ApiError } from './errors';
import { httpTransport } from './http';
import type { Method, RequestOptions, Transport } from './transport';
import type { AuthResponse, CatalogProduct, CatalogUpdate, Customer, NewOrder, Order, StockUpdate, StoreStatus } from './types';

// La API vive en el mismo servidor que la sincronización con la caja (ver API.md)
function transport(): Transport {
  const server = getServer();
  if (!server) throw new ApiError(0, 'sin-servidor', 'Falta la dirección del servidor de la tienda.');
  return httpTransport(apiBaseOf(server));
}

let token: string | null = null;
let onExpired: (() => void) | null = null;
// Celular vinculado con la caja: la API lo anota en lo que manda este celular (envíos)
let deviceId: string | null = null;

export const setApiToken = (t: string | null) => {
  token = t;
};
export const getApiToken = () => token;
export const setApiDevice = (id: string | null) => {
  deviceId = id;
};
// La sesión se registra aquí para cerrarse cuando el servidor responde 401
export const onSessionExpired = (fn: (() => void) | null) => {
  onExpired = fn;
};

async function call<T>(method: Method, path: string, opts: Omit<RequestOptions, 'token'> = {}): Promise<T> {
  const t = transport();
  const sent = token;
  const headers = deviceId ? { 'X-Dispositivo': deviceId, ...opts.headers } : opts.headers;
  try {
    return await t.request<T>(method, path, { ...opts, headers, token: sent });
  } catch (e) {
    // Un 401 sin token (por ejemplo, contraseña equivocada) no es una sesión vencida
    if (e instanceof ApiError && e.status === 401 && sent && sent === token) onExpired?.();
    throw e;
  }
}

// Rutas del personal (caja, inventario, envíos, pedidos de la tienda): ver AbarreAPI/README.md
export const staffApi = <T>(method: Method, path: string, body?: unknown) => call<T>(method, path, body !== undefined ? { body } : {});

export const api = {
  register: (input: { name: string; email: string; phone: string; password: string }) =>
    call<AuthResponse>('POST', '/auth/registro', { body: input }),
  // 409 sin-contrasena: personal que el dueño dio de alta y aún no crea su contraseña (ver createPassword)
  login: (email: string, password: string) => call<AuthResponse>('POST', '/auth/entrar', { body: { email, password } }),
  createPassword: (email: string, password: string, phone?: string) =>
    call<AuthResponse>('POST', '/auth/crear-contrasena', { body: { email, password, phone: phone || undefined } }),
  logout: () => call<void>('POST', '/auth/salir'),
  me: () => call<Customer>('GET', '/yo'),
  // Token de Firebase de este celular (notificaciones push). push = false si el servidor no tiene Firebase.
  registerPush: (token: string, platform: 'android' | 'ios') =>
    call<{ push: boolean }>('POST', '/avisos/dispositivos', { body: { token, platform } }),

  catalog: () => call<CatalogProduct[]>('GET', '/catalogo'),
  // Solo personal de la tienda (403 para clientes). 409 si está en una cuenta o apartado en un pedido.
  deleteProduct: (id: string) => call<void>('DELETE', `/productos/${encodeURIComponent(id)}`),
  // El celular se desvincula: la caja lo quita de «Dispositivos» (el mismo DELETE que usa la caja)
  removeDevice: (id: string) => call<void>('DELETE', `/dispositivos/${encodeURIComponent(id)}`),
  store: () => call<StoreStatus>('GET', '/tienda'),
  orders: () => call<Order[]>('GET', '/pedidos'),
  order: (id: string) => call<Order>('GET', `/pedidos/${encodeURIComponent(id)}`),
  // Pedido cancelado por la tienda: quitarlo de los activos o pasar a elegir otros productos
  resolveOrder: (id: string, accion: 'quitar' | 'reemplazar') =>
    call<Order>('POST', `/pedidos/${encodeURIComponent(id)}/resolver`, { body: { accion } }),
  // Se agotó un producto: la lista nueva de productos del mismo pedido. 409 → ApiError con details: OrderConflict
  changeOrder: (id: string, items: { productId: string; qty: number }[]) =>
    call<Order>('POST', `/pedidos/${encodeURIComponent(id)}/cambiar`, { body: { items } }),
  cancelOrder: (id: string) => call<Order>('POST', `/pedidos/${encodeURIComponent(id)}/cancelar`),
  // Reintentar el pago: si la sesión anterior sigue abierta regresa la misma (no se cobra dos veces)
  payOrder: (id: string) => call<Order>('POST', `/pedidos/${encodeURIComponent(id)}/pagar`),
  // Crea el pedido sin pagar junto con su sesión de pago (Order.paymentClientSecret). 409 → ApiError con details: OrderConflict
  createOrder: (order: NewOrder, idempotencyKey: string) =>
    call<Order>('POST', '/pedidos', { body: order, headers: { 'Idempotency-Key': idempotencyKey } }),

  // Cambios de mis pedidos, de la tienda (abierta o cerrada) y de las existencias en vivo. Devuelve la función para cerrar.
  watchOrders(
    onOrder: (o: Order) => void,
    onStatus: (open: boolean) => void,
    onStore?: (s: StoreStatus) => void,
    onStock?: (list: StockUpdate[]) => void,
    onCatalog?: (u: CatalogUpdate) => void,
  ): () => void {
    const sent = token;
    if (!sent) return () => undefined;
    try {
      return transport().events(
        '/pedidos/eventos',
        sent,
        (type, data) => {
          if (type === 'pedido') onOrder(data as Order);
          else if (type === 'tienda') onStore?.(data as StoreStatus);
          else if (type === 'inventario') onStock?.(data as StockUpdate[]);
          else if (type === 'catalogo') onCatalog?.(data as CatalogUpdate);
        },
        onStatus,
      );
    } catch {
      onStatus(false);
      return () => undefined;
    }
  },
};

// Lee el payload de un JWT sin verificar la firma (eso lo hace el servidor)
export function decodeToken<T>(jwt: string): T | null {
  try {
    const part = jwt.split('.')[1];
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(json))) as T;
  } catch {
    return null;
  }
}
