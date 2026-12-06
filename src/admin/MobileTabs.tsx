import { IonBadge, IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from '@ionic/react';
import { cubeOutline, receiptOutline, scanOutline, settingsOutline, timeOutline } from 'ionicons/icons';
import { Redirect, Route, useLocation } from 'react-router-dom';
import { ACTIVE_STATUSES } from '../data/pickup';
import { useApp } from './context/AppContext';
import { usePermissions } from './lib/permissions';
import Inventory from './pages/Inventory/Inventory';
import Orders from './pages/Orders/Orders';
import Scanner from './pages/Scanner/Scanner';
import Sent from './pages/Sent/Sent';
import Settings from './pages/Settings/Settings';

export default function MobileTabs() {
  const { pending, orders } = useApp();
  // Cajero: sin Inventario. Inventario: sin Pedidos. Dueño: todo.
  const can = usePermissions();
  // Pedidos que este celular puede mover ahora (los que esperan al cliente no cuentan)
  const toDo = orders.filter((o) => ACTIVE_STATUSES.includes(o.status) && !o.issue).length;
  const { pathname } = useLocation();
  const current = (href: string) => (pathname.startsWith(href) ? 'page' : undefined);

  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route exact path="/movil/escaner" component={Scanner} />
        <Route exact path="/movil/inventario" render={() => (can.inventory ? <Inventory /> : <Redirect to="/movil/escaner" />)} />
        <Route exact path="/movil/pedidos" render={() => (can.orders ? <Orders /> : <Redirect to="/movil/escaner" />)} />
        <Route exact path="/movil/enviados" component={Sent} />
        <Route exact path="/movil/ajustes" component={Settings} />
      </IonRouterOutlet>

      <IonTabBar slot="bottom">
        <IonTabButton tab="escaner" href="/movil/escaner" aria-current={current('/movil/escaner')}>
          <IonIcon icon={scanOutline} />
          <IonLabel>Escanear</IonLabel>
        </IonTabButton>
        {can.inventory && (
          <IonTabButton tab="inventario" href="/movil/inventario" aria-current={current('/movil/inventario')}>
            <IonIcon icon={cubeOutline} />
            <IonLabel>Inventario</IonLabel>
          </IonTabButton>
        )}
        {can.orders && (
          <IonTabButton tab="pedidos" href="/movil/pedidos" aria-current={current('/movil/pedidos')}>
            <IonIcon icon={receiptOutline} />
            <IonLabel>Pedidos</IonLabel>
            {toDo > 0 && <IonBadge className="tab-badge is-danger">{toDo}</IonBadge>}
          </IonTabButton>
        )}
        <IonTabButton tab="enviados" href="/movil/enviados" aria-current={current('/movil/enviados')}>
          <IonIcon icon={timeOutline} />
          <IonLabel>Actividad</IonLabel>
          {pending.length > 0 && <IonBadge className="tab-badge is-warning">{pending.length}</IonBadge>}
        </IonTabButton>
        <IonTabButton tab="ajustes" href="/movil/ajustes" aria-current={current('/movil/ajustes')}>
          <IonIcon icon={settingsOutline} />
          <IonLabel>Ajustes</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
}
