import { HashRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { I18nProvider } from './lib/i18n'
import Admin from './pages/Admin'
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
            <Route path="admin" element={<Admin />} />
          </Route>
        </Routes>
      </HashRouter>
    </I18nProvider>
  )
}
