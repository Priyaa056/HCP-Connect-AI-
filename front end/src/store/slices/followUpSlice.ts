import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { followUpService } from "@/services/followUpService";
import type { FollowUp } from "@/types";

interface FollowUpState {
  list: FollowUp[];
  loading: boolean;
  error: string | null;
}

const initialState: FollowUpState = { list: [], loading: false, error: null };

export const fetchFollowUps = createAsyncThunk("followUp/list", () => followUpService.list());
export const completeFollowUp = createAsyncThunk("followUp/complete", (id: number) =>
  followUpService.complete(id),
);

const slice = createSlice({
  name: "followUp",
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchFollowUps.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchFollowUps.fulfilled, (s, a) => {
      s.loading = false;
      s.list = a.payload;
    });
    b.addCase(fetchFollowUps.rejected, (s, a) => {
      s.loading = false;
      s.error = a.error.message ?? "Failed";
    });
    b.addCase(completeFollowUp.fulfilled, (s, a) => {
      s.list = s.list.map((f) => (f.id === a.payload.id ? a.payload : f));
    });
  },
});

export const followUpReducer = slice.reducer;
