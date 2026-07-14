import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { Check, CalendarClock, AlertCircle, Circle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchFollowUps, completeFollowUp } from "@/store/slices/followUpSlice";
import { priorityBadge } from "@/lib/badges";
import { toast } from "sonner";
import type { FollowUp } from "@/types";

export const Route = createFileRoute("/follow-ups")({
  head: () => ({
    meta: [
      { title: "Follow-ups — HCP Connect AI" },
      { name: "description", content: "Track and complete follow-up tasks for your HCPs." },
    ],
  }),
  component: FollowUpsPage,
});

function FollowUpsPage() {
  const dispatch = useAppDispatch();
  const list = useAppSelector((s) => s.followUp.list);

  useEffect(() => {
    dispatch(fetchFollowUps());
  }, [dispatch]);

  const today = new Date().toISOString().slice(0, 10);
  const overdue = list.filter((f) => !f.completed && f.due_date < today);
  const todays = list.filter((f) => !f.completed && f.due_date === today);
  const upcoming = list.filter((f) => !f.completed && f.due_date > today);
  const completed = list.filter((f) => f.completed);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Follow-ups</h1>
        <p className="text-sm text-muted-foreground">
          {list.filter((f) => !f.completed).length} open tasks
        </p>
      </div>

      <Group
        title="Overdue"
        icon={AlertCircle}
        accent="destructive"
        items={overdue}
      />
      <Group title="Today" icon={CalendarClock} accent="warning" items={todays} />
      <Group title="Upcoming" icon={Circle} accent="primary" items={upcoming} />

      {completed.length > 0 && (
        <Group
          title="Completed"
          icon={Check}
          accent="success"
          items={completed}
          completed
        />
      )}
    </div>
  );
}

function Group({
  title,
  icon: Icon,
  accent,
  items,
  completed,
}: {
  title: string;
  icon: typeof Circle;
  accent: "destructive" | "warning" | "primary" | "success";
  items: FollowUp[];
  completed?: boolean;
}) {
  const accentMap = {
    destructive: "text-destructive bg-destructive/10",
    warning: "text-warning bg-warning/15",
    primary: "text-primary bg-primary/10",
    success: "text-success bg-success/15",
  };
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <div className={`flex h-7 w-7 items-center justify-center rounded-md ${accentMap[accent]}`}>
          <Icon className="h-4 w-4" />
        </div>
        <h2 className="text-sm font-semibold uppercase tracking-wide">{title}</h2>
        <span className="text-xs text-muted-foreground">({items.length})</span>
      </div>
      {items.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          Nothing here — you're all caught up.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((f) => (
            <FollowUpCard key={f.id} f={f} completed={completed} />
          ))}
        </div>
      )}
    </section>
  );
}

function FollowUpCard({ f, completed }: { f: FollowUp; completed?: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <Card className={`p-4 ${completed ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{f.hcp_name}</div>
          <div className="text-xs text-muted-foreground">{f.related_product}</div>
        </div>
        <Badge className={priorityBadge(f.priority)}>{f.priority}</Badge>
      </div>
      <p className="mt-3 text-sm">{f.next_action}</p>
      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
        <span>Due {new Date(f.due_date).toLocaleDateString()}</span>
        {!completed && (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await dispatch(completeFollowUp(f.id));
              toast.success("Follow-up completed");
            }}
          >
            <Check className="mr-1.5 h-3.5 w-3.5" /> Complete
          </Button>
        )}
      </div>
    </Card>
  );
}
