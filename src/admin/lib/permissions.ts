import type { StaffRole } from '../../api/types';
import { useSession } from '../../session/SessionContext';

// Qué puede hacer cada rol en el celular. Son las mismas reglas que revisa la API (AbarreAPI/README.md):
// aquí solo se ocultan pantallas y botones; quien decide es el servidor.
//   Dueño       todo
//   Cajero      escáner (mandar a la caja y consultar), pedidos y entregas. Sin inventario.
//   Inventario  inventario (alta, edición y entradas) y consultar productos. Sin caja ni pedidos.
export interface Permissions {
  // Mandar productos a la caja desde el escáner (requiere vincular el celular)
  sell: boolean;
  // Ver, preparar y entregar pedidos
  orders: boolean;
  // Pantalla de inventario, alta y edición de productos, entradas de mercancía
  inventory: boolean;
}

export function permissionsFor(role: StaffRole | undefined): Permissions {
  switch (role) {
    case 'Dueño':
      return { sell: true, orders: true, inventory: true };
    case 'Cajero':
      return { sell: true, orders: true, inventory: false };
    case 'Inventario':
      return { sell: false, orders: false, inventory: true };
    default:
      // Rol desconocido (token viejo): solo consultar
      return { sell: false, orders: false, inventory: false };
  }
}

export function usePermissions(): Permissions {
  const { session } = useSession();
  return permissionsFor(session?.staffRole);
}
