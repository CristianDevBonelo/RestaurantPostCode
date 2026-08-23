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
import { NotificationProvider } from './notifications'
import { WaiterProvider } from './waiter'
import MobileWaiterScreen from './screens/MobileWaiterScreen'

function isPublicQrRoute() {
  if (typeof window === 'undefined') {
    return false
  }

  const hash = window.location.hash
  if (!hash.startsWith('#/mobile')) {
    return false
  }

  const [, query = ''] = hash.split('?')
  return new URLSearchParams(query).get('entry') === 'qr'
}

const app = isPublicQrRoute() ? (
  <NotificationProvider>
    <MobileWaiterScreen publicAccess />
  </NotificationProvider>
) : (
  <NotificationProvider>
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
  </NotificationProvider>
)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {app}
  </React.StrictMode>,
)
