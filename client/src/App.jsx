import { Route, Routes } from 'react-router-dom';
import AdminRoute from './components/AdminRoute.jsx';
import AppLayout from './components/AppLayout.jsx';
import GuestRoute from './components/GuestRoute.jsx';
import HomeRedirect from './components/HomeRedirect.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import TravellerRoute from './components/TravellerRoute.jsx';
import AdminPage from './pages/AdminPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import DestinationChecklistPage from './pages/DestinationChecklistPage.jsx';
import DocumentFormPage from './pages/DocumentFormPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReminderSettingsPage from './pages/ReminderSettingsPage.jsx';
import SupportPage from './pages/SupportPage.jsx';
import TravelHistoryPage from './pages/TravelHistoryPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route element={<TravellerRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/documents/new" element={<DocumentFormPage />} />
            <Route path="/documents/:id/edit" element={<DocumentFormPage />} />
            <Route path="/reminders" element={<ReminderSettingsPage />} />
            <Route path="/trips" element={<TravelHistoryPage />} />
            <Route path="/destinations" element={<DestinationChecklistPage />} />
            <Route path="/support" element={<SupportPage />} />
          </Route>
          <Route path="/profile" element={<ProfilePage />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
