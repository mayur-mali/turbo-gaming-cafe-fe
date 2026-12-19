import { useEffect, useState } from "react";
import { UserPlus, Trash2, LogIn, LogOut } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader } from "../../components/UiPrimitives";

interface StaffMember {
  id: number;
  name: string;
  username: string;
  role: string;
  permissions_json: string[];
  active: boolean;
}

interface AttendanceRecord {
  id: number;
  staff_id: number;
  staff_name: string;
  role: string;
  check_in: string;
  check_out: string | null;
  note: string;
}

const ALL_PERMS = [
  "Manage Rate Card",
  "Manage Resources",
  "Manage Snacks",
  "Tax & GST",
  "Shop Details",
  "System Usage",
  "Daily Revenue",
  "Monthly Revenue",
  "Customer Data",
  "Snacks Sales",
  "Activity Timeline",
  "Manage Loyalty",
  "Membership Plans",
  "Expense Tracker",
  "PC Lock",
  "Dashboard Revenue",
  "Bookings",
  "Tournaments",
  "Customer Live View",
  "AI Assistance",
  "Reset Button",
  "Edit Timer",
  "App Updates",
  "Smart Plug Integration",
  "TV Lock",
];

export default function StaffPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<"logins" | "attendance">("logins");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("Staff");
  const [perms, setPerms] = useState<string[]>(["Manage Snacks", "Daily Revenue"]);

  const load = async () => {
    const data = await apiFetch<{ staff: StaffMember[]; attendance: AttendanceRecord[] }>(
      "/api/shop-setup/staff"
    );
    setStaff(data.staff);
    setAttendance(data.attendance);
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, []);

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return;
    if (password.length < 4) {
      notify("Password must be at least 4 characters", "error");
      return;
    }
    if (password !== confirmPassword) {
      notify("Passwords do not match", "error");
      return;
    }
    try {
      await apiFetch("/api/shop-setup/staff", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          password,
          role,
          permissions_json: perms,
        }),
      });
      setName("");
      setUsername("");
      setPassword("");
      setConfirmPassword("");
      notify("Staff login created");
      load();
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    }
  };

  const toggleActive = async (s: StaffMember) => {
    try {
      await apiFetch(`/api/shop-setup/staff/${s.id}`, {
        method: "PUT",
        body: JSON.stringify({ active: !s.active }),
      });
      notify(s.active ? "Staff deactivated" : "Staff activated");
      load();
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    }
  };

  const markAttendance = async (id: number, action: "check_in" | "check_out") => {
    await apiFetch(`/api/shop-setup/staff/${id}/attendance`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    notify(action === "check_in" ? "Checked in" : "Checked out");
    load();
  };

  const removeStaff = async (id: number) => {
    await apiFetch(`/api/shop-setup/staff/${id}`, { method: "DELETE" });
    notify("Staff removed");
    load();
  };

  const allSelected = perms.length === ALL_PERMS.length;

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="Manage Staff"
        subtitle="Manage staff logins, 25 granular permissions, and shift attendance."
        actions={
          <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1">
            {(["logins", "attendance"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-md text-[12px] font-medium capitalize ${
                  tab === t
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                {t === "logins" ? "Staff logins" : "Attendance"}
              </button>
            ))}
          </div>
        }
      />

      {tab === "logins" ? (
        <>
          <Card title="Add staff">
            <form onSubmit={addStaff} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Staff Name *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
                <input
                  type="text"
                  placeholder="Username *"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                >
                  <option value="Staff">Staff</option>
                  <option value="Manager">Manager</option>
                  <option value="Cashier">Cashier</option>
                </select>
                <input
                  type="password"
                  required
                  placeholder="Password *"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
                <input
                  type="password"
                  required
                  placeholder="Confirm Password *"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-gray-500">
                    Permissions · {perms.length} of {ALL_PERMS.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPerms(allSelected ? [] : [...ALL_PERMS])}
                    className="text-[12px] text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {allSelected ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                  {ALL_PERMS.map((p) => (
                    <label key={p} className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={perms.includes(p)}
                        onChange={(e) =>
                          setPerms((prev) =>
                            e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)
                          )
                        }
                      />
                      <span className="truncate">{p}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium"
              >
                <UserPlus className="w-3.5 h-3.5" /> Create login
              </button>
            </form>
          </Card>

          <Card title={`Staff List (${staff.length})`}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left text-[12px] text-gray-500 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-2">Staff</th>
                    <th className="py-2">Role</th>
                    <th className="py-2">Permissions</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {staff.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-[11.5px] text-gray-500">@{s.username}</div>
                      </td>
                      <td className="py-2.5">{s.role}</td>
                      <td className="py-2.5">
                        <span className="text-[12px] text-gray-500">
                          {(s.permissions_json || []).length} permissions
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleActive(s)}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            s.active !== false
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-gray-200 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                          }`}
                        >
                          {s.active !== false ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => markAttendance(s.id, "check_in")}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11.5px]"
                        >
                          <LogIn className="w-3 h-3" /> In
                        </button>
                        <button
                          type="button"
                          onClick={() => markAttendance(s.id, "check_out")}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11.5px]"
                        >
                          <LogOut className="w-3 h-3" /> Out
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStaff(s.id)}
                          className="p-1 text-rose-600"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <Card title="Recent Shift Attendance">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[12px] text-gray-500 border-b border-gray-200 dark:border-gray-700">
                  <th className="py-2">Staff</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Check In</th>
                  <th className="py-2">Check Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 font-medium">{a.staff_name}</td>
                    <td className="py-2.5">{a.role}</td>
                    <td className="py-2.5 text-[12px]">{new Date(a.check_in).toLocaleString()}</td>
                    <td className="py-2.5 text-[12px]">
                      {a.check_out ? (
                        new Date(a.check_out).toLocaleString()
                      ) : (
                        <span className="text-emerald-600 font-medium">On Shift</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
