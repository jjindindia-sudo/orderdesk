import { useEffect, useState, useCallback } from "react";
import { deleteClient, listClients } from "@/lib/api";
import AddClientDialog from "@/components/AddClientDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Trash2, Pencil, Mail, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [editClient, setEditClient] = useState(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await listClients();
      setClients(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = clients.filter((c) => {
    if (!q.trim()) return true;
    const n = q.toLowerCase();
    return (
      c.name.toLowerCase().includes(n) ||
      (c.contact_person || "").toLowerCase().includes(n) ||
      (c.email || "").toLowerCase().includes(n)
    );
  });

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete client "${c.name}"?`)) return;
    try {
      await deleteClient(c.id);
      toast.success("Client deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to delete");
    }
  };

  const renderClients = () => {
    if (loading) {
      return <div className="text-center text-slate-500 py-10">Loading...</div>;
    }
    if (filtered.length === 0) {
      return (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl py-16 text-center" data-testid="clients-empty">
          <p className="text-slate-600 font-medium">No clients yet</p>
          <p className="text-sm text-slate-500 mt-1">Add your first client to start creating orders.</p>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((c) => (
          <div
            key={c.id}
            data-testid={`client-card-${c.id}`}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-heading font-semibold text-slate-900 truncate">{c.name}</div>
                {c.contact_person && (
                  <div className="text-xs text-slate-500 mt-0.5">{c.contact_person}</div>
                )}
              </div>
              <div className="flex items-center shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditClient(c);
                    setEditOpen(true);
                  }}
                  data-testid={`edit-client-btn-${c.id}`}
                  className="h-8 w-8 p-0 text-slate-400 hover:text-indigo-600"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(c)}
                  data-testid={`delete-client-btn-${c.id}`}
                  className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-slate-600">
              {c.phone && (
                <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> {c.phone}</div>
              )}
              {c.email && (
                <div className="flex items-center gap-2 truncate"><Mail className="w-3.5 h-3.5 text-slate-400" /> {c.email}</div>
              )}
              {c.address && (
                <div className="flex items-start gap-2"><MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5" /> <span className="line-clamp-2">{c.address}</span></div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-slate-900">Clients / Parties</h2>
          <p className="text-sm text-slate-500 mt-1">Add new clients and manage your party master.</p>
        </div>
        <AddClientDialog onCreated={load} />
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input
          data-testid="clients-search"
          placeholder="Search clients..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>

      {renderClients()}

      <AddClientDialog
        client={editClient}
        open={editOpen}
        onOpenChange={setEditOpen}
        onCreated={load}
      />
    </div>
  );
}
