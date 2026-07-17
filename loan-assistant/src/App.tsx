import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { useLocale } from './i18n/useT';
import { AppRoutes } from './routes';
import { useAppStore } from './store/useAppStore';
import { setLocale as setClientLocale } from './api/client';

const NOTIFICATION_POLL_MS = 4000;

export function App(): ReactElement {
  const { locale } = useLocale();
  const pollNotifications = useAppStore((s) => s.pollNotifications);
  const rehydrateChat = useAppStore((s) => s.rehydrateChat);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    setClientLocale(locale);
  }, [locale]);

  // Rehydrate a persisted chat session so a hard refresh restores the thread.
  useEffect(() => {
    rehydrateChat();
  }, [rehydrateChat]);

  // Short-poll for officer decisions; the store applies each to the chat thread.
  useEffect(() => {
    const handle = window.setInterval(() => pollNotifications(), NOTIFICATION_POLL_MS);
    return () => window.clearInterval(handle);
  }, [pollNotifications]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
