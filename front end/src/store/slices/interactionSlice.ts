import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import { interactionService } from "@/services/interactionService";
import type { Interaction, InteractionDraft, InteractionPreview } from "@/types";

const DRAFT_KEY = "hcp-connect:interaction-draft";

function loadDraft(): InteractionDraft {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as InteractionDraft) : {};
  } catch {
    return {};
  }
}

function saveDraft(d: InteractionDraft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* ignore */
  }
}

interface InteractionState {
  draft: InteractionDraft;
  preview: InteractionPreview | null;
  current: Interaction | null;
  history: Interaction[];
  loading: boolean;
  saving: boolean;
  error: string | null;
}

const initialState: InteractionState = {
  draft: {},
  preview: null,
  current: null,
  history: [],
  loading: false,
  saving: false,
  error: null,
};

export const fetchInteractions = createAsyncThunk("interaction/list", () =>
  interactionService.list(),
);
export const createInteraction = createAsyncThunk(
  "interaction/create",
  async (payload: InteractionDraft) => interactionService.create(payload),
);
export const updateInteraction = createAsyncThunk(
  "interaction/update",
  async ({ id, payload }: { id: number; payload: InteractionDraft }) =>
    interactionService.update(id, payload),
);
export const deleteInteraction = createAsyncThunk("interaction/delete", async (id: number) => {
  await interactionService.remove(id);
  return id;
});
export const confirmPreview = createAsyncThunk(
  "interaction/confirm",
  async (preview: InteractionPreview) => interactionService.confirm(preview),
);

const slice = createSlice({
  name: "interaction",
  initialState: { ...initialState, draft: loadDraft() },
  reducers: {
    updateDraft(state, a: PayloadAction<InteractionDraft>) {
      state.draft = { ...state.draft, ...a.payload };
      saveDraft(state.draft);
    },
    clearDraft(state) {
      state.draft = {};
      saveDraft({});
    },
    setPreview(state, a: PayloadAction<InteractionPreview | null>) {
      state.preview = a.payload;
    },
    updatePreview(state, a: PayloadAction<InteractionPreview>) {
      state.preview = { ...state.preview, ...a.payload };
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchInteractions.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchInteractions.fulfilled, (s, a) => {
      s.loading = false;
      s.history = a.payload;
    });
    b.addCase(fetchInteractions.rejected, (s, a) => {
      s.loading = false;
      s.error = a.error.message ?? "Failed to load";
    });
    b.addCase(createInteraction.pending, (s) => {
      s.saving = true;
    });
    b.addCase(createInteraction.fulfilled, (s, a) => {
      s.saving = false;
      s.current = a.payload;
      s.history = [a.payload, ...s.history];
      s.draft = {};
      saveDraft({});
    });
    b.addCase(createInteraction.rejected, (s, a) => {
      s.saving = false;
      s.error = a.error.message ?? "Failed to save";
    });
    b.addCase(updateInteraction.fulfilled, (s, a) => {
      s.history = s.history.map((i) => (i.id === a.payload.id ? a.payload : i));
    });
    b.addCase(deleteInteraction.fulfilled, (s, a) => {
      s.history = s.history.filter((i) => i.id !== a.payload);
    });
    b.addCase(confirmPreview.fulfilled, (s, a) => {
      s.history = [a.payload, ...s.history];
      s.preview = null;
    });
  },
});

export const { updateDraft, clearDraft, setPreview, updatePreview } = slice.actions;
export const interactionReducer = slice.reducer;
