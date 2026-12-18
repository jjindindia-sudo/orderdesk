import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import { createClient, updateClient } from "@/lib/api";
import { toast } from "sonner";

export default function AddClientDialog({
  onCreated,
  triggerVariant = "default",
  triggerLabel = "Add Client",
  client = null,
  open: openProp,
  onOpenChange,
}) {
  const isEdit = !!client;
  const isControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? openProp : internalOpen;
  const setOpen = (v) => {
    if (isControlled) onOpenChange?.(v);
    else setInternalOpen(v);
  };
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contact_person: "",
    phone: "",
    email: "",
    address: "",
  });

  const reset = () =>
    setForm({ name: "", contact_person: "", phone: "", email: "", address: "" });

  // Prefill on open for edit mode
  useEffect(() => {
    if (open && isEdit && client) {
      setForm({
        name: client.name || "",
        contact_person: client.contact_person || "",
        phone: client.phone || "",
        email: client.email || "",
        address: client.address || "",
      });
    } else if (open && !isEdit) {
      reset();
    }
  }, [open, isEdit, client]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Client name is required");
      return;
    }
    try {
      setSubmitting(true);
      const saved = isEdit
        ? await updateClient(client.id, form)
        : await createClient(form);
      toast.success(isEdit ? "Client updated" : "Client added");
      if (!isEdit) reset();
      setOpen(false);
      onCreated?.(saved);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to save client");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!isEdit && (
        <DialogTrigger asChild>
          <Button
            data-testid="open-add-client-dialog"
            variant={triggerVariant === "outline" ? "outline" : "default"}
            className={
              triggerVariant === "outline"
                ? "border-slate-200 hover:bg-slate-50"
                : "bg-slate-900 hover:bg-slate-800 text-white"
            }
          >
            <Plus className="w-4 h-4 mr-1.5" /> {triggerLabel}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-lg" data-testid="add-client-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading">{isEdit ? "Edit Client" : "Add New Client"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update party details. Name changes reflect on existing orders."
              : "Create a new party. They will be available in the order form."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="c-name">Client Name *</Label>
            <Input
              id="c-name"
              data-testid="client-name-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Acme Traders Pvt Ltd"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="c-contact">Contact Person</Label>
              <Input
                id="c-contact"
                data-testid="client-contact-input"
                value={form.contact_person}
                onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                placeholder="Ravi Kumar"
              />
            </div>
            <div>
              <Label htmlFor="c-phone">Phone</Label>
              <Input
                id="c-phone"
                data-testid="client-phone-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98xxx xxxxx"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="c-email">Email</Label>
            <Input
              id="c-email"
              data-testid="client-email-input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="orders@acme.in"
            />
          </div>
          <div>
            <Label htmlFor="c-address">Address</Label>
            <Textarea
              id="c-address"
              data-testid="client-address-input"
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Plot 12, MIDC, Pune"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              data-testid="cancel-client-btn"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              data-testid="submit-client-btn"
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              {submitting ? "Saving..." : isEdit ? "Update Client" : "Save Client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
