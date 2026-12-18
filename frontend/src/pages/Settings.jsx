import { useEffect, useState } from "react";
import { getCompanySettings, saveCompanySettings } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, Save } from "lucide-react";
import { toast } from "sonner";
import ChangePasswordCard from "@/components/ChangePasswordCard";

export default function Settings() {
  const [form, setForm] = useState({
    name: "",
    address: "",
    gstin: "",
    phone: "",
    email: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getCompanySettings()
      .then((d) =>
        setForm({
          name: d.name || "",
          address: d.address || "",
          gstin: d.gstin || "",
          phone: d.phone || "",
          email: d.email || "",
        })
      )
      .catch(() => toast.error("Could not load settings"))
      .finally(() => setLoading(false));
  }, []);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Company name is required");
    try {
      setSaving(true);
      await saveCompanySettings(form);
      toast.success("Company details saved");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="font-heading text-2xl font-semibold text-slate-900">Company Settings</h2>
        <p className="text-sm text-slate-500 mt-1">
          These details appear on the Tax Invoice PDF header and in WhatsApp / Email reminders.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5"
        data-testid="company-settings-form"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-heading font-semibold text-slate-900">Business Profile</div>
            <div className="text-xs text-slate-500">Used on invoices & reminders</div>
          </div>
        </div>

        <div>
          <Label htmlFor="s-name">Company Name *</Label>
          <Input
            id="s-name"
            data-testid="settings-name-input"
            value={form.name}
            onChange={set("name")}
            placeholder="JJ Industries"
            disabled={loading}
            required
          />
        </div>

        <div>
          <Label htmlFor="s-address">Address</Label>
          <Textarea
            id="s-address"
            data-testid="settings-address-input"
            rows={3}
            value={form.address}
            onChange={set("address")}
            placeholder="Plot / Street, City, State, PIN"
            disabled={loading}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="s-gstin">GSTIN</Label>
            <Input
              id="s-gstin"
              data-testid="settings-gstin-input"
              value={form.gstin}
              onChange={set("gstin")}
              placeholder="27XXXXX0000X1Z5"
              disabled={loading}
            />
          </div>
          <div>
            <Label htmlFor="s-phone">Phone</Label>
            <Input
              id="s-phone"
              data-testid="settings-phone-input"
              value={form.phone}
              onChange={set("phone")}
              placeholder="+91 98xxx xxxxx"
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="s-email">Email</Label>
          <Input
            id="s-email"
            data-testid="settings-email-input"
            type="email"
            value={form.email}
            onChange={set("email")}
            placeholder="sales@jjindustries.in"
            disabled={loading}
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={saving || loading}
            data-testid="settings-save-btn"
            className="bg-slate-900 hover:bg-slate-800 text-white"
          >
            <Save className="w-4 h-4 mr-1.5" /> {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>

      <ChangePasswordCard />
    </div>
  );
}
