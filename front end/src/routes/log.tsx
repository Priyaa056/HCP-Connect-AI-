import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Sparkles,
  ClipboardList,
  Send,
  Loader2,
  Trash2,
  CheckCircle2,
  Pencil,
  AlertTriangle,
  Bot,
  User as UserIcon,
  Wrench,
  Target,
  ShieldAlert,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchHCPs } from "@/store/slices/hcpSlice";
import {
  createInteraction,
  confirmPreview,
  updateDraft,
  clearDraft,
  setPreview,
  updatePreview,
} from "@/store/slices/interactionSlice";
import {
  addUserMessage,
  clearConversation,
  sendAgentMessage,
} from "@/store/slices/agentSlice";
import { PRODUCTS } from "@/mocks/data";
import type {
  InteractionDraft,
  InteractionPreview,
  InteractionType,
  Sentiment,
  EngagementLevel,
  Priority,
} from "@/types";

type Search = { hcp?: number; tab?: "form" | "ai" };

export const Route = createFileRoute("/log")({
  head: () => ({
    meta: [
      { title: "Log Interaction — HCP Connect AI" },
      {
        name: "description",
        content: "Log an HCP interaction using a structured form or the AI assistant.",
      },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    hcp: typeof s.hcp === "number" ? s.hcp : s.hcp ? Number(s.hcp) : undefined,
    tab: s.tab === "ai" || s.tab === "form" ? s.tab : undefined,
  }),
  component: LogPage,
});

const schema = z.object({
  hcp_id: z.number({ message: "Select an HCP" }).int().positive(),
  interaction_date: z.string().min(1, "Required"),
  start_time: z.string().optional(),
  interaction_type: z.enum(["in_person", "phone", "video", "conference", "email", "other"]),
  duration_minutes: z.coerce.number().int().min(1, "Duration required"),
  location: z.string().optional(),
  products_discussed: z.array(z.string()).min(1, "Add at least one product"),
  topics_discussed: z.array(z.string()).default([]),
  hcp_questions: z.string().optional(),
  clinical_insights: z.string().optional(),
  competitor_mentions: z.array(z.string()).default([]),
  samples_provided: z.boolean().default(false),
  sample_quantity: z.coerce.number().int().min(0).optional(),
  promotional_materials: z.array(z.string()).default([]),
  sentiment: z.enum(["positive", "neutral", "negative"]),
  engagement_level: z.enum(["high", "medium", "low"]),
  summary: z.string().min(5, "Add a short summary"),
  next_action: z.string().optional(),
  notes: z.string().optional(),
  follow_up_required: z.boolean().default(false),
  follow_up_date: z.string().optional(),
  follow_up_priority: z.enum(["high", "medium", "low"]).optional(),
});

type FormValues = z.infer<typeof schema>;

const TYPE_OPTIONS: { value: InteractionType; label: string }[] = [
  { value: "in_person", label: "In-person visit" },
  { value: "phone", label: "Phone call" },
  { value: "video", label: "Video meeting" },
  { value: "conference", label: "Conference" },
  { value: "email", label: "Email" },
  { value: "other", label: "Other" },
];

function LogPage() {
  const search = Route.useSearch();
  const dispatch = useAppDispatch();
  const hcps = useAppSelector((s) => s.hcp.list);
  const draft = useAppSelector((s) => s.interaction.draft);
  const saving = useAppSelector((s) => s.interaction.saving);
  const [tab, setTab] = useState<"form" | "ai">(search.tab ?? "form");
  const [reviewOpen, setReviewOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchHCPs());
  }, [dispatch]);

  const selectedHcp = hcps.find((h) => h.id === (search.hcp ?? draft.hcp_id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Log HCP Interaction</h1>
        <p className="text-sm text-muted-foreground">
          Capture a new interaction with a structured form, or describe it to the AI assistant —
          both produce the same normalized record.
        </p>
      </div>

      {selectedHcp && (
        <Card className="flex items-center gap-4 border-primary/30 bg-primary/5 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            {selectedHcp.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold">{selectedHcp.name}</div>
            <div className="text-xs text-muted-foreground">
              {selectedHcp.speciality} · {selectedHcp.hospital}, {selectedHcp.city}
            </div>
          </div>
          <Badge variant="secondary" className="ml-auto">
            Selected HCP
          </Badge>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as "form" | "ai")}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="form" className="gap-2">
            <ClipboardList className="h-4 w-4" /> Structured Form
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-2">
            <Sparkles className="h-4 w-4" /> AI Assistant
          </TabsTrigger>
        </TabsList>

        <TabsContent value="form" className="mt-6">
          <StructuredForm
            initialHcpId={search.hcp ?? draft.hcp_id}
            saving={saving}
            onReview={() => setReviewOpen(true)}
          />
        </TabsContent>

        <TabsContent value="ai" className="mt-6">
          <AIAssistantTab />
        </TabsContent>
      </Tabs>

      <ReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
    </div>
  );
}

