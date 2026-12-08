import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "./slices/auth-slice";
import { officeQrReducer } from "./slices/office-qr-slice";
import { settingsReducer } from "./slices/settings-slice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    officeQr: officeQrReducer,
    settings: settingsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
