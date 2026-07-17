import { lazy, Suspense } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { NavShell } from './components/NavShell';
import { PhoneFrame } from './components/PhoneFrame';
import { useT } from './i18n/useT';
import { HomeScreen } from './features/customer/HomeScreen';
import { LandingScreen } from './features/customer/LandingScreen';
import { ChatScreen } from './features/customer/ChatScreen';
import { RequestsScreen } from './features/customer/RequestsScreen';
import { RequestDetailScreen } from './features/customer/RequestDetailScreen';
import { PushToast } from './features/customer/PushToast';

// Lazy-loaded: plan 002 replaces these with the real officer console UI.
// Keeping them off the initial bundle avoids shipping unused officer-console
// code to every customer session (bundle-size best practice).
const OfficerQueuePage = lazy(() =>
  import('./features/officer/OfficerQueuePage').then((m) => ({ default: m.OfficerQueuePage })),
);
const OfficerCasePage = lazy(() =>
  import('./features/officer/OfficerCasePage').then((m) => ({ default: m.OfficerCasePage })),
);

function CustomerLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="min-h-screen w-full bg-page">
      <NavShell />
      <div className="flex justify-center px-[18px] pt-[34px] pb-[60px]">
        <PhoneFrame>
          {children}
          <PushToast />
        </PhoneFrame>
      </div>
    </div>
  );
}

function OfficerLayout({ children }: { children: ReactNode }): ReactElement {
  const t = useT();
  return (
    <div className="min-h-screen w-full bg-page">
      <NavShell />
      <div className="flex justify-center px-[18px] pt-[34px] pb-[60px]">
        <Suspense fallback={<div className="text-brown-700">{t.common.loading}</div>}>
          {children}
        </Suspense>
      </div>
    </div>
  );
}

export function AppRoutes(): ReactElement {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app/home" replace />} />
      <Route
        path="/app/home"
        element={
          <CustomerLayout>
            <HomeScreen />
          </CustomerLayout>
        }
      />
      <Route
        path="/app/assistant"
        element={
          <CustomerLayout>
            <LandingScreen />
          </CustomerLayout>
        }
      />
      <Route
        path="/app/chat"
        element={
          <CustomerLayout>
            <ChatScreen />
          </CustomerLayout>
        }
      />
      <Route
        path="/app/requests"
        element={
          <CustomerLayout>
            <RequestsScreen />
          </CustomerLayout>
        }
      />
      <Route
        path="/app/requests/:id"
        element={
          <CustomerLayout>
            <RequestDetailScreen />
          </CustomerLayout>
        }
      />
      <Route
        path="/officer"
        element={
          <OfficerLayout>
            <OfficerQueuePage />
          </OfficerLayout>
        }
      />
      <Route
        path="/officer/case/:id"
        element={
          <OfficerLayout>
            <OfficerCasePage />
          </OfficerLayout>
        }
      />
    </Routes>
  );
}
