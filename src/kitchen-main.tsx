import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ThemeProvider } from './theme';
import { MenuProvider } from './menu';
import { OperationsProvider } from './operations';
import { OperationalSettingsProvider } from './operational-settings';
import { NavigationProvider } from './navigation';
import { AuthProvider } from './auth';
import { NotificationProvider } from './notifications';
import KitchenApp from './KitchenApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NotificationProvider>
      <ThemeProvider>
        <AuthProvider>
          <NavigationProvider>
            <OperationalSettingsProvider>
              <MenuProvider>
                <OperationsProvider>
                  <KitchenApp />
                </OperationsProvider>
              </MenuProvider>
            </OperationalSettingsProvider>
          </NavigationProvider>
        </AuthProvider>
      </ThemeProvider>
    </NotificationProvider>
  </React.StrictMode>,
);
