import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Boxes, LogIn } from "lucide-react";

function formatApiErrorDetail(detail) {
  if (detail == null) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user && user !== null) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setSubmitting(true);
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        formatApiErrorDetail(err.response?.data?.detail) ||
          "Login failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-11 h-11 rounded-lg bg-slate-900 flex items-center justify-center">
            <Boxes className="w-6 h-6 text-white" strokeWidth={2} />
          </div>
          <div>
            <div className="font-heading font-bold text-slate-900 text-lg leading-tight">OrderDesk</div>
            <div className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Sales OS</div>
          </div>
        </div>

        <form
          onSubmit={submit}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
          data-testid="login-form"
        >
          <div>
            <h1 className="font-heading text-lg font-semibold text-slate-900">Sign in</h1>
            <p className="text-xs text-slate-500 mt-0.5">Use your team account to continue.</p>
          </div>

          {error && (
            <div
              className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
              data-testid="login-error"
            >
              {error}
            </div>
          )}

          <div>
            <Label htmlFor="l-email">Email</Label>
            <Input
              id="l-email"
              type="email"
              data-testid="login-email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@jjindustries.in"
              autoComplete="username"
              required
            />
          </div>
          <div>
            <Label htmlFor="l-password">Password</Label>
            <Input
              id="l-password"
              type="password"
              data-testid="login-password-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            data-testid="login-submit-btn"
            className="w-full bg-slate-900 hover:bg-slate-800 text-white"
          >
            <LogIn className="w-4 h-4 mr-1.5" /> {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-4">
          Shared team login · Contact your administrator for access
        </p>
      </div>
    </div>
  );
}
