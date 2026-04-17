import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { KeyRound, Loader2, Pencil, Plus, Power, RefreshCw, ShieldCheck, Trash2, UserCog, Users, X } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";

interface AdminAccount {
  id: string;
  username: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  hotelsCount?: number;
  maxHotels?: number;
  role: string;
  isActive: boolean;
}

interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  hotelId?: string | null;
  isActive: boolean;
  hotel?: { id: string; name: string } | null;
  createdAt: string;
}

interface Hotel {
  id: string;
  name: string;
}

interface AdminFormState {
  fullName: string;
  username: string;
  password: string;
  restaurantUsername: string;
  restaurantPassword: string;
  phone: string;
  email: string;
  maxHotels: number;
  isActive: boolean;
  role: string;
}

interface UserFormState {
  fullName: string;
  username: string;
  password?: string;
  phone: string;
  email: string;
  hotelId: string;
  isActive: boolean;
  role: string;
}

const DEFAULT_USER_FORM: UserFormState = {
  fullName: "",
  username: "",
  password: "",
  phone: "",
  email: "",
  hotelId: "",
  isActive: true,
  role: "hotel_manager",
};

const DEFAULT_FORM: AdminFormState = {
  fullName: "",
  username: "",
  password: "",
  restaurantUsername: "",
  restaurantPassword: "",
  phone: "",
  email: "",
  maxHotels: 1,
  isActive: true,
  role: "admin",
};

function isSuperAdminRole(role?: string) {
  return role === "super_admin" || role === "superadmin";
}

