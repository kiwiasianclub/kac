import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CircleUserRound,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { Link, useLocation } from "react-router-dom";
import { getCurrentProfileImage } from "../api/imageApi.ts";
import { useAuth } from "../auth/useAuth.ts";
import { ImageBlock } from "../components/image_block/ImageBlock.tsx";
import MobileMenu from "../components/navigation/MobileMenu.tsx";
import DragonHorns from "../components/navigation/DragonHorns.tsx";
import { NavSlider } from "../components/navigation/NavSlider.tsx";

import "../style/common.css";
import {
  imagePositionStyle,
  type PhotoPosition,
} from "../util/photoPosition.ts";

const tabs = ["Home", "About", "Events", "Sponsors", "Contact", "Faq"];
const profileImageUpdatedEvent = "profile-image-updated";

// "Home" lives at "/" rather than "/home".
const routeForTab = (tab: string) => {
  const route = `/${tab.toLowerCase()}`;
  return route === "/home" ? "/" : route;
};

const Header = () => {
  const location = useLocation();
  const { user, hasAccount, loading, logout, role } = useAuth();
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [photoPosition, setPhotoPosition] = useState<PhotoPosition>({});
  const [failedProfileImageUrls, setFailedProfileImageUrls] = useState<
    Set<string>
  >(() => new Set());
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  // These pages run their top banner up behind the bar. The bar is clear while
  // the page is at the top and turns into the normal bar once it scrolls.
  const path = location.pathname.replace(/\/+$/, "");
  const overPhoto = BANNER_PAGES.has(path);
  // Only the About page's photo is dark enough to need white writing.
  const whiteText = path === "/about";
  const [atTop, setAtTop] = useState(() => window.scrollY < 30);
  const [menuPath, setMenuPath] = useState(location.pathname);
  // Navigating away (including via browser back/forward) closes the drawer.
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setIsMobileMenuOpen(false);
  }

  // User is only considered "signed in" to the club once they have a full account.
  // A Google-authed user mid-signup should still see the Sign In button.
  const isSignedIn = !!user && hasAccount;
  const isAdmin = role === "admin";
  // "legacy" = has an account, but last paid for an earlier membership year.
  const isExpiredMember = role === "legacy";
  const fallbackProfileImage =
    user?.photos?.find(
      (photo) => photo.value && !failedProfileImageUrls.has(photo.value)
    )?.value ?? null;
  const storedProfileImage =
    profileImageUrl && !failedProfileImageUrls.has(profileImageUrl)
      ? profileImageUrl
      : null;
  const navbarProfileImage = storedProfileImage ?? fallbackProfileImage;

  const handleProfileImageError = useCallback(() => {
    if (!navbarProfileImage) return;

    setFailedProfileImageUrls((current) => {
      if (current.has(navbarProfileImage)) return current;

      const next = new Set(current);
      next.add(navbarProfileImage);
      return next;
    });
  }, [navbarProfileImage]);

  const loadProfileImage = useCallback(async () => {
    if (!isSignedIn) {
      setProfileImageUrl(null);
      return;
    }

    try {
      const image = await getCurrentProfileImage();
      setProfileImageUrl(image.smallUrl ?? image.signedUrl ?? null);
      setPhotoPosition(image);
    } catch (error) {
      console.error("Failed to load navbar profile image:", error);
      setProfileImageUrl(null);
    }
  }, [isSignedIn]);

  useEffect(() => {
    void loadProfileImage();

    if (!isSignedIn) return;

    const handleProfileImageUpdated = () => {
      void loadProfileImage();
    };

    globalThis.addEventListener(
      profileImageUpdatedEvent,
      handleProfileImageUpdated
    );

    return () => {
      globalThis.removeEventListener(
        profileImageUpdatedEvent,
        handleProfileImageUpdated
      );
    };
  }, [isSignedIn, loadProfileImage]);

  useEffect(() => {
    setFailedProfileImageUrls(new Set());
  }, [user?.id]);

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setIsProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The page behind the bar needs to know how tall it is.
  useEffect(() => {
    const bar = headerRef.current;
    if (!overPhoto || !bar) return;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty("--header-h", `${bar.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--header-h");
    };
  }, [overPhoto]);

  const clear = overPhoto && atTop && !isMobileMenuOpen;

  return (
    <div
      ref={headerRef}
      style={
        overPhoto
          ? { marginBottom: "calc(var(--header-h, 0px) * -1)" }
          : undefined
      }
      className={`header sticky top-0 z-50 flex items-center gap-2 px-[1.59rem] py-3 lg:p-6 w-full transition-colors duration-300 ${
        clear
          ? `header--clear bg-transparent${whiteText ? " header--on-photo" : ""}`
          : "bg-yellow-light"
      }`}
    >
      {/** MOBILE ONLY - profile shortcut, balances the hamburger on the right */}
      <div className="flex flex-1 justify-start lg:hidden">
        {!loading &&
          (isSignedIn ? (
            <Link
              aria-label="Profile"
              className="flex items-center text-decoration-none"
              to="/profile"
            >
              {navbarProfileImage ? (
                <span className="header-profile-avatar block overflow-hidden">
                  <img
                    className="h-full w-full object-cover"
                    src={navbarProfileImage}
                    alt="profile"
                    style={
                      navbarProfileImage === profileImageUrl
                        ? imagePositionStyle(photoPosition)
                        : undefined
                    }
                    onError={handleProfileImageError}
                  />
                </span>
              ) : (
                <span className="header-profile-avatar header-profile-avatar-fallback">
                  {user.displayName?.charAt(0).toUpperCase() ?? "K"}
                </span>
              )}
            </Link>
          ) : (
            <Link
              aria-label="Sign in"
              className={`flex items-center ${clear && whiteText ? "text-white/80" : "text-blue-medium/35"}`}
              to="/login"
            >
              <CircleUserRound aria-hidden="true" size={38} strokeWidth={1.5} />
            </Link>
          ))}
      </div>

      {/** LOGO - centred on mobile, left-aligned from lg up */}
      <div className="shrink-0 lg:flex-1 lg:pl-2">
        <div
          className="flex items-center w-fit mx-auto lg:mx-0 cursor-pointer"
          onClick={() => (window.location.href = "/")}
        >
          <div className="h-[57px] w-[57px] lg:h-16 lg:w-16">
            <ImageBlock
              pageKey="logo"
              alt="KAC Logo"
              style={{ width: "100%", height: "100%" }}
              editable={true}
            />
          </div>
          <div
            data-c="club-name"
            className={`flex-col font-sans! uppercase font-bold whitespace-nowrap m-0 transition-colors duration-300 ${
              clear && whiteText ? "text-white" : ""
            }`}
          >
            <p className="text-base! leading-none!">Kiwi</p>
            <p className="text-base! leading-none!">Asian</p>
            <p className="text-base! leading-none!">Club</p>
          </div>
        </div>
      </div>

      <NavSlider
        tabs={tabs}
        routeFor={routeForTab}
        currentPath={location.pathname}
      />

      <div className="hidden lg:flex flex-1 pr-2 justify-end">
        {!loading &&
          (isSignedIn ? (
            <div className="header-profile-menu-shell" ref={profileMenuRef}>
              <button
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="menu"
                className="button header-profile-trigger"
                onClick={() => setIsProfileMenuOpen((current) => !current)}
                type="button"
              >
                {navbarProfileImage ? (
                  <span className="header-profile-avatar block overflow-hidden">
                    <img
                      className="h-full w-full object-cover"
                      src={navbarProfileImage}
                      alt="profile"
                      style={
                        navbarProfileImage === profileImageUrl
                          ? imagePositionStyle(photoPosition)
                          : undefined
                      }
                      onError={handleProfileImageError}
                    />
                  </span>
                ) : (
                  <span className="header-profile-avatar header-profile-avatar-fallback">
                    {user.displayName?.charAt(0).toUpperCase() ?? "K"}
                  </span>
                )}
                <span className="header-profile-menu-icon-shell">
                  <AnimatePresence initial={false} mode="wait">
                    <motion.span
                      key={isProfileMenuOpen ? "chevron" : "hamburger"}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      className="header-profile-menu-icon-frame"
                      exit={{ opacity: 0, rotate: 90, scale: 0.72 }}
                      initial={{ opacity: 0, rotate: -90, scale: 0.72 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                    >
                      {isProfileMenuOpen ? (
                        <ChevronDown
                          aria-hidden="true"
                          className="header-profile-menu-icon"
                        />
                      ) : (
                        <Menu
                          aria-hidden="true"
                          className="header-profile-menu-icon"
                        />
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </button>

              <AnimatePresence>
                {isProfileMenuOpen ? (
                  <motion.div
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="header-profile-menu"
                    exit={{ opacity: 0, scale: 0.98, y: -6 }}
                    initial={{ opacity: 0, scale: 0.98, y: -6 }}
                    role="menu"
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <Link
                      className="header-profile-menu-item"
                      onClick={() => setIsProfileMenuOpen(false)}
                      role="menuitem"
                      to="/profile"
                    >
                      <UserRound aria-hidden="true" className="h-4 w-4" />
                      Profile
                    </Link>

                    {isExpiredMember ? (
                      <Link
                        className="header-profile-menu-item"
                        onClick={() => setIsProfileMenuOpen(false)}
                        role="menuitem"
                        to="/renew"
                      >
                        <RefreshCw aria-hidden="true" className="h-4 w-4" />
                        Renew membership
                      </Link>
                    ) : null}

                    {isAdmin ? (
                      <Link
                        className="header-profile-menu-item"
                        onClick={() => setIsProfileMenuOpen(false)}
                        role="menuitem"
                        to="/admin"
                      >
                        <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                        Admin
                      </Link>
                    ) : null}

                    <button
                      className="header-profile-menu-item"
                      onClick={logout}
                      role="menuitem"
                      type="button"
                    >
                      <LogOut aria-hidden="true" className="h-4 w-4" />
                      Logout
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : (
            <DragonHorns>
              <Link
                to="/login?mode=signup"
                data-c="header-join"
                className="text-decoration-none text-xl text--blue-medium uppercase whitespace-nowrap rounded-full bg-yellow-dark hover:bg-blue-medium hover:text-yellow-dark duration-0.3 transition px-6! xl:px-8! py-2!"
              >
                Join / Sign in
              </Link>
            </DragonHorns>
          ))}
      </div>

      {/** MOBILE ONLY - hamburger toggle */}
      <div className="flex flex-1 justify-end lg:hidden">
        <button
          aria-expanded={isMobileMenuOpen}
          aria-label="Open menu"
          className="header-menu-toggle"
          onClick={() => setIsMobileMenuOpen(true)}
          type="button"
        >
          <Menu aria-hidden="true" size={32} strokeWidth={2.5} />
        </button>
      </div>

      <MobileMenu
        currentPath={location.pathname}
        isAdmin={isAdmin}
        isExpiredMember={isExpiredMember}
        isOpen={isMobileMenuOpen}
        isSignedIn={isSignedIn}
        logout={logout}
        onClose={() => setIsMobileMenuOpen(false)}
        routeFor={routeForTab}
        tabs={tabs}
      />
    </div>
  );
};

const BANNER_PAGES = new Set([
  "/about",
  "/events",
  "/sponsors",
  "/faq",
  "/contact",
]);

export default Header;
