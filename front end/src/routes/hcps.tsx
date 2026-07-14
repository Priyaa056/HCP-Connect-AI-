import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, MapPin, Hospital, Filter, MessageSquarePlus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchHCPs, selectHCP } from "@/store/slices/hcpSlice";
import { fetchInteractions } from "@/store/slices/interactionSlice";
import { engagementBadge, sentimentBadge } from "@/lib/badges";
import type { HCP } from "@/types";

export const Route = createFileRoute("/hcps")({
  head: () => ({
    meta: [
      { title: "HCP Directory — HCP Connect AI" },
      { name: "description", content: "Search and manage healthcare professional records." },
    ],
  }),
  component: HCPsPage,
});

function HCPsPage() {
  const dispatch = useAppDispatch();
  const { list, selectedId } = useAppSelector((s) => s.hcp);
  const interactions = useAppSelector((s) => s.interaction.history);
  const [q, setQ] = useState("");
  const [spec, setSpec] = useState("");
  const [city, setCity] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    dispatch(fetchHCPs());
    dispatch(fetchInteractions());
  }, [dispatch]);

  const specialities = useMemo(() => Array.from(new Set(list.map((h) => h.speciality))), [list]);
  const cities = useMemo(() => Array.from(new Set(list.map((h) => h.city))), [list]);

  const filtered = list.filter((h) => {
    if (q && !`${h.name} ${h.hospital}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (spec && h.speciality !== spec) return false;
    if (city && h.city !== city) return false;
    if (status && h.engagement_status !== status) return false;
    return true;
  });

  const selected = list.find((h) => h.id === selectedId) ?? null;
  const selectedInteractions = selected
    ? interactions.filter((i) => i.hcp_id === selected.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">HCP Directory</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} of {list.length} healthcare professionals
          </p>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or hospital…"
              className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <Filter className="h-4 w-4 text-muted-foreground" />
          <SelectField value={spec} onChange={setSpec} placeholder="Speciality" options={specialities} />
          <SelectField value={city} onChange={setCity} placeholder="City" options={cities} />
          <SelectField
            value={status}
            onChange={setStatus}
            placeholder="Engagement"
            options={["High", "Medium", "Low", "New"]}
          />
          {(q || spec || city || status) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ("");
                setSpec("");
                setCity("");
                setStatus("");
              }}
            >
              <X className="mr-1 h-3 w-3" /> Clear
            </Button>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((hcp) => (
          <HCPCard key={hcp.id} hcp={hcp} onOpen={() => dispatch(selectHCP(hcp.id))} />
        ))}
        {filtered.length === 0 && (
          <Card className="col-span-full p-10 text-center text-sm text-muted-foreground">
            No HCPs match the current filters.
          </Card>
        )}
      </div>

      <Sheet open={!!selected} onOpenChange={(open) => !open && dispatch(selectHCP(null))}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>
                  {selected.speciality} · {selected.hospital}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-6 px-4 pb-6">
                <section className="grid grid-cols-2 gap-3 text-sm">
                  <InfoItem label="City" value={selected.city} />
                  <InfoItem label="Engagement" value={selected.engagement_status} />
                  <InfoItem label="Email" value={selected.email ?? "—"} />
                  <InfoItem label="Phone" value={selected.phone ?? "—"} />
                  <InfoItem label="Last interaction" value={selected.last_interaction_date ?? "—"} />
                  <InfoItem label="Next follow-up" value={selected.next_follow_up_date ?? "—"} />
                </section>

                <section>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Products of interest
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {(selected.products_of_interest ?? []).map((p) => (
                      <Badge key={p} variant="secondary">
                        {p}
                      </Badge>
                    ))}
                    {(selected.products_of_interest ?? []).length === 0 && (
                      <span className="text-xs text-muted-foreground">None recorded</span>
                    )}
                  </div>
                </section>

                <section>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Interaction timeline
                  </h4>
                  <ol className="space-y-3">
                    {selectedInteractions.map((i) => (
                      <li
                        key={i.id}
                        className="rounded-md border border-border p-3 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{i.interaction_date}</span>
                          <Badge className={sentimentBadge(i.sentiment)}>{i.sentiment}</Badge>
                        </div>
                        <div className="mt-1 text-xs capitalize text-muted-foreground">
                          {i.interaction_type.replace("_", " ")} · {i.duration_minutes} min ·{" "}
                          {i.products_discussed.join(", ")}
                        </div>
                        <p className="mt-2 text-sm text-foreground">{i.summary}</p>
                      </li>
                    ))}
                    {selectedInteractions.length === 0 && (
                      <li className="text-sm text-muted-foreground">No interactions yet.</li>
                    )}
                  </ol>
                </section>

                <Link
                  to="/log"
                  search={{ hcp: selected.id } as never}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-card hover:bg-primary/90"
                  onClick={() => dispatch(selectHCP(null))}
                >
                  <MessageSquarePlus className="h-4 w-4" /> Log New Interaction
                </Link>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function SelectField({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function HCPCard({ hcp, onOpen }: { hcp: HCP; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group flex h-full flex-col rounded-lg border border-border bg-card p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elevated"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-base font-semibold group-hover:text-primary">{hcp.name}</div>
          <div className="text-xs text-muted-foreground">{hcp.speciality}</div>
        </div>
        <Badge className={engagementBadge(hcp.engagement_status)}>{hcp.engagement_status}</Badge>
      </div>
      <div className="mt-4 space-y-1.5 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Hospital className="h-3.5 w-3.5" /> {hcp.hospital}
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5" /> {hcp.city}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
        <div>
          <div className="text-muted-foreground">Last interaction</div>
          <div className="font-medium text-foreground">{hcp.last_interaction_date ?? "—"}</div>
        </div>
        <div className="text-right">
          <div className="text-muted-foreground">Next follow-up</div>
          <div className="font-medium text-foreground">{hcp.next_follow_up_date ?? "—"}</div>
        </div>
      </div>
    </button>
  );
}
