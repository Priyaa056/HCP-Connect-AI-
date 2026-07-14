import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Users,
  Activity,
  CalendarClock,
  Smile,
  MessageSquarePlus,
  TrendingUp,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchInteractions } from "@/store/slices/interactionSlice";
import { fetchFollowUps } from "@/store/slices/followUpSlice";
import { fetchHCPs } from "@/store/slices/hcpSlice";
import { DASHBOARD } from "@/mocks/data";
import { sentimentBadge } from "@/lib/badges";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — HCP Connect AI" },
      { name: "description", content: "Overview of HCP engagement, interactions, and follow-ups." },
    ],
  }),
  component: DashboardPage,
});

function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  accent,
}: {
  label: string;
  value: string | number;
  icon: typeof Users;
  hint?: string;
  accent: "primary" | "teal" | "ai" | "success";
}) {
  const accentMap = {
    primary: "bg-primary/10 text-primary",
    teal: "bg-teal/15 text-teal-foreground",
    ai: "bg-ai/10 text-ai",
    success: "bg-success/15 text-success",
  } as const;
  return (
    <Card className="flex items-start gap-4 p-5">
      <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${accentMap[accent]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </div>
    </Card>
  );
}

function DashboardPage() {
  const dispatch = useAppDispatch();
  const interactions = useAppSelector((s) => s.interaction.history);
  const followUps = useAppSelector((s) => s.followUp.list);
  const hcps = useAppSelector((s) => s.hcp.list);

  useEffect(() => {
    dispatch(fetchInteractions());
    dispatch(fetchFollowUps());
    dispatch(fetchHCPs());
  }, [dispatch]);

  const totalHcps = hcps.length || DASHBOARD.total_hcps;
  const monthly = interactions.length || DASHBOARD.interactions_this_month;
  const pending = followUps.filter((f) => !f.completed).length || DASHBOARD.pending_follow_ups;
  const positive = interactions.length
    ? Math.round((interactions.filter((i) => i.sentiment === "positive").length / interactions.length) * 100)
    : DASHBOARD.positive_engagement_rate;

  const recent = interactions.slice(0, 5);
  const upcoming = [...followUps]
    .filter((f) => !f.completed)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back — here's your engagement snapshot.
          </p>
        </div>
        <Link
          to="/log"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-card hover:bg-primary/90"
        >
          <MessageSquarePlus className="h-4 w-4" /> Log Interaction
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total HCPs" value={totalHcps} icon={Users} accent="primary" />
        <StatCard
          label="Interactions This Month"
          value={monthly}
          icon={Activity}
          accent="teal"
          hint="vs. last month +12%"
        />
        <StatCard
          label="Pending Follow-ups"
          value={pending}
          icon={CalendarClock}
          accent="ai"
          hint={`${followUps.filter((f) => f.priority === "high" && !f.completed).length} high priority`}
        />
        <StatCard
          label="Positive Engagement"
          value={`${positive}%`}
          icon={Smile}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Interaction trend</h2>
              <p className="text-xs text-muted-foreground">Interactions logged over the last 7 days</p>
            </div>
            <Badge variant="secondary" className="gap-1 text-xs">
              <TrendingUp className="h-3 w-3" /> Weekly
            </Badge>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer>
              <LineChart data={DASHBOARD.trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={12} />
                <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="interactions"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  dot={{ fill: "var(--color-primary)", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Upcoming follow-ups</h2>
            <Link to="/follow-ups" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          <ul className="space-y-3">
            {upcoming.length === 0 && (
              <li className="text-sm text-muted-foreground">No follow-ups scheduled.</li>
            )}
            {upcoming.map((f) => (
              <li key={f.id} className="flex items-start gap-3 rounded-md border border-border p-3">
                <div
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    f.priority === "high"
                      ? "bg-destructive"
                      : f.priority === "medium"
                        ? "bg-warning"
                        : "bg-muted-foreground"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{f.hcp_name}</div>
                  <div className="truncate text-xs text-muted-foreground">{f.next_action}</div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    Due {new Date(f.due_date).toLocaleDateString()} · {f.related_product}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent interactions</h2>
          <Link to="/history" className="text-xs text-primary hover:underline">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 pr-4 font-medium">HCP</th>
                <th className="pb-2 pr-4 font-medium">Date</th>
                <th className="pb-2 pr-4 font-medium">Type</th>
                <th className="pb-2 pr-4 font-medium">Product</th>
                <th className="pb-2 pr-4 font-medium">Sentiment</th>
                <th className="pb-2 pr-4 font-medium">Follow-up</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((i) => (
                <tr key={i.id} className="border-b border-border/60 last:border-0">
                  <td className="py-3 pr-4 font-medium">{i.hcp_name}</td>
                  <td className="py-3 pr-4 text-muted-foreground">{i.interaction_date}</td>
                  <td className="py-3 pr-4 capitalize text-muted-foreground">
                    {i.interaction_type.replace("_", " ")}
                  </td>
                  <td className="py-3 pr-4">{i.products_discussed.join(", ")}</td>
                  <td className="py-3 pr-4">
                    <Badge className={sentimentBadge(i.sentiment)}>{i.sentiment}</Badge>
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground">
                    {i.follow_up_date ?? "—"}
                  </td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-muted-foreground">
                    No interactions logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
