import { IonRouterOutlet } from '@ionic/react';
import { Redirect, Route } from 'react-router-dom';
import { SyncToaster } from './components/SyncToaster';
import { UnlinkWatcher } from './components/UnlinkWatcher';
import { useSession } from '../session/SessionContext';
import { AppProvider, useApp } from './context/AppContext';
import { usePermissions } from './lib/permissions';
import MobileTabs from './MobileTabs';
import Link from './pages/Link/Link';
import NewProduct from './pages/NewProduct/NewProduct';
import Deliver from './pages/Orders/Deliver';
import ProductEdit from './pages/ProductEdit/ProductEdit';
import './staff.css';

// Al entrar el personal: si su rol manda productos a la caja y el celular no está vinculado, primero se
// vincula. Inventario no manda nada a la caja: no necesita vincular.
function Home() {
  const { thisDevice } = useApp();
  const { sell } = usePermissions();
  return <Redirect to={sell && !thisDevice ? '/movil/vincular' : '/movil/escaner'} />;
}

// Pantalla que el rol no puede usar: de vuelta al escáner (la API también la rechaza)
const allowed = (ok: boolean, Page: React.ComponentType) => () => (ok ? <Page /> : <Redirect to="/movil/escaner" />);

// Parte de la tienda (personal con sesión): escáner, actividad, ajustes, productos y vinculación
export default function AdminApp() {
  const { session } = useSession();
  const can = usePermissions();
  return (
    <AppProvider employee={session?.name} tiendaId={session?.tiendaId ?? null}>
      {/* .staff: los formularios del personal llevan el diseño de la caja web (staff.css) */}
      <IonRouterOutlet className="staff">
        <Route exact path="/movil/inicio" component={Home} />
        <Route exact path="/movil/vincular" render={allowed(can.sell, Link)} />
        <Route exact path="/movil/producto-nuevo" render={allowed(can.inventory, NewProduct)} />
        <Route exact path="/movil/producto/:id" render={allowed(can.inventory, ProductEdit)} />
        <Route exact path="/movil/entregar" render={allowed(can.orders, Deliver)} />
        <Route path="/movil/:tab(escaner|inventario|pedidos|enviados|ajustes)" render={() => <MobileTabs />} />
        <Route>
          <Redirect to="/movil/inicio" />
        </Route>
      </IonRouterOutlet>
      <SyncToaster />
      <UnlinkWatcher />
    </AppProvider>
  );
}
