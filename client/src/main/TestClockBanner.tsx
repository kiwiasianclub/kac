import { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "../auth/useAuth.ts";
import { stopTestClock } from "../api/clockApi";
import {
  formatSiteTime,
  onTestClockChange,
  siteNow,
  testClockOn,
} from "../util/siteClock";

// Shown on every page while the test clock is on, so it cannot be forgotten.
// Everyone sees it, since the whole site is running on the pretend time.
const TestClockBanner = () => {
  const on = useSyncExternalStore(onTestClockChange, testClockOn);
  const { role } = useAuth();
  const [, tick] = useState(0);

  useEffect(() => {
    if (!on) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(timer);
  }, [on]);

  if (!on) return null;

  return (
    <div
      role="status"
      className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-blue-medium px-4 py-2 text-center text-sm font-bold text-white"
    >
      <span>
        Test clock on: the site thinks it is {formatSiteTime(siteNow())}
      </span>
      {role === "admin" && (
        <button
          type="button"
          className="w-auto! cursor-pointer rounded-full bg-yellow-dark! px-3 py-0.5 text-blue-medium"
          onClick={() => {
            void stopTestClock().then(() => window.location.reload());
          }}
        >
          Turn off
        </button>
      )}
    </div>
  );
};

export default TestClockBanner;
