// 화면 주소 모음. 해시 라우터라서 어느 화면에서 새로고침해도 깨지지 않아요.
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/AppShell';
import RequireAuth from '../components/RequireAuth';
import AdminListingPage from '../features/admin/AdminListingPage';
import AdminPage from '../features/admin/AdminPage';
import LoginPage from '../features/auth/LoginPage';
import SignupPage from '../features/auth/SignupPage';
import ChatListPage from '../features/chat/ChatListPage';
import ChatRoomPage from '../features/chat/ChatRoomPage';
import HomePage from '../features/home/HomePage';
import { PrivacyPage, TermsPage } from '../features/legal/LegalPages';
import MatchPage from '../features/match/MatchPage';
import MyPage from '../features/my/MyPage';
import ListingFormPage from '../features/owner/ListingFormPage';
import MyListingsPage from '../features/owner/MyListingsPage';
import PromotePage from '../features/owner/PromotePage';
import ReportPage from '../features/report/ReportPage';
import ShopListPage from '../features/shops/ShopListPage';
import { AuthProvider } from '../lib/auth';

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />

            <Route path="/match" element={<MatchPage />} />
            <Route path="/shops" element={<ShopListPage />} />
            <Route path="/shops/:id" element={<ReportPage />} />

            <Route path="/chats" element={<RequireAuth roles={['seeker', 'owner']}><ChatListPage /></RequireAuth>} />
            <Route path="/chats/:id" element={<RequireAuth roles={['seeker', 'owner']}><ChatRoomPage /></RequireAuth>} />
            <Route path="/my" element={<RequireAuth><MyPage /></RequireAuth>} />

            <Route path="/owner/listings" element={<RequireAuth roles={['owner']}><MyListingsPage /></RequireAuth>} />
            <Route path="/owner/listings/new" element={<RequireAuth roles={['owner']}><ListingFormPage /></RequireAuth>} />
            <Route path="/owner/listings/:id/edit" element={<RequireAuth roles={['owner']}><ListingFormPage /></RequireAuth>} />
            <Route path="/owner/listings/:id/promote" element={<RequireAuth roles={['owner']}><PromotePage /></RequireAuth>} />

            <Route path="/admin" element={<RequireAuth roles={['admin']}><AdminPage /></RequireAuth>} />
            <Route path="/admin/listings/:id" element={<RequireAuth roles={['admin']}><AdminListingPage /></RequireAuth>} />

            {/* 예전 시연 주소 → 새 화면 */}
            <Route path="/register" element={<Navigate to="/owner/listings/new" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </AuthProvider>
    </HashRouter>
  );
}
