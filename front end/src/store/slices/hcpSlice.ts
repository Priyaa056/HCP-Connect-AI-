import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import { hcpService } from "@/services/hcpService";
import type { HCP } from "@/types";

interface HCPState {
  list: HCP[];
  selectedId: number | null;
  loading: boolean;
  error: string | null;
}

const initialState: HCPState = { list: [], selectedId: null, loading: false, error: null };

export const fetchHCPs = createAsyncThunk("hcp/fetch", async () => hcpService.list());

const slice = createSlice({
  name: "hcp",
  initialState,
  reducers: {
    selectHCP(state, action: PayloadAction<number | null>) {
      state.selectedId = action.payload;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchHCPs.pending, (s) => {
      s.loading = true;
      s.error = null;
    });
    b.addCase(fetchHCPs.fulfilled, (s, a) => {
      s.loading = false;
      s.list = a.payload;
    });
    b.addCase(fetchHCPs.rejected, (s, a) => {
      s.loading = false;
      s.error = a.error.message ?? "Failed to load HCPs";
    });
  },
});

export const { selectHCP } = slice.actions;
export const hcpReducer = slice.reducer;
