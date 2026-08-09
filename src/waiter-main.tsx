import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { ThemeProvider } from './theme';
import { AuthProvider } from './auth';
import { NavigationProvider } from './navigation';
import { WaiterProvider } from './waiter';
import WaiterApp from './WaiterApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <NavigationProvider>
          <WaiterProvider>
            <WaiterApp />
          </WaiterProvider>
        </NavigationProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
