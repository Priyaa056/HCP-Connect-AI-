import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Eye, Pencil, Trash2, Search, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  fetchInteractions,
  updateInteraction,
  deleteInteraction,
} from "@/store/slices/interactionSlice";
import { sentimentBadge } from "@/lib/badges";
import { toast } from "sonner";
import type { Interaction } from "@/types";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Interaction History — HCP Connect AI" },
      { name: "description", content: "Search, review, and edit past HCP interactions." },
    ],
  }),
  component: HistoryPage,
});

const PAGE_SIZE = 10;

function HistoryPage() {
  const dispatch = useAppDispatch();
  const { history, loading } = useAppSelector((s) => s.interaction);
  const [q, setQ] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState<"date_desc" | "date_asc">("date_desc");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Interaction | null>(null);
  const [editing, setEditing] = useState<Interaction | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    dispatch(fetchInteractions());
  }, [dispatch]);

  const filtered = useMemo(() => {
    let out = history.filter((i) => {
      if (q && !`${i.hcp_name} ${i.summary} ${i.products_discussed.join(" ")}`.toLowerCase().includes(q.toLowerCase()))
        return false;
      if (sentiment && i.sentiment !== sentiment) return false;
      if (type && i.interaction_type !== type) return false;
      return true;
    });
    out = [...out].sort((a, b) =>
      sort === "date_desc"
        ? b.interaction_date.localeCompare(a.interaction_date)
        : a.interaction_date.localeCompare(b.interaction_date),
    );
    return out;
  }, [history, q, sentiment, type, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Interaction History</h1>
        <p className="text-sm text-muted-foreground">
          Every logged interaction with search, filters, and editing.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search HCPs, products, summary…"
              className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <select
            value={sentiment}
            onChange={(e) => setSentiment(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All sentiments</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All types</option>
            <option value="in_person">In-person</option>
            <option value="phone">Phone</option>
            <option value="video">Video</option>
            <option value="conference">Conference</option>
            <option value="email">Email</option>
            <option value="other">Other</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "date_desc" | "date_asc")}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="p-3 font-medium">HCP</th>
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Type</th>
                <th className="p-3 font-medium">Product</th>
                <th className="p-3 font-medium">Sentiment</th>
                <th className="p-3 font-medium">Follow-up</th>
                <th className="p-3 font-medium">Status</th>
                <th className="p-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-muted-foreground">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              )}
              {!loading && paged.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-muted-foreground">
                    No interactions found.
                  </td>
                </tr>
              )}
              {paged.map((i) => (
                <tr key={i.id} className="border-t border-border">
                  <td className="p-3">
                    <div className="font-medium">{i.hcp_name}</div>
                    <div className="text-xs text-muted-foreground">{i.summary.slice(0, 40)}…</div>
                  </td>
                  <td className="p-3 text-muted-foreground">{i.interaction_date}</td>
                  <td className="p-3 capitalize text-muted-foreground">
                    {i.interaction_type.replace("_", " ")}
                  </td>
                  <td className="p-3">{i.products_discussed.join(", ")}</td>
                  <td className="p-3">
                    <Badge className={sentimentBadge(i.sentiment)}>{i.sentiment}</Badge>
                  </td>
                  <td className="p-3 text-muted-foreground">{i.follow_up_date ?? "—"}</td>
                  <td className="p-3">
                    <Badge variant="secondary" className="capitalize">
                      {i.source === "ai" ? "AI" : "Manual"}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setViewing(i)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setEditing(i)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingId(i.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border p-3 text-xs text-muted-foreground">
          <div>
            Page {page} of {totalPages} · {filtered.length} results
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* View */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle>{viewing.hcp_name}</DialogTitle>
                <DialogDescription>
                  {viewing.interaction_date} · {viewing.interaction_type.replace("_", " ")}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm">
                <p>{viewing.summary}</p>
                <div className="text-xs text-muted-foreground">
                  Products: {viewing.products_discussed.join(", ")}
                </div>
                <div className="text-xs text-muted-foreground">
                  Topics: {viewing.topics_discussed.join(", ") || "—"}
                </div>
                <div className="text-xs text-muted-foreground">
                  Next action: {viewing.next_action ?? "—"}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit */}
      <EditDialog interaction={editing} onClose={() => setEditing(null)} />

      {/* Delete */}
      <AlertDialog open={deletingId !== null} onOpenChange={(o) => !o && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this interaction?</AlertDialogTitle>
            <AlertDialogDescription>
              This can't be undone. The record will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (deletingId !== null) {
                  await dispatch(deleteInteraction(deletingId));
                  toast.success("Interaction deleted");
                  setDeletingId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditDialog({
  interaction,
  onClose,
}: {
  interaction: Interaction | null;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [summary, setSummary] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  useEffect(() => {
    if (interaction) {
      setSummary(interaction.summary);
      setNextAction(interaction.next_action ?? "");
      setFollowUpDate(interaction.follow_up_date ?? "");
    }
  }, [interaction]);

  if (!interaction) return null;

  return (
    <Dialog open={!!interaction} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit interaction</DialogTitle>
          <DialogDescription>{interaction.hcp_name} · {interaction.interaction_date}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 block text-xs">Summary</Label>
            <Textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div>
            <Label className="mb-1.5 block text-xs">Next action</Label>
            <Input value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
          </div>
          <div>
            <Label className="mb-1.5 block text-xs">Follow-up date</Label>
            <Input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              await dispatch(
                updateInteraction({
                  id: interaction.id,
                  payload: { summary, next_action: nextAction, follow_up_date: followUpDate },
                }),
              );
              toast.success("Interaction updated");
              onClose();
            }}
          >
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
