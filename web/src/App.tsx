import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { I18nProvider } from './lib/i18n'
import Changers from './pages/Changers'
import DataPage from './pages/Data'
import Home from './pages/Home'
import ProviderPage from './pages/Provider'
import Results from './pages/Results'

export default function App() {
  return (
    <I18nProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="compare" element={<Results />} />
            <Route path="provider/:id" element={<ProviderPage />} />
            <Route path="changers" element={<Changers />} />
            <Route path="data" element={<DataPage />} />
            <Route path="admin" element={<Navigate to="/data" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </I18nProvider>
  )
}
