import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LogoField } from './LogoField';
import { MoneyInput } from './ui/Inputs';

/** Datos del negocio que usan la tienda pública y los mensajes de WhatsApp. */
export const BusinessSettingsForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { config, updateConfig } = useStore();
  const [businessName, setBusinessName] = useState(config.businessName);
  const [whatsappNumber, setWhatsappNumber] = useState(config.whatsappNumber);
  const [pickupAddress, setPickupAddress] = useState(config.pickupAddress);
  const [storeSlogan, setStoreSlogan] = useState(config.storeSlogan);
  const [deliveryFee, setDeliveryFee] = useState(config.deliveryFee);
  const [freeFrom, setFreeFrom] = useState(config.freeDeliveryFrom);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateConfig({
        businessName: businessName.trim(),
        whatsappNumber: whatsappNumber.trim(),
        pickupAddress: pickupAddress.trim(),
        storeSlogan: storeSlogan.trim(),
        deliveryFee: Math.round(deliveryFee),
        freeDeliveryFrom: Math.round(freeFrom),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los datos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
          {error}
        </div>
      )}
      <LogoField />
      <div>
        <label className="field-label" htmlFor="bs-name">Nombre del negocio</label>
        <input id="bs-name" required maxLength={80} value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="input" />
      </div>
      <div>
        <label className="field-label" htmlFor="bs-wa">WhatsApp para recibir pedidos</label>
        <input id="bs-wa" type="tel" required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="Con indicativo del país: 57..." className="input" />
      </div>
      <div>
        <label className="field-label" htmlFor="bs-address">Dirección donde recogen los pedidos</label>
        <input id="bs-address" required maxLength={200} value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} className="input" />
      </div>
      <div>
        <label className="field-label" htmlFor="bs-slogan">Frase de tu tienda (opcional)</label>
        <input id="bs-slogan" maxLength={200} value={storeSlogan} onChange={(e) => setStoreSlogan(e.target.value)} className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="bs-fee">Valor del domicilio</label>
          <MoneyInput id="bs-fee" value={deliveryFee} onChange={setDeliveryFee} />
        </div>
        <div>
          <label className="field-label" htmlFor="bs-free">Domicilio gratis desde</label>
          <MoneyInput id="bs-free" value={freeFrom} onChange={setFreeFrom} />
          <p className="mt-1 text-xs text-stone-500">Pon 0 si nunca es gratis.</p>
        </div>
      </div>
      <button type="submit" disabled={saving} className="btn btn-primary w-full">
        <Save className="h-5 w-5" />
        {saving ? 'Guardando...' : 'Guardar'}
      </button>
    </form>
  );
};
