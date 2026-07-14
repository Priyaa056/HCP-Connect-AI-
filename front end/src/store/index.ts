import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import { authReducer } from "./slices/authSlice";
import { hcpReducer } from "./slices/hcpSlice";
import { interactionReducer } from "./slices/interactionSlice";
import { agentReducer } from "./slices/agentSlice";
import { followUpReducer } from "./slices/followUpSlice";
import { uiReducer } from "./slices/uiSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    hcp: hcpReducer,
    interaction: interactionReducer,
    agent: agentReducer,
    followUp: followUpReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
