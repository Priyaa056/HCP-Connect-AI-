import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import { agentService } from "@/services/agentService";
import type { AgentRequest, ChatMessage } from "@/types";

interface AgentState {
  sessionId: string;
  messages: ChatMessage[];
  intent: string | null;
  tool: string | null;
  requiresConfirmation: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AgentState = {
  sessionId: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  messages: [
    {
      id: "m0",
      role: "assistant",
      content:
        "Tell me about your interaction with the healthcare professional. You can include the HCP, products discussed, questions, sentiment, samples, and required follow-up.",
      timestamp: new Date().toISOString(),
    },
  ],
  intent: null,
  tool: null,
  requiresConfirmation: false,
  loading: false,
  error: null,
};

export const sendAgentMessage = createAsyncThunk(
  "agent/send",
  async (req: AgentRequest) => agentService.chat(req),
);

const slice = createSlice({
  name: "agent",
  initialState,
  reducers: {
    addUserMessage(state, a: PayloadAction<string>) {
      state.messages.push({
        id: `u-${Date.now()}`,
        role: "user",
        content: a.payload,
        timestamp: new Date().toISOString(),
      });
    },
    clearConversation(state) {
      state.messages = initialState.messages;
      state.intent = null;
      state.tool = null;
      state.requiresConfirmation = false;
      state.sessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    },
  },
  extraReducers: (b) => {
    b.addCase(sendAgentMessage.pending, (s) => {
      s.loading = true;
      s.error = null;
    });
    b.addCase(sendAgentMessage.fulfilled, (s, a) => {
      s.loading = false;
      s.intent = a.payload.intent ?? null;
      s.tool = a.payload.tool_used ?? null;
      s.requiresConfirmation = a.payload.requires_confirmation ?? false;
      s.messages.push({
        id: `a-${Date.now()}`,
        role: "assistant",
        content: a.payload.message,
        timestamp: new Date().toISOString(),
        preview: a.payload.interaction_preview,
        intent: a.payload.intent,
        tool_used: a.payload.tool_used,
        requires_confirmation: a.payload.requires_confirmation,
      });
    });
    b.addCase(sendAgentMessage.rejected, (s, a) => {
      s.loading = false;
      s.error = a.error.message ?? "AI assistant is unavailable.";
    });
  },
});

export const { addUserMessage, clearConversation } = slice.actions;
export const agentReducer = slice.reducer;
