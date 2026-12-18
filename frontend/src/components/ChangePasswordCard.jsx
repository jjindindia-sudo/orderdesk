import { useState } from "react";
import { changePassword } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

export default function ChangePasswordCard() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.next.length < 6) return toast.error("New password must be at least 6 characters");
    if (form.next !== form.confirm) return toast.error("New passwords do not match");
    try {
      setSaving(true);
      await changePassword({ current_password: form.current, new_password: form.next });
      toast.success("Password changed");
      setForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to change password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5"
      data-testid="change-password-form"
    >
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
          <KeyRound className="w-5 h-5 text-amber-700" />
        </div>
        <div>
          <div className="font-heading font-semibold text-slate-900">Change Password</div>
          <div className="text-xs text-slate-500">Update the shared team login password</div>
        </div>
      </div>

      <div>
        <Label htmlFor="cp-current">Current Password</Label>
        <Input
          id="cp-current"
          type="password"
          data-testid="current-password-input"
          value={form.current}
          onChange={set("current")}
          autoComplete="current-password"
          required
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="cp-next">New Password</Label>
          <Input
            id="cp-next"
            type="password"
            data-testid="new-password-input"
            value={form.next}
            onChange={set("next")}
            autoComplete="new-password"
            required
          />
        </div>
        <div>
          <Label htmlFor="cp-confirm">Confirm New Password</Label>
          <Input
            id="cp-confirm"
            type="password"
            data-testid="confirm-password-input"
            value={form.confirm}
            onChange={set("confirm")}
            autoComplete="new-password"
            required
          />
        </div>
      </div>

      <Button
        type="submit"
        disabled={saving}
        data-testid="change-password-btn"
        className="bg-slate-900 hover:bg-slate-800 text-white"
      >
        {saving ? "Updating..." : "Update Password"}
      </Button>
    </form>
  );
}
