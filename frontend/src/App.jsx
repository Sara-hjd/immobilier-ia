import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { FilterProvider } from './context/FilterContext'
import { ToastProvider } from './context/ToastContext'
import FloatingChat from './components/chat/FloatingChat'
import Navbar from './components/layout/Navbar'
import LandingPage from './pages/LandingPage'
import BiensPage from './pages/BiensPage'
import BienDetailPage from './pages/BienDetailPage'
import DashboardPage from './pages/DashboardPage'
import FavorisPage from './pages/FavorisPage'
import MapPage from './pages/MapPage'
import ComparePage from './pages/ComparePage'
import CityComparePage from './pages/CityComparePage'
import PortfolioPage from './pages/PortfolioPage'
import NotFoundPage from './pages/NotFoundPage'

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <FilterProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            <Route
              path="/biens"
              element={
                <>
                  <Navbar />
                  <BiensPage />
                </>
              }
            />

            <Route
              path="/biens/:id"
              element={
                <>
                  <Navbar />
                  <BienDetailPage />
                </>
              }
            />

            <Route
              path="/dashboard"
              element={
                <>
                  <Navbar />
                  <DashboardPage />
                </>
              }
            />

            <Route
              path="/favoris"
              element={
                <>
                  <Navbar />
                  <FavorisPage />
                </>
              }
            />

            <Route
              path="/portfolio"
              element={
                <>
                  <Navbar />
                  <PortfolioPage />
                </>
              }
            />

            <Route
              path="/carte"
              element={
                <>
                  <Navbar />
                  <MapPage />
                </>
              }
            />

            <Route
              path="/comparaison"
              element={
                <>
                  <Navbar />
                  <ComparePage />
                </>
              }
            />

            <Route
              path="/comparaison-villes"
              element={
                <>
                  <Navbar />
                  <CityComparePage />
                </>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>

          <FloatingChat />
        </FilterProvider>
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App
