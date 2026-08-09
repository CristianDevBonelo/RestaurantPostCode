import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { ThemeProvider } from './theme'
import { MenuProvider } from './menu'
import { OperationsProvider } from './operations'
import { OperationalSettingsProvider } from './operational-settings'
import { NavigationProvider } from './navigation'
import { AuthProvider } from './auth'
import { WaiterProvider } from './waiter'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <NavigationProvider>
          <OperationalSettingsProvider>
            <MenuProvider>
              <OperationsProvider>
                <WaiterProvider>
                  <App />
                </WaiterProvider>
              </OperationsProvider>
            </MenuProvider>
          </OperationalSettingsProvider>
        </NavigationProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>,
)
