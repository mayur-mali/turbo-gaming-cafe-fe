import { useEffect, useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, Layers, ChevronDown, ChevronRight, Pencil, X } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { useToast } from "../../components/Toast";
import { Card, PageHeader } from "../../components/UiPrimitives";

interface Resource {
  id: number;
  name: string;
  game_type_id: number;
  game_type_name: string;
  base_rate_per_hr: number;
  sort_order: number;
  status: string;
}

interface GameType {
  id: number;
  name: string;
}

export default function ResourcesPage() {
  const { notify } = useToast();
  const [resources, setResources] = useState<Resource[]>([]);
  const [gameTypes, setGameTypes] = useState<GameType[]>([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [gameTypeId, setGameTypeId] = useState<number>(0);
  const [bulkPrefix, setBulkPrefix] = useState("PC");
  const [bulkCount, setBulkCount] = useState("5");
  const [bulkGameTypeId, setBulkGameTypeId] = useState<number>(0);
  const [editRes, setEditRes] = useState<{ id: number; name: string; game_type_id: number } | null>(
    null
  );

  const load = async () => {
    const [resList, gtList] = await Promise.all([
      apiFetch<Resource[]>("/api/shop-setup/resources"),
      apiFetch<GameType[]>("/api/shop-setup/rate-card"),
    ]);
    setResources(resList);
    setGameTypes(gtList);
    if (gtList.length) {
      setGameTypeId((prev) => prev || gtList[0].id);
      setBulkGameTypeId((prev) => prev || gtList[0].id);
    }
  };

  useEffect(() => {
    load().catch((e) => notify(e.message, "error"));
  }, []);

  const addOne = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !gameTypeId) return;
    await apiFetch("/api/shop-setup/resources", {
      method: "POST",
      body: JSON.stringify({ name: name.trim(), game_type_id: gameTypeId }),
    });
    setName("");
    setManualOpen(false);
    notify("Resource added");
    load();
  };

  const addBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkPrefix.trim() || !bulkGameTypeId) return;
    await apiFetch("/api/shop-setup/resources/bulk", {
      method: "POST",
      body: JSON.stringify({
        prefix: bulkPrefix.trim(),
        game_type_id: bulkGameTypeId,
        count: Number(bulkCount),
      }),
    });
    notify(`Added ${bulkCount} resources`);
    load();
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= resources.length) return;
    const copy = [...resources];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setResources(copy);
    await apiFetch("/api/shop-setup/resources/reorder", {
      method: "PUT",
      body: JSON.stringify({ orderedIds: copy.map((r) => r.id) }),
    });
    notify("Floor order updated");
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/shop-setup/resources/${id}`, { method: "DELETE" });
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    notify("Resource deleted");
    load();
  };

  const bulkDelete = async () => {
    for (const id of selectedIds) {
      await apiFetch(`/api/shop-setup/resources/${id}`, { method: "DELETE" });
    }
    setSelectedIds([]);
    notify("Selected resources deleted");
    load();
  };

  const allSelected = resources.length > 0 && selectedIds.length === resources.length;

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="Manage Resources"
        subtitle="Add stations individually or in bulk, and arrange your floor order."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Add your whole floor at once" subtitle="Bulk create numbered stations">
          <form onSubmit={addBulk} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Prefix (e.g., PC)"
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              />
              <input
                type="number"
                min="1"
                max="50"
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
                className="w-20 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              />
            </div>
            <select
              value={bulkGameTypeId}
              onChange={(e) => setBulkGameTypeId(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
            >
              {gameTypes.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium"
            >
              <Layers className="w-3.5 h-3.5" /> Bulk Create
            </button>
          </form>
        </Card>

        {/* Collapsible Manual Setup Accordion */}
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <button
            type="button"
            onClick={() => setManualOpen((o) => !o)}
            className="w-full flex items-center justify-between text-[13px] font-semibold"
          >
            <span>Add New Resource (Manual Setup)</span>
            {manualOpen ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </button>
          {manualOpen && (
            <form onSubmit={addOne} className="space-y-3 mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
              <input
                type="text"
                placeholder="Resource Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              />
              <select
                value={gameTypeId}
                onChange={(e) => setGameTypeId(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
              >
                {gameTypes.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Resource
                </button>
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-[12.5px]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <Card
        title={`All Resources (${resources.length})`}
        actions={
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) =>
                  setSelectedIds(e.target.checked ? resources.map((r) => r.id) : [])
                }
              />
              Select all
            </label>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={bulkDelete}
                className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11.5px] font-medium"
              >
                Delete ({selectedIds.length})
              </button>
            )}
          </div>
        }
      >
        <div className="divide-y divide-gray-100 dark:divide-gray-700/60">
          {resources.map((r, idx) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(r.id)}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id)
                    )
                  }
                />
                <div>
                  <div className="font-medium text-[13px]">{r.name}</div>
                  <div className="text-[11.5px] text-gray-500">
                    {r.game_type_name} · ₹{Number(r.base_rate_per_hr).toFixed(2)}/hr
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  {r.status}
                </span>
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 rounded-md border border-gray-200 dark:border-gray-700 disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === resources.length - 1}
                  className="p-1 rounded-md border border-gray-200 dark:border-gray-700 disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Edit Resource"
                  onClick={() =>
                    setEditRes({ id: r.id, name: r.name, game_type_id: r.game_type_id })
                  }
                  className="px-2 py-1 rounded-md border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-[11.5px] font-medium inline-flex items-center gap-1 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(r.id)}
                  className="p-1 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {editRes && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch(`/api/shop-setup/resources/${editRes.id}`, {
                method: "PUT",
                body: JSON.stringify({
                  name: editRes.name,
                  game_type_id: editRes.game_type_id,
                }),
              });
              setEditRes(null);
              notify("Resource updated");
              load();
            }}
            className="w-full max-w-sm rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Edit Resource</h3>
              <button type="button" onClick={() => setEditRes(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-500 mb-1">Resource Name *</label>
                <input
                  type="text"
                  required
                  value={editRes.name}
                  onChange={(e) => setEditRes({ ...editRes, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-gray-500 mb-1">Game Type *</label>
                <select
                  value={editRes.game_type_id}
                  onChange={(e) =>
                    setEditRes({ ...editRes, game_type_id: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-[13px]"
                >
                  {gameTypes.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditRes(null)}
                className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Update Resource
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