/* ---------- Structured Form ---------- */

function StructuredForm({
  initialHcpId,
  saving,
  onReview,
}: {
  initialHcpId?: number;
  saving: boolean;
  onReview: () => void;
}) {
  const dispatch = useAppDispatch();
  const hcps = useAppSelector((s) => s.hcp.list);
  const draft = useAppSelector((s) => s.interaction.draft);

  const defaults: FormValues = useMemo(
    () => ({
      hcp_id: (initialHcpId ?? draft.hcp_id ?? 0) as number,
      interaction_date: draft.interaction_date ?? new Date().toISOString().slice(0, 10),
      start_time: draft.start_time ?? "",
      interaction_type: (draft.interaction_type ?? "in_person") as InteractionType,
      duration_minutes: draft.duration_minutes ?? 15,
      location: draft.location ?? "",
      products_discussed: draft.products_discussed ?? [],
      topics_discussed: draft.topics_discussed ?? [],
      hcp_questions: draft.hcp_questions ?? "",
      clinical_insights: draft.clinical_insights ?? "",
      competitor_mentions: draft.competitor_mentions ?? [],
      samples_provided: draft.samples_provided ?? false,
      sample_quantity: draft.sample_quantity ?? 0,
      promotional_materials: draft.promotional_materials ?? [],
      sentiment: (draft.sentiment ?? "positive") as Sentiment,
      engagement_level: (draft.engagement_level ?? "medium") as EngagementLevel,
      summary: draft.summary ?? "",
      next_action: draft.next_action ?? "",
      notes: draft.notes ?? "",
      follow_up_required: draft.follow_up_required ?? false,
      follow_up_date: draft.follow_up_date ?? "",
      follow_up_priority: (draft.follow_up_priority ?? "medium") as Priority,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: defaults,
  });

  const followUp = watch("follow_up_required");
  const samples = watch("samples_provided");

  const onSaveDraft = handleSubmit(
    (v) => {
      dispatch(updateDraft(v as InteractionDraft));
      toast.success("Draft saved locally");
    },
    () => {
      const values = watch();
      dispatch(updateDraft(values as InteractionDraft));
      toast.success("Draft saved locally");
    },
  );

  const onReviewClick = handleSubmit((v) => {
    const hcp = hcps.find((h) => h.id === v.hcp_id);
    dispatch(updateDraft({ ...v, hcp_name: hcp?.name } as InteractionDraft));
    onReview();
  });

  const onSubmitFinal = handleSubmit(async (v) => {
    const hcp = hcps.find((h) => h.id === v.hcp_id);
    const payload: InteractionDraft = { ...v, hcp_name: hcp?.name, source: "manual" };
    try {
      await dispatch(createInteraction(payload)).unwrap();
      toast.success("Interaction logged");
      reset(defaults);
    } catch {
      toast.error("Failed to save interaction");
    }
  });

  return (
    <form className="space-y-6">
      <Section
        title="A. HCP & meeting details"
        subtitle="Who did you meet, and when?"
      >
        <Grid>
          <Field label="HCP" error={errors.hcp_id?.message} required>
            <Controller
              control={control}
              name="hcp_id"
              render={({ field }) => (
                <select
                  {...field}
                  value={field.value || ""}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Select an HCP…</option>
                  {hcps.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} — {h.speciality}, {h.city}
                    </option>
                  ))}
                </select>
              )}
            />
          </Field>
          <Field label="Interaction date" required error={errors.interaction_date?.message}>
            <Input type="date" {...register("interaction_date")} />
          </Field>
          <Field label="Start time">
            <Input type="time" {...register("start_time")} />
          </Field>
          <Field label="Interaction type" required>
            <select
              {...register("interaction_type")}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Duration (minutes)" required error={errors.duration_minutes?.message}>
            <Input type="number" min={1} {...register("duration_minutes")} />
          </Field>
          <Field label="Location or channel">
            <Input placeholder="e.g. Apollo OPD, Mumbai" {...register("location")} />
          </Field>
        </Grid>
      </Section>

      <Section title="B. Discussion details" subtitle="What was discussed during the meeting?">
        <Grid>
          <Field label="Products discussed" required error={errors.products_discussed?.message}>
            <Controller
              control={control}
              name="products_discussed"
              render={({ field }) => (
                <MultiSelect
                  value={field.value ?? []}
                  onChange={field.onChange}
                  options={PRODUCTS.map((p) => p.name)}
                  placeholder="Select products"
                />
              )}
            />
          </Field>
          <Field label="Topics discussed">
            <Controller
              control={control}
              name="topics_discussed"
              render={({ field }) => (
                <TagInput
                  value={field.value ?? []}
                  onChange={field.onChange}
                  placeholder="Type and press Enter"
                />
              )}
            />
          </Field>
          <Field label="Competitor products mentioned" fullWidth={false}>
            <Controller
              control={control}
              name="competitor_mentions"
              render={({ field }) => (
                <TagInput
                  value={field.value ?? []}
                  onChange={field.onChange}
                  placeholder="e.g. CardioX"
                />
              )}
            />
          </Field>
        </Grid>
        <Grid>
          <Field label="HCP questions or concerns" fullWidth>
            <Textarea rows={3} {...register("hcp_questions")} />
          </Field>
          <Field label="Clinical insights shared" fullWidth>
            <Textarea rows={3} {...register("clinical_insights")} />
          </Field>
        </Grid>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <div className="text-sm font-medium">Samples provided</div>
              <div className="text-xs text-muted-foreground">Physical drug samples handed over</div>
            </div>
            <Controller
              control={control}
              name="samples_provided"
              render={({ field }) => (
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
          </div>
          <Field label="Number of samples">
            <Input type="number" min={0} disabled={!samples} {...register("sample_quantity")} />
          </Field>
          <Field label="Promotional materials">
            <Controller
              control={control}
              name="promotional_materials"
              render={({ field }) => (
                <TagInput
                  value={field.value ?? []}
                  onChange={field.onChange}
                  placeholder="Brochure, reprint…"
                />
              )}
            />
          </Field>
        </div>
      </Section>

      <Section title="C. Outcome" subtitle="Sentiment, engagement, and next steps.">
        <Grid>
          <Field label="HCP sentiment" required>
            <SegmentedControl
              name="sentiment"
              control={control}
              options={[
                { value: "positive", label: "Positive" },
                { value: "neutral", label: "Neutral" },
                { value: "negative", label: "Negative" },
              ]}
            />
          </Field>
          <Field label="Engagement level" required>
            <SegmentedControl
              name="engagement_level"
              control={control}
              options={[
                { value: "high", label: "High" },
                { value: "medium", label: "Medium" },
                { value: "low", label: "Low" },
              ]}
            />
          </Field>
        </Grid>
        <Field label="Summary / meeting outcome" required error={errors.summary?.message} fullWidth>
          <Textarea rows={3} {...register("summary")} placeholder="A one-line meeting summary" />
        </Field>
        <Field label="Representative notes" fullWidth>
          <Textarea rows={3} {...register("notes")} />
        </Field>
        <Field label="Next action" fullWidth>
          <Input {...register("next_action")} placeholder="e.g. Share updated clinical study" />
        </Field>

        <div className="rounded-md border border-border p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Follow-up required?</div>
              <div className="text-xs text-muted-foreground">
                Schedule a task to revisit this HCP
              </div>
            </div>
            <Controller
              control={control}
              name="follow_up_required"
              render={({ field }) => (
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
          </div>
          {followUp && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Follow-up date">
                <Input type="date" {...register("follow_up_date")} />
              </Field>
              <Field label="Priority">
                <SegmentedControl
                  name="follow_up_priority"
                  control={control}
                  options={[
                    { value: "high", label: "High" },
                    { value: "medium", label: "Medium" },
                    { value: "low", label: "Low" },
                  ]}
                />
              </Field>
            </div>
          )}
        </div>
      </Section>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            dispatch(clearDraft());
            reset({
              ...defaults,
              hcp_id: 0 as unknown as number,
              summary: "",
              products_discussed: [],
              topics_discussed: [],
            });
            toast.success("Draft cleared");
          }}
        >
          <Trash2 className="mr-1.5 h-4 w-4" /> Clear
        </Button>
        <Button type="button" variant="outline" onClick={onSaveDraft}>
          Save Draft
        </Button>
        <Button type="button" variant="secondary" onClick={onReviewClick}>
          <Pencil className="mr-1.5 h-4 w-4" /> Review Interaction
        </Button>
        <Button type="button" onClick={onSubmitFinal} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
          )}
          Log Interaction
        </Button>
      </div>
    </form>
  );
}

