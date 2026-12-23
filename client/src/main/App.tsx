import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { AuthProvider } from "../auth/AuthProvider.tsx";
import { useAuth } from "../auth/useAuth.ts";
import Header from "./Header.tsx";
import Footer from "./Footer.tsx";
import MissingDetailsBanner from "./MissingDetailsBanner.tsx";
import TestClockBanner from "./TestClockBanner.tsx";

import { AccountRoute } from "../auth/AccountRoute.tsx";

import Toast from "../components/Toast.tsx";
import UploadTray from "../components/UploadTray.tsx";

// Each page is its own file, so the first page only downloads what it shows.
const loaders = {
  Home: () => import("../pages/Home.tsx"),
  Faq: () => import("../pages/Faq.tsx"),
  Privacy: () => import("../pages/Privacy.tsx"),
  Contact: () => import("../pages/Contact.tsx"),
  Sponsors: () => import("../pages/Sponsors.tsx"),
  Events: () => import("../pages/Events.tsx"),
  EventPageWrapper: () => import("../pages/EventPageWrapper.tsx"),
  About: () => import("../pages/About.tsx"),
  SignUp: () => import("../pages/Signup.tsx"),
  Login: () => import("../pages/Login.tsx"),
  Admin: () => import("../pages/Admin.tsx"),
  Profile: () => import("../pages/Profile.tsx"),
  RenewMembership: () => import("../pages/RenewMembership.tsx"),
  CashConfirm: () => import("../pages/CashConfirm.tsx"),
};
const Home = lazy(loaders.Home);
const Faq = lazy(loaders.Faq);
const Privacy = lazy(loaders.Privacy);
const Contact = lazy(loaders.Contact);
const Sponsors = lazy(loaders.Sponsors);
const Events = lazy(loaders.Events);
const EventPageWrapper = lazy(loaders.EventPageWrapper);
const About = lazy(loaders.About);
const SignUp = lazy(loaders.SignUp);
const Login = lazy(loaders.Login);
const Admin = lazy(loaders.Admin);
const Profile = lazy(loaders.Profile);
const RenewMembership = lazy(loaders.RenewMembership);
const CashConfirm = lazy(loaders.CashConfirm);

// Once the first page has settled, fetch the pages people usually go to next,
// so moving around the site is instant. The sign-up, payment and admin pages
// are the heavy ones, so they wait until they are asked for.
const warmPages = () => {
  const next = [
    loaders.About,
    loaders.Events,
    loaders.Sponsors,
    loaders.Contact,
    loaders.Faq,
    loaders.EventPageWrapper,
  ];
  const run = () => next.forEach((load) => void load());
  if ("requestIdleCallback" in window) window.requestIdleCallback(run);
  else setTimeout(run, 2000);
};

// Someone whose membership has expired can only reach the renew page: every
// other address sends them there. Admins are left alone so they can always
// reach the admin side (the test clock can make everyone look expired).
const EXPIRED_KEY = "kac-expired";
const wasExpired = () => {
  try {
    return localStorage.getItem(EXPIRED_KEY) === "1";
  } catch {
    return false;
  }
};

const ExpiredGate = ({ children }: { children: React.ReactNode }) => {
  const { role, loading, user, hasAccount } = useAuth();
  const { pathname } = useLocation();
  // Only people who already have a member record can be expired. Someone
  // signed in without one is new and is still joining.
  const expired = role === "legacy" && hasAccount;

  useEffect(() => {
    if (loading) return;
    try {
      if (expired) localStorage.setItem(EXPIRED_KEY, "1");
      else localStorage.removeItem(EXPIRED_KEY);
    } catch {
      // Remembering is only a nicety.
    }
  }, [expired, loading]);

  if (expired && pathname.replace(/\/+$/, "") !== "/renew") {
    return <Navigate to="/renew" replace />;
  }

  // While we find out who this is, do not flash the site at someone who was
  // expired last time.
  if (loading && !user && wasExpired()) return null;

  return <>{children}</>;
};

const App = () => {
  useEffect(warmPages, []);

  return (
    <AuthProvider>
      <Toast />
      <UploadTray />
      <BrowserRouter>
        <ExpiredGate>
          <Suspense fallback={null}>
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
          </Suspense>
        </ExpiredGate>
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

  // The renewal page is a focused form, so it has no header or footer.
  const bare = pathname.replace(/\/+$/, "") === "/renew";

  return (
    <div className="app-layout">
      <TestClockBanner />
      <MissingDetailsBanner />
      {!bare && <Header />}
      <main>
        <Outlet />
      </main>
      {!bare && <Footer />}
    </div>
  );
};

export default App;
