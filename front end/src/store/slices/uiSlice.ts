import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

interface UIState {
  sidebarCollapsed: boolean;
}

const initialState: UIState = { sidebarCollapsed: false };

const slice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed(state, a: PayloadAction<boolean>) {
      state.sidebarCollapsed = a.payload;
    },
  },
});

export const { toggleSidebar, setSidebarCollapsed } = slice.actions;
export const uiReducer = slice.reducer;
