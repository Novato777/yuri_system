import React, { useCallback, useState } from 'react';
import { Notifications, takeInitialModule } from './components/Notifications';
import { ModuleId } from './types';
import { StoreProvider, useStore } from './context/StoreContext';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { CashPage } from './pages/CashPage';
import { OrdersPage } from './pages/OrdersPage';
import { CustomersPage } from './pages/CustomersPage';
import { FinancePage } from './pages/FinancePage';
import { StatsPage } from './pages/StatsPage';
import { HelpPage } from './pages/HelpPage';
import { UpdatesPage } from './pages/UpdatesPage';
import { LoginPage } from './pages/LoginPage';
import { LandingPage } from './pages/LandingPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { ForcePasswordChangePage } from './pages/ForcePasswordChangePage';

/** Acción que se abre directamente al llegar a un módulo (ej. el formulario de venta). */
export type QuickAction = 'sale' | 'income' | 'expense' | 'new-order' | 'buy-ingredient';

const AppShell: React.FC = () => {
  const { user, authReady, mustChangePassword } = useStore();
  const [activeModule, setActiveModule] = useState<ModuleId>(takeInitialModule);
  const [action, setAction] = useState<QuickAction | null>(null);
  const [superAdmin, setSuperAdmin] = useState(false);
  const [landing, setLanding] = useState(false);
  const closeLanding = useCallback(() => setLanding(false), []);

  const handleNavigate = (module: ModuleId, quick?: QuickAction) => {
    setActiveModule(module);
    setAction(quick ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearAction = () => setAction(null);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-stone-600">
        <div className="text-center space-y-2">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-brand-200 border-t-brand-700" />
          <p className="text-sm font-bold">Conectando con la base de datos...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (superAdmin) {
      return <SuperAdminPage onExit={() => setSuperAdmin(false)} />;
    }
    if (landing) return <LandingPage onBack={closeLanding} />;
    return <LoginPage onOpenSuperAdmin={() => setSuperAdmin(true)} onOpenLanding={() => setLanding(true)} />;
  }

  // Primera entrada con la contraseña inicial: obligatorio cambiarla
  if (mustChangePassword) {
    return <ForcePasswordChangePage />;
  }

  return (
    <AppLayout activeModule={activeModule} onNavigate={handleNavigate}>
      <Notifications onNavigate={handleNavigate} />
      {activeModule === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
      {activeModule === 'inventory' && <InventoryPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'cash' && <CashPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'orders' && <OrdersPage action={action} onActionHandled={clearAction} />}
      {activeModule === 'customers' && <CustomersPage />}
      {activeModule === 'finance' && <FinancePage />}
      {activeModule === 'stats' && <StatsPage />}
      {activeModule === 'updates' && <UpdatesPage />}
      {activeModule === 'help' && <HelpPage />}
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