export function SuperAdminPanel() {
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();

  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdminFormState>(DEFAULT_FORM);

  const [activeTab, setActiveTab] = useState<"admins" | "users">("admins");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState<UserFormState>(DEFAULT_USER_FORM);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  const activeAdmins = useMemo(() => admins.filter((a) => a.isActive).length, [admins]);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      navigate("/");
      return;
    }

    if (!isSuperAdminRole(user.role)) {
      navigate(user.role === "admin" ? "/admin" : "/hotel", { replace: true });
      return;
    }

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, navigate]);

  const fetchData = async () => {
    setIsFetching(true);
    setError("");
    try {
      const adminsRes = await api.get("/users/admins");
      setAdmins(adminsRes.data?.data || []);

      const usersRes = await api.get("/users");
      setUsers(usersRes.data?.data || []);

      const hotelsRes = await api.get("/hotels");
      setHotels(hotelsRes.data?.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load Super Admin data");
    } finally {
      setIsFetching(false);
    }
  };

  // --- REGULAR USER MANAGEMENT ---

  const openUserCreate = () => {
    setEditingUserId(null);
    setUserForm(DEFAULT_USER_FORM);
    setShowUserForm(true);
  };

  const openUserEdit = (u: UserProfile) => {
    setEditingUserId(u.id);
    setUserForm({
      fullName: u.fullName || "",
      username: u.username || "",
      password: "",
      phone: u.phone || "",
      email: u.email || "",
      hotelId: u.hotelId || "",
      isActive: u.isActive,
      role: u.role || "hotel_manager",
    });
    setShowUserForm(true);
  };

  const saveUser = async () => {
    if (!userForm.fullName.trim() || !userForm.username.trim()) {
      setError("Name and Username are required.");
      return;
    }
    if (!editingUserId && !userForm.password?.trim()) {
      setError("Password is required for new accounts.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (editingUserId) {
        const res = await api.put(`/users/${editingUserId}`, {
          fullName: userForm.fullName,
          username: userForm.username,
          ...(userForm.password?.trim() ? { password: userForm.password } : {}),
          phone: userForm.phone || null,
          email: userForm.email || null,
          hotelId: userForm.hotelId || null,
          isActive: userForm.isActive,
          role: userForm.role,
        });
        setUsers((prev) => prev.map((u) => (u.id === editingUserId ? res.data.data : u)));
      } else {
        const res = await api.post("/users", {
          fullName: userForm.fullName,
          username: userForm.username,
          password: userForm.password,
          phone: userForm.phone || null,
          email: userForm.email || null,
          hotelId: userForm.hotelId || null,
          isActive: userForm.isActive,
          role: userForm.role,
        });
        setUsers((prev) => [res.data.data, ...prev]);
      }
      setShowUserForm(false);
      setUserForm(DEFAULT_USER_FORM);
      setEditingUserId(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to save user account");
    } finally {
      setSaving(false);
    }
  };

  const toggleUserStatus = async (userProfile: UserProfile) => {
    try {
      const res = await api.put(`/users/${userProfile.id}`, {
        ...userProfile,
        isActive: !userProfile.isActive,
      });
      setUsers((prev) => prev.map((u) => (u.id === userProfile.id ? res.data.data : u)));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to update user status");
    }
  };

  const deleteUserAccount = async (userProfile: UserProfile) => {
    const confirmed = window.confirm(
      `Deactivate user account "${userProfile.username}"?`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/users/${userProfile.id}`);
      setUsers((prev) => prev.map((u) => (u.id === userProfile.id ? { ...u, isActive: false } : u)));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to deactivate user");
    }
  };

  // --- END REGULAR USER MANAGEMENT ---

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setShowForm(true);
  };

  const openEdit = (admin: AdminAccount) => {
    setEditingId(admin.id);
    setForm({
      fullName: admin.fullName || "",
      username: admin.username || "",
      password: "",
      restaurantUsername: "",
      restaurantPassword: "",
      phone: admin.phone || "",
      email: admin.email || "",
      maxHotels: Math.max(1, Number(admin.maxHotels || 1)),
      isActive: admin.isActive,
      role: admin.role || "admin",
    });
    setShowForm(true);
  };

  const saveAdmin = async () => {
    if (!form.fullName.trim() || !form.username.trim()) {
      setError("Admin Name and Username are required.");
      return;
    }
    if (!editingId && !form.password.trim()) {
      setError("Password is required for new admin accounts.");
      return;
    }

    const restaurantUsername = form.restaurantUsername.trim();
    const restaurantPassword = form.restaurantPassword.trim();
    if ((restaurantUsername && !restaurantPassword) || (!restaurantUsername && restaurantPassword)) {
      setError("Restaurant Username and Restaurant Password must both be provided.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      let savedAdminId: string | null = null;
      if (editingId) {
        const res = await api.put(`/users/admins/${editingId}`, {
          fullName: form.fullName,
          username: form.username,
          ...(form.password.trim() ? { password: form.password } : {}),
          phone: form.phone || null,
          email: form.email || null,
          maxHotels: Math.max(1, Number(form.maxHotels || 1)),
          isActive: form.isActive,
          role: form.role,
        });
        setAdmins((prev) => prev.map((a) => (a.id === editingId ? res.data.data : a)));
        savedAdminId = res.data.data.id as string;
      } else {
        const res = await api.post("/users/admins", {
          fullName: form.fullName,
          username: form.username,
          password: form.password,
          phone: form.phone || null,
          email: form.email || null,
          maxHotels: Math.max(1, Number(form.maxHotels || 1)),
          isActive: form.isActive,
          role: form.role,
        });
        savedAdminId = res.data.data.id as string;
        setAdmins((prev) => [res.data.data, ...prev]);
      }

      // Optional: create/update an additional `restaurant_admin` user
      if (savedAdminId && restaurantUsername && restaurantPassword) {
        // Link to the parent admin's first hotel (tenant isolation is hotelId-based).
        const hotelsRes = await api.get("/hotels");
        const hotelsList = (hotelsRes.data?.data || []) as any[];
        const parentHotels = hotelsList.filter(
          (h) => String(h?.adminId || "") === String(savedAdminId) || String(h?.createdBy || "") === String(savedAdminId)
        );
        // PMS boss-mode "all hotels" fetch relies on hotel.adminId (not createdBy),
        // so prefer hotels where adminId matches the parent admin.
        const adminIdHotels = parentHotels.filter((h) => String(h?.adminId || "") === String(savedAdminId));
        const hotelId = (adminIdHotels[0]?.id || parentHotels[0]?.id) as string | undefined;

        if (!hotelId) {
          throw new Error("No hotel found for this admin. Create a hotel first, then add Restaurant Admin credentials.");
        }

        const usersRes = await api.get("/users");
        const allUsers = (usersRes.data?.data || []) as any[];
        const existingRestaurantAdmin = allUsers.find(
          (u) => u?.role === "restaurant_admin" && String(u?.username || "") === String(restaurantUsername)
        );

        const restaurantFullName = `${form.fullName} (Restaurant Admin)`;

        if (existingRestaurantAdmin?.id) {
          await api.put(`/users/${existingRestaurantAdmin.id}`, {
            fullName: restaurantFullName,
            username: restaurantUsername,
            password: restaurantPassword,
            hotelId,
            role: "restaurant_admin",
            phone: form.phone || null,
            email: form.email || null,
            isActive: true,
          });
        } else {
          await api.post("/users", {
            fullName: restaurantFullName,
            username: restaurantUsername,
            password: restaurantPassword,
            hotelId,
            role: "restaurant_admin",
            phone: form.phone || null,
            email: form.email || null,
            isActive: true,
          });
        }
      }

      setShowForm(false);
      setForm(DEFAULT_FORM);
      setEditingId(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to save admin account");
    } finally {
      setSaving(false);
    }
  };

  const toggleAdminStatus = async (admin: AdminAccount) => {
    try {
      const res = await api.patch(`/users/admins/${admin.id}/status`, {
        isActive: !admin.isActive,
      });
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? res.data.data : a)));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to update admin status");
    }
  };

  const resetPassword = async (admin: AdminAccount) => {
    const newPassword = window.prompt(`Enter a new password for ${admin.username}:`);
    if (!newPassword || !newPassword.trim()) return;

    try {
      await api.patch(`/users/admins/${admin.id}/reset-password`, {
        password: newPassword.trim(),
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to reset password");
    }
  };

  const deleteAdmin = async (admin: AdminAccount) => {
    const confirmed = window.confirm(
      `Delete admin account "${admin.username}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      try {
        // Preferred endpoint on newer backends.
        await api.delete(`/users/admins/${admin.id}`);
      } catch (deleteErr: any) {
        // Backward compatibility for deployments that only support legacy delete.
        if (deleteErr?.response?.status === 404) {
          await api.delete(`/users/${admin.id}`);
        } else {
          throw deleteErr;
        }
      }
      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to delete admin account");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C6A75E]" />
      </div>
    );
  }

  if (!user || !isSuperAdminRole(user.role)) {
    return null;
  }

  return (
    <div className="h-full overflow-y-auto" style={{ background: "#FAF7F2" }}>
      <div className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-6">
        <aside className="bg-white border border-[#E5E1DA] rounded-2xl p-3 h-fit">
          <p className="text-xs uppercase tracking-wider text-gray-500 px-2 py-1">Super Admin</p>
          <button
            onClick={() => setActiveTab("admins")}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "admins" ? "bg-[#f8f1e3] text-[#7a5c00]" : "text-gray-700 hover:bg-[#f9f7f3]"
            }`}
          >
            <UserCog className={`w-4 h-4 ${activeTab === "admins" ? "text-[#A8832D]" : "text-gray-400"}`} />
            Admin Management
          </button>
          <button
            onClick={() => setActiveTab("users")}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "users" ? "bg-[#f8f1e3] text-[#7a5c00]" : "text-gray-700 hover:bg-[#f9f7f3]"
            }`}
          >
            <Users className={`w-4 h-4 ${activeTab === "users" ? "text-[#A8832D]" : "text-gray-400"}`} />
            User Management
          </button>
          <button
            onClick={() => navigate('/superadmin/licenses')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-[#f9f7f3]"
          >
            <KeyRound className="w-4 h-4 text-[#A8832D]" />
            License Management
          </button>
        </aside>

        <div className="space-y-6">
        <div className="bg-[#1F2937] rounded-2xl p-5 border border-[#E5E1DA] text-white flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#C6A75E]" />
              <h1 className="text-2xl" style={{ fontFamily: "Times New Roman, serif", color: "#F8EBCB" }}>
                Super Admin Panel
              </h1>
            </div>
            <p className="text-sm mt-1 text-[#D1D5DB]">
              Manage multi-client admin accounts, access status, and password resets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              className="px-3 py-2 rounded-lg text-sm border border-[#C6A75E] text-[#F8EBCB] hover:bg-white/10 transition"
            >
              <span className="inline-flex items-center gap-2"><RefreshCw className="w-4 h-4" /> Refresh</span>
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-lg text-sm bg-[#C6A75E] text-white hover:opacity-90 transition"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl p-4 bg-white border border-[#E5E1DA]">
            <p className="text-xs uppercase tracking-wider text-gray-500">
              {activeTab === "admins" ? "Total Admin Accounts" : "Total Active Users"}
            </p>
            <p className="text-3xl mt-1" style={{ color: "#A8832D", fontFamily: "Times New Roman, serif" }}>
              {activeTab === "admins" ? admins.length : users.filter(u => u.isActive).length}
            </p>
          </div>
          <div className="rounded-xl p-4 bg-white border border-[#E5E1DA]">
            <p className="text-xs uppercase tracking-wider text-gray-500">
              {activeTab === "admins" ? "Active Admins" : "Deactivated Users"}
            </p>
            <p className="text-3xl mt-1" style={{ color: activeTab === "admins" ? "#15803d" : "#b91c1c", fontFamily: "Times New Roman, serif" }}>
              {activeTab === "admins" ? activeAdmins : users.filter(u => !u.isActive).length}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {activeTab === "admins" ? (
          <div className="rounded-2xl overflow-hidden bg-white border border-[#E5E1DA] shadow-sm">
            <div className="px-5 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCog className="w-5 h-5 text-[#A8832D]" />
                <h2 className="font-semibold" style={{ color: "#7a5c00", fontFamily: "Times New Roman, serif" }}>Admin Management</h2>
              </div>
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white"
                style={{ background: "linear-gradient(135deg, #C6A75E, #A8832D)" }}
              >
                <Plus className="w-4 h-4" /> Add Admin
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px]">
                <thead>
                  <tr className="bg-[#f9f7f3] text-left text-xs uppercase tracking-wider text-[#7a5c00]">
                    <th className="px-4 py-3">Admin Name</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Hotels</th>
                    <th className="px-4 py-3">Max Allowed</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isFetching ? (
                    <tr>
                      <td className="px-4 py-6" colSpan={7}>
                        <div className="flex items-center justify-center text-sm text-gray-500 gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" /> Loading admin accounts...
                        </div>
                      </td>
                    </tr>
                  ) : admins.length === 0 ? (
                    <tr>
                      <td className="px-4 py-6 text-sm text-gray-500 text-center" colSpan={7}>
                        No admin accounts found.
                      </td>
                    </tr>
                  ) : (
                    admins.map((admin) => (
                      <tr key={admin.id} className="border-t border-[#EFE8DC]">
                        <td className="px-4 py-3 text-sm text-gray-800">{admin.fullName || "-"}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{admin.username}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{Number(admin.hotelsCount || 0)}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{Math.max(1, Number(admin.maxHotels || 1))}</td>
                        <td className="px-4 py-3 text-sm">
                          <span className="capitalize font-medium text-gray-600">
                            {admin.role === "restaurant_admin" ? "Restaurant Admin" : "Full Admin"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className="px-2 py-1 rounded-full text-xs font-medium"
                            style={{
                              background: admin.isActive ? "#dcfce7" : "#fee2e2",
                              color: admin.isActive ? "#166534" : "#b91c1c",
                            }}
                          >
                            {admin.isActive ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEdit(admin)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E1DA] hover:bg-[#f9f7f3]"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => resetPassword(admin)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E1DA] hover:bg-[#f9f7f3]"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Reset Password
                            </button>
                            <button
                              onClick={() => toggleAdminStatus(admin)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E1DA] hover:bg-[#f9f7f3]"
                            >
                              <Power className="w-3.5 h-3.5" /> {admin.isActive ? "Disable" : "Activate"}
                            </button>
                            <button
                              onClick={() => deleteAdmin(admin)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden bg-white border border-[#E5E1DA] shadow-sm">
            <div className="px-5 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#A8832D]" />
                <h2 className="font-semibold" style={{ color: "#7a5c00", fontFamily: "Times New Roman, serif" }}>User Management</h2>
              </div>
              <button
                onClick={openUserCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white"
                style={{ background: "linear-gradient(135deg, #C6A75E, #A8832D)" }}
              >
                <Plus className="w-4 h-4" /> Add User
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px]">
                <thead>
                  <tr className="bg-[#f9f7f3] text-left text-xs uppercase tracking-wider text-[#7a5c00]">
                    <th className="px-4 py-3">Full Name</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Assigned Hotel</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isFetching ? (
                    <tr>
                      <td className="px-4 py-6" colSpan={7}>
                        <div className="flex items-center justify-center text-sm text-gray-500 gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" /> Loading users...
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td className="px-4 py-6 text-sm text-gray-500 text-center" colSpan={7}>
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="border-t border-[#EFE8DC]">
                        <td className="px-4 py-3 text-sm text-gray-800 font-medium">{u.fullName || "-"}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{u.username}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 capitalize">
                          {u.role.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          {u.hotel?.name || <span className="text-gray-400 italic">None</span>}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {u.phone || u.email || "-"}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className="px-2 py-1 rounded-full text-xs font-medium"
                            style={{
                              background: u.isActive ? "#dcfce7" : "#fee2e2",
                              color: u.isActive ? "#166534" : "#b91c1c",
                            }}
                          >
                            {u.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openUserEdit(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E1DA] hover:bg-[#f9f7f3]"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => toggleUserStatus(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E1DA] hover:bg-[#f9f7f3]"
                            >
                              <Power className="w-3.5 h-3.5" /> {u.isActive ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              onClick={() => deleteUserAccount(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E5E1DA] shadow-xl">
            <div className="px-5 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
              <h3 className="text-lg" style={{ color: "#7a5c00", fontFamily: "Times New Roman, serif" }}>
                {editingId ? `Edit Admin - ${form.fullName || "Admin"}` : "Create Admin Account"}
              </h3>
              <button onClick={() => setShowForm(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-700 mb-1">Admin Name <span className="mandatory-star">*</span></label>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Username <span className="mandatory-star">*</span></label>
                <input
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Password {editingId ? "(optional)" : "*"}</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Restaurant Username (optional)</label>
                <input
                  value={form.restaurantUsername}
                  onChange={(e) => setForm((f) => ({ ...f, restaurantUsername: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Restaurant Password (optional)</label>
                <input
                  type="password"
                  value={form.restaurantPassword}
                  onChange={(e) => setForm((f) => ({ ...f, restaurantPassword: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Max Hotels</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxHotels}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      maxHotels: Math.max(1, Number(e.target.value || 1)),
                    }))
                  }
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Contact Number</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Access Role <span className="mandatory-star">*</span></label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E] bg-white"
                >
                  <option value="admin">Standard Admin (Full Access)</option>
                  <option value="restaurant_admin">Restaurant Admin (Restricted)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  Active account
                </label>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#E5E1DA] flex items-center justify-end gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-[#E5E1DA] text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={saveAdmin}
                disabled={saving}
                className="px-4 py-2 rounded-lg text-white disabled:opacity-70"
                style={{ background: "linear-gradient(135deg, #C6A75E, #A8832D)" }}
              >
                {saving ? "Saving..." : editingId ? "Update Admin" : "Create Admin"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showUserForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E5E1DA] shadow-xl">
            <div className="px-5 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
              <h3 className="text-lg" style={{ color: "#7a5c00", fontFamily: "Times New Roman, serif" }}>
                {editingUserId ? `Edit User - ${userForm.fullName || "User"}` : "Add New User"}
              </h3>
              <button onClick={() => setShowUserForm(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-700 mb-1">Full Name <span className="mandatory-star">*</span></label>
                <input
                  value={userForm.fullName}
                  onChange={(e) => setUserForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Username *</label>
                <input
                  value={userForm.username}
                  onChange={(e) => setUserForm((f) => ({ ...f, username: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Password {editingUserId ? "(optional)" : "*"}</label>
                <input
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Access Role <span className="mandatory-star">*</span></label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E] bg-white"
                >
                  <option value="hotel_manager">Hotel Manager</option>
                  <option value="hotel_user">Front Desk Staff</option>
                  <option value="restaurant_admin">Restaurant Admin</option>
                  <option value="restaurant_staff">Restaurant Staff</option>
                  <option value="admin">Full Admin (All Hotels)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Assigned Hotel</label>
                <select
                  value={userForm.hotelId}
                  onChange={(e) => setUserForm((f) => ({ ...f, hotelId: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E] bg-white"
                >
                  <option value="">No Specific Hotel (Super/Global)</option>
                  {hotels.map((h) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Contact Number</label>
                <input
                  value={userForm.phone}
                  onChange={(e) => setUserForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-[#E5E1DA] px-3 py-2 outline-none focus:border-[#C6A75E]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={userForm.isActive}
                    onChange={(e) => setUserForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  Active account
                </label>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#E5E1DA] flex items-center justify-end gap-2">
              <button
                onClick={() => setShowUserForm(false)}
                className="px-4 py-2 rounded-lg border border-[#E5E1DA] text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={saveUser}
                disabled={saving}
                className="px-4 py-2 rounded-lg text-white disabled:opacity-70"
                style={{ background: "linear-gradient(135deg, #C6A75E, #A8832D)" }}
              >
                {saving ? "Saving..." : editingUserId ? "Update User" : "Create User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
