import "../style/common.css";
import AdminSidebar from "../components/admin/AdminSidebar.tsx";
import AdminDashboard from "../components/admin/AdminDashboard.tsx";
import { AdminRoute } from "../auth/AdminRoute.tsx";
import { useState } from "react";

export type AdminSection =
  | "members"
  | "statistics"
  | "responses"
  | "events"
  | "pricing"
  | "free-members"
  | "digital-card"
  | "images"
  | "colours"
  | "fonts"
  | "clock";

const Admin = () => {
  const [activeSection, setActiveSection] = useState<AdminSection>(() => {
    // Changing the test clock reloads the page; come back to the same section.
    try {
      const back = sessionStorage.getItem("kac-admin-section");
      sessionStorage.removeItem("kac-admin-section");
      if (back === "clock") return back;
    } catch {
      // Storage can be blocked.
    }
    return "members";
  });

  return (
    <AdminRoute>
      <div className="min-h-screen bg-slate-100 px-4 pt-6 pb-40 text-slate-900 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 lg:flex-row">
          <AdminSidebar
            activeSection={activeSection}
            onSectionChange={setActiveSection}
          />
          <AdminDashboard activeSection={activeSection} />
        </div>
      </div>
    </AdminRoute>
  );
};

export default Admin;
