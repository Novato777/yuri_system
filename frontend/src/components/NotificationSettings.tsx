import React, { useEffect, useState } from 'react';
import { BellOff, BellRing, Send, Volume2 } from 'lucide-react';
import { currentSubscription, disablePush, enablePush, pushSupported, sendTestPush } from '../services/push';
import { playChime } from '../services/chime';
import { FormError, useSaver } from './ui/Inputs';

export const NotificationSettings: React.FC = () => {
  const supported = pushSupported();
  const [active, setActive] = useState(false);
  const { saving, error, run } = useSaver();

  useEffect(() => {
    void currentSubscription().then((s) => setActive(Boolean(s) && Notification.permission === 'granted'));
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-stone-700">Te avisamos de pedidos nuevos, productos por acabarse y cuotas por pagar.</p>

      {!supported ? (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
          Aquí no se pueden activar los avisos con la app cerrada. Necesitas entrar por una dirección segura (https) desde Chrome. En iPhone,
          primero agrega la página a la pantalla de inicio. Mientras tengas el sistema abierto, igual sonará cuando llegue un pedido.
        </p>
      ) : (
        <>
          <p className={`flex items-center gap-3 rounded-2xl p-3 font-extrabold ${active ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-stone-700'}`}>
            {active ? <BellRing className="h-6 w-6 shrink-0" /> : <BellOff className="h-6 w-6 shrink-0" />}
            {active ? 'Activadas en este equipo' : 'Desactivadas en este equipo'}
          </p>
          <FormError message={error} />
          {active ? (
            <div className="space-y-2">
              <button type="button" disabled={saving} onClick={() => run(sendTestPush)} className="btn btn-primary w-full">
                <Send className="h-5 w-5" /> Enviar una de prueba
              </button>
              <button type="button" disabled={saving} onClick={() => run(disablePush, () => setActive(false))} className="btn btn-outline w-full">
                Desactivar
              </button>
            </div>
          ) : (
            <button type="button" disabled={saving} onClick={() => run(enablePush, () => setActive(true))} className="btn btn-primary w-full">
              <BellRing className="h-5 w-5" /> {saving ? 'Activando...' : 'Activar notificaciones'}
            </button>
          )}
        </>
      )}

      <button type="button" onClick={() => playChime('order')} className="btn btn-soft w-full">
        <Volume2 className="h-5 w-5" /> Escuchar el timbre
      </button>
      <p className="text-sm text-stone-500">
        Con el sistema abierto suena este timbre. Con el sistema cerrado suena el tono de notificaciones del celular.
      </p>
    </div>
  );
};
