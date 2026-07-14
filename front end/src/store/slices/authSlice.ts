import { createSlice } from "@reduxjs/toolkit";

interface AuthState {
  user: { id: string; name: string; email: string; role: string } | null;
}

const initialState: AuthState = {
  user: {
    id: "rep-001",
    name: "Ravi Kapoor",
    email: "ravi.kapoor@pharma.example",
    role: "Field Representative",
  },
};

const slice = createSlice({
  name: "auth",
  initialState,
  reducers: {},
});

export const authReducer = slice.reducer;
