import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth.ts";

// Shown on every page, for a member who left out their student ID or UPI at
// sign-up, until they add it.
const MissingDetailsBanner = () => {
  const { hasAccount, user } = useAuth();
  const missing = user?.missingDetails;

  if (!hasAccount || !missing || (!missing.studentId && !missing.upi)) {
    return null;
  }

  const ask =
    missing.studentId && missing.upi
      ? "Student ID, and UPI eg. jdoe123"
      : missing.studentId
        ? "Student ID."
        : "UPI eg. jdoe123";

  return (
    <div
      role="status"
      className="w-full bg-red-600 px-4 py-2 text-center text-sm font-bold text-white"
    >
      To keep our membership records accurate, please add your {ask}{" "}
      <Link to="/profile" className="underline underline-offset-2">
        Click here
      </Link>
    </div>
  );
};

export default MissingDetailsBanner;
