import { useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { PackagePlus, Truck } from 'lucide-react';
import useShipments from '../hooks/useShipments';
import ShipmentList from '../components/shipments/ShipmentList';
import ShipmentDetail from '../components/shipments/ShipmentDetail';
import { EmptyState, ErrorState } from '../components/common/Feedback';

export default function Shipments() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { shipments, loading, error, reload, setShipments } = useShipments();

  useEffect(() => {
    if (!id && !loading && shipments.length) {
      const first = shipments.find((s) => s.status === 'EN_TRANSITO') || shipments[0];
      navigate(`/envios/${encodeURIComponent(first.shipment_id)}`, { replace: true });
    }
  }, [id, loading, shipments, navigate]);

  const onUpdated = (u) => setShipments((list) => list.map((s) => (s.shipment_id === u.shipment_id ? { ...s, ...u } : s)));

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <div className="space-y-3 lg:sticky lg:top-8 lg:self-start">
        <ShipmentList shipments={shipments} loading={loading} selectedId={id} onSelect={(sid) => navigate(`/envios/${encodeURIComponent(sid)}`)} />
        <Link to="/envios/nuevo" className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-emerald-500/20 hover:brightness-110">
          <PackagePlus className="h-4 w-4" /> Registrar envío
        </Link>
      </div>
      <div className="min-w-0">
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && !error && !shipments.length && <EmptyState title="Aún no hay envíos" icon={Truck}><p>Registra el primero para comenzar el monitoreo.</p></EmptyState>}
        {id && <ShipmentDetail key={id} id={id} onUpdated={onUpdated} />}
      </div>
    </div>
  );
}