/* ---------- Form primitives ---------- */

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-4 p-6">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </Card>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

function Field({
  label,
  required,
  error,
  children,
  fullWidth,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div className={fullWidth ? "sm:col-span-2" : ""}>
      <Label className="mb-1.5 flex items-center gap-1 text-xs font-medium">
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {error && (
        <div className="mt-1 flex items-center gap-1 text-xs text-destructive">
          <AlertTriangle className="h-3 w-3" />
          {error}
        </div>
      )}
    </div>
  );
}

function SegmentedControl<T extends string>({
  name,
  control,
  options,
}: {
  name: keyof FormValues;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: any;
  options: { value: T; label: string }[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="inline-flex w-full rounded-md border border-input bg-background p-1">
          {options.map((o) => {
            const active = field.value === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => field.onChange(o.value)}
                className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-primary text-primary-foreground shadow-card"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    />
  );
}

function MultiSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: string[];
  placeholder?: string;
}) {
  const toggle = (opt: string) =>
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt]);
  return (
    <div className="flex flex-wrap gap-1.5 rounded-md border border-input bg-background p-2">
      {options.map((opt) => {
        const active = value.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-secondary"
            }`}
          >
            {opt}
          </button>
        );
      })}
      {value.length === 0 && placeholder && (
        <span className="px-1 text-xs text-muted-foreground">{placeholder}</span>
      )}
    </div>
  );
}

function TagInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const add = () => {
    const t = text.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setText("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-background p-2">
      {value.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
        >
          {t}
          <button
            type="button"
            onClick={() => onChange(value.filter((v) => v !== t))}
            className="text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        placeholder={value.length === 0 ? placeholder : ""}
        className="flex-1 bg-transparent text-sm outline-none"
      />
    </div>
  );
}

/* ---------- Review Dialog ---------- */

function ReviewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const draft = useAppSelector((s) => s.interaction.draft);
  const saving = useAppSelector((s) => s.interaction.saving);

  const submit = async () => {
    try {
      await dispatch(createInteraction(draft)).unwrap();
      toast.success("Interaction logged");
      onClose();
    } catch {
      toast.error("Failed to save");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review interaction</DialogTitle>
          <DialogDescription>
            Confirm the details before saving. You can go back and edit if anything looks off.
          </DialogDescription>
        </DialogHeader>
        <PreviewGrid data={draft} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Continue editing
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Confirm & Log
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreviewGrid({ data }: { data: InteractionPreview }) {
  const rows: [string, React.ReactNode][] = [
    ["HCP", data.hcp_name ?? `#${data.hcp_id ?? "—"}`],
    ["Date", data.interaction_date ?? "—"],
    ["Type", data.interaction_type?.replace("_", " ") ?? "—"],
    ["Duration", data.duration_minutes ? `${data.duration_minutes} min` : "—"],
    ["Products", (data.products_discussed ?? []).join(", ") || "—"],
    ["Topics", (data.topics_discussed ?? []).join(", ") || "—"],
    ["Competitors", (data.competitor_mentions ?? []).join(", ") || "—"],
    ["Samples", data.samples_provided ? `Yes (${data.sample_quantity ?? 0})` : "No"],
    ["Sentiment", data.sentiment ?? "—"],
    ["Engagement", data.engagement_level ?? "—"],
    ["Summary", data.summary ?? "—"],
    ["Next action", data.next_action ?? "—"],
    [
      "Follow-up",
      data.follow_up_required
        ? `${data.follow_up_date ?? "—"} · ${data.follow_up_priority ?? "—"}`
        : "None",
    ],
  ];
  return (
    <div className="divide-y divide-border rounded-md border border-border">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-3 gap-3 p-3 text-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {k}
          </div>
          <div className="col-span-2 capitalize">{v}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------- AI Assistant Tab ---------- */

const SUGGESTIONS = [
  "I met Dr. Mehta today to discuss CardioMax.",
  "Log a positive visit and schedule a follow-up next Tuesday.",
  "Show me my recent interactions with Dr. Rao.",
  "Change the follow-up date for my latest interaction.",
];

function AIAssistantTab() {
  const dispatch = useAppDispatch();
  const { messages, loading, error, sessionId, intent, tool, requiresConfirmation } =
    useAppSelector((s) => s.agent);
  const preview = useAppSelector((s) => s.interaction.preview);
  const saving = useAppSelector((s) => s.interaction.saving);
  const [text, setText] = useState("");

  // sync latest preview into interaction slice
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.preview);
  useEffect(() => {
    if (lastAssistant?.preview) dispatch(setPreview(lastAssistant.preview));
  }, [lastAssistant?.id, dispatch, lastAssistant?.preview]);

  const send = async (msg?: string) => {
    const content = (msg ?? text).trim();
    if (!content) return;
    dispatch(addUserMessage(content));
    setText("");
    try {
      await dispatch(sendAgentMessage({ message: content, session_id: sessionId, hcp_id: null })).unwrap();
    } catch {
      toast.error("AI assistant is unavailable");
    }
  };

  const confirm = async () => {
    if (!preview) return;
    try {
      await dispatch(confirmPreview(preview)).unwrap();
      toast.success("Interaction confirmed and logged");
    } catch {
      toast.error("Failed to confirm interaction");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      {/* Chat */}
      <Card className="flex h-[640px] flex-col lg:col-span-3">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-ai/15 text-ai">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">HCP Connect Assistant</div>
              <div className="text-[11px] text-muted-foreground">
                Session {sessionId.slice(-6)}
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => dispatch(clearConversation())}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Clear
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-ai/15 text-ai"
                }`}
              >
                {m.role === "user" ? (
                  <UserIcon className="h-4 w-4" />
                ) : (
                  <Bot className="h-4 w-4" />
                )}
              </div>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.role === "assistant" && (m.intent || m.tool_used) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                    {m.intent && (
                      <Badge variant="secondary" className="gap-1">
                        <Target className="h-3 w-3" /> {m.intent}
                      </Badge>
                    )}
                    {m.tool_used && (
                      <Badge variant="secondary" className="gap-1">
                        <Wrench className="h-3 w-3" /> {m.tool_used}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ai/15 text-ai">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  Thinking
                  <span className="inline-flex gap-0.5">
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current" />
                  </span>
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-border p-4">
          {messages.length <= 1 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              placeholder="Describe your interaction… e.g. 'Met Dr. Mehta today about CardioMax, positive, follow up next week'"
              className="min-h-[52px] flex-1 resize-none"
            />
            <Button onClick={() => send()} disabled={loading || !text.trim()} className="h-11">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </Card>

      {/* AI Extraction panel */}
      <div className="space-y-4 lg:col-span-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-ai" />
            <h3 className="text-sm font-semibold">Agent activity</h3>
          </div>
          <div className="space-y-2 text-xs">
            <ActivityRow label="Detected intent" value={intent ?? "—"} icon={Target} />
            <ActivityRow label="Tool selected" value={tool ?? "—"} icon={Wrench} />
            <ActivityRow
              label="Confirmation"
              value={requiresConfirmation ? "Awaiting user" : "Not required"}
              icon={ShieldAlert}
            />
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Extracted interaction</h3>
              <Badge className="border-transparent bg-ai/15 text-ai">AI Generated</Badge>
            </div>
          </div>
          {!preview ? (
            <p className="text-xs text-muted-foreground">
              Describe an interaction in the chat and the AI will extract structured fields here for
              you to review.
            </p>
          ) : (
            <EditablePreview />
          )}
          <div className="mt-3 flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-2 text-[11px] text-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-warning" />
            AI-generated content must be reviewed before saving.
          </div>
          {preview && (
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => dispatch(setPreview(null))}>
                Continue Editing
              </Button>
              <Button size="sm" onClick={confirm} disabled={saving}>
                {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />}
                Confirm and Log
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function ActivityRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Sparkles;
}) {
  return (
    <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function EditablePreview() {
  const dispatch = useAppDispatch();
  const preview = useAppSelector((s) => s.interaction.preview);
  if (!preview) return null;

  const requiredFields: (keyof InteractionPreview)[] = [
    "hcp_id",
    "interaction_date",
    "interaction_type",
    "duration_minutes",
    "products_discussed",
    "sentiment",
    "summary",
  ];

  const set = (patch: InteractionPreview) => dispatch(updatePreview(patch));

  const missing = (key: keyof InteractionPreview) => {
    const v = preview[key];
    return v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
  };

  return (
    <div className="space-y-2">
      {[
        { k: "hcp_name", label: "HCP" },
        { k: "interaction_date", label: "Date", type: "date" },
        { k: "interaction_type", label: "Type" },
        { k: "duration_minutes", label: "Duration (min)", type: "number" },
        { k: "products_discussed", label: "Products", array: true },
        { k: "topics_discussed", label: "Topics", array: true },
        { k: "sentiment", label: "Sentiment" },
        { k: "engagement_level", label: "Engagement" },
        { k: "summary", label: "Summary" },
        { k: "next_action", label: "Next action" },
        { k: "follow_up_date", label: "Follow-up date", type: "date" },
        { k: "follow_up_priority", label: "Priority" },
      ].map((f) => {
        const key = f.k as keyof InteractionPreview;
        const val = preview[key];
        const isMissing = requiredFields.includes(key) && missing(key);
        return (
          <div key={f.k} className="grid grid-cols-3 items-center gap-2 text-xs">
            <label className="flex items-center gap-1 text-muted-foreground">
              {f.label}
              {isMissing && (
                <span title="Missing" className="text-destructive">
                  •
                </span>
              )}
            </label>
            <input
              type={f.type ?? "text"}
              value={
                f.array
                  ? ((val as string[]) ?? []).join(", ")
                  : val === undefined || val === null
                    ? ""
                    : String(val)
              }
              onChange={(e) => {
                const v: unknown = f.array
                  ? e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : f.type === "number"
                    ? Number(e.target.value)
                    : e.target.value;
                set({ [key]: v } as InteractionPreview);
              }}
              className={`col-span-2 rounded-md border px-2 py-1 outline-none focus:ring-2 focus:ring-primary/20 ${
                isMissing
                  ? "border-destructive/40 bg-destructive/5"
                  : "border-input bg-background"
              }`}
            />
          </div>
        );
      })}
    </div>
  );
}
