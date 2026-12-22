import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { useLayoutEffect } from "react";
import { AuthProvider } from "../auth/AuthProvider.tsx";
import Header from "./Header.tsx";
import Footer from "./Footer.tsx";
import MissingDetailsBanner from "./MissingDetailsBanner.tsx";

import { AccountRoute } from "../auth/AccountRoute.tsx";

import Home from "../pages/Home.tsx";
import Faq from "../pages/Faq.tsx";
import Privacy from "../pages/Privacy.tsx";
import Contact from "../pages/Contact.tsx";
import Sponsors from "../pages/Sponsors.tsx";
import Events from "../pages/Events.tsx";
import EventPageWrapper from "../pages/EventPageWrapper.tsx";
import About from "../pages/About.tsx";
import SignUp from "../pages/Signup.tsx";
import Login from "../pages/Login.tsx";
import Admin from "../pages/Admin.tsx";
import Toast from "../components/Toast.tsx";
import UploadTray from "../components/UploadTray.tsx";
import Profile from "../pages/Profile.tsx";
import RenewMembership from "../pages/RenewMembership.tsx";
import CashConfirm from "../pages/CashConfirm.tsx";

const App = () => {
  return (
    <AuthProvider>
      <Toast />
      <UploadTray />
      <BrowserRouter>
        <Routes>
          {/* Sign-up sits outside the main layout — no header/footer chrome */}
          <Route path="/signup" element={<SignUp />} />
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<Layout />}>
            <Route path="" element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="events" element={<Events />} />
            <Route path="events/:id" element={<EventPageWrapper />} />
            <Route path="sponsors" element={<Sponsors />} />
            <Route path="contact" element={<Contact />} />
            <Route path="faq" element={<Faq />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="admin" element={<Admin />} />
            <Route path="renew" element={<RenewMembership />} />
            <Route path="cash/:token" element={<CashConfirm />} />

            <Route
              path="profile"
              element={
                <AccountRoute>
                  <Profile />
                </AccountRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

const Layout = () => {
  const { pathname } = useLocation();

  // Reset scroll position on every route change - BrowserRouter doesn't do
  // this automatically the way a full-page navigation would. A layout effect
  // runs before paint, so the new page never flashes at the old scroll offset.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app-layout">
      <MissingDetailsBanner />
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default App;
