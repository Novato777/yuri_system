import React, { useEffect, useState } from 'react';
import { ModuleId } from './types';
import { StoreProvider } from './context/StoreContext';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { CashPage } from './pages/CashPage';
import { OrdersPage } from './pages/OrdersPage';
import { CustomersPage } from './pages/CustomersPage';
import { FinancePage } from './pages/FinancePage';
import { StatsPage } from './pages/StatsPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { UpdatesPage } from './pages/UpdatesPage';

/** Acción que se abre directamente al llegar a un módulo (ej. el formulario de venta). */
export type QuickAction = 'sale' | 'income' | 'expense' | 'new-order' | 'buy-ingredient';

function getInitialModule(): ModuleId {
  if (typeof window !== 'undefined' && window.location.hash === '#tienda') {
    return 'store';
  }
  return 'dashboard';
}

const AppShell: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>(getInitialModule);
  const [action, setAction] = useState<QuickAction | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#tienda') setActiveModule('store');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = (module: ModuleId, quick?: QuickAction) => {
    setActiveModule(module);
    setAction(quick ?? null);
    if (module === 'store') {
      window.history.replaceState(null, '', '#tienda');
    } else if (window.location.hash === '#tienda') {
      window.history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearAction = () => setAction(null);

  if (activeModule === 'store') {
    return <StorefrontPage onBackToAdmin={() => handleNavigate('dashboard')} />;
  }

  return (
    <AppLayout activeModule={activeModule} onNavigate={handleNavigate}>
      {activeModule === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
      {activeModule === 'inventory' && <InventoryPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'cash' && <CashPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'orders' && <OrdersPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'customers' && <CustomersPage />}
      {activeModule === 'finance' && <FinancePage />}
      {activeModule === 'stats' && <StatsPage />}
      {activeModule === 'updates' && <UpdatesPage />}
    </AppLayout>
  );
};

export function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}

export default App;
