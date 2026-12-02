import { createBrowserRouter } from 'react-router-dom';
import Layout from '../components/common/Layout';
import Home from '../pages/Home';
import Shipments from '../pages/Shipments';
import ShipmentDetail from '../pages/ShipmentDetail';
import RegisterShipment from '../pages/RegisterShipment';
import { EmptyState } from '../components/common/Feedback';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'envios', element: <Shipments /> },
      { path: 'envios/nuevo', element: <RegisterShipment /> },
      { path: 'envios/:id', element: <ShipmentDetail /> },
      { path: '*', element: <EmptyState title="Página no encontrada"><p>La ruta solicitada no existe.</p></EmptyState> },
    ],
  },
]);

export default router;
