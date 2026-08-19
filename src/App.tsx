import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MapPage } from './pages/MapPage';
import { PlanPage } from './pages/PlanPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/shop/:osmId" element={<PlanPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
