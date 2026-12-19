import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gamepad2, Lock, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(username, password);
      notify("Signed in successfully");
      navigate("/", { replace: true });
    } catch (err: unknown) {
      notify((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen canvas-grid-light flex items-center justify-center p-4 bg-slate-50 dark:bg-gray-900">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
            <Gamepad2 className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold italic text-indigo-700 dark:text-indigo-400">
            Turbo Gaming Zone
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Sign in with your Shop Owner or Staff credentials
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="owner or staff username"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="rounded-lg bg-slate-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700 p-3 text-[11.5px] text-gray-500 dark:text-gray-400 space-y-1">
          <div className="font-semibold text-gray-700 dark:text-gray-200">Default Owner Login</div>
          <div>
            Username: <code className="font-mono text-indigo-600 dark:text-indigo-400">owner</code>{" "}
            · Password:{" "}
            <code className="font-mono text-indigo-600 dark:text-indigo-400">admin123</code>
          </div>
        </div>
      </div>
    </div>
  );
}
