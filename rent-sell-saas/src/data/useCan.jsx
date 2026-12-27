import { useAuth } from "../context/AuthContext";
import { useStored } from "./store";
import { initialStaff } from "./sampleData";
import { hasPermission, standardStaffPermissions } from "../utils/permissions";

// can("sales", "create"). Read live, so the owner's change applies without a new login.
export function useCan() {
  const { user } = useAuth();
  const [staff] = useStored("staff", initialStaff);
  const member = staff.find((s) => s.id === user?.staffId);
  // Server staff carry the permissions the server gave them
  const permissions = user?.server ? user.permissions ?? {} : member?.permissions ?? standardStaffPermissions();

  return (module, action = "view") => hasPermission(user && { ...user, permissions }, module, action);
}