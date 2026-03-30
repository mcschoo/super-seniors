import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { api } from "../lib/api";

interface LoginScreenProps {
  role: "student" | "teacher";
  onLogin: (payload: { id: string; username: string; role: "STUDENT" | "TEACHER"; name: string }) => void;
}

export function LoginScreen({ role, onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const data = await api<{ user: { id: string; username: string; role: "STUDENT" | "TEACHER"; name: string }; token: string }>(
        "/api/auth/login",
        { method: "POST", body: JSON.stringify({ username, password }) },
      );
      if ((role === "student" && data.user.role !== "STUDENT") || (role === "teacher" && data.user.role !== "TEACHER")) {
        throw new Error(`Please sign in with a ${role} account.`);
      }
      localStorage.setItem("token", data.token);
      localStorage.setItem("userId", data.user.id);
      localStorage.setItem("userRole", data.user.role);
      onLogin(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4" />

      <div className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">
            {role === "student" ? "Student access" : "Teacher access"}
          </p>
          <h1
            className="text-slate-900 tracking-tight mb-10"
            style={{ fontSize: "2.25rem", fontWeight: 600, lineHeight: 1.1 }}
          >
            Sign in to<br />continue.
          </h1>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                className="w-full px-4 py-3 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full px-4 py-3 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-lg font-semibold text-white flex items-center justify-center gap-2 transition-colors bg-slate-900 hover:bg-slate-700 disabled:bg-slate-400 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-xs text-slate-400 text-center">Use seeded credentials from deploy notebook</p>
        </div>
      </div>
    </div>
  );
}
