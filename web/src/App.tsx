import { BrowserRouter, Route, Routes } from "react-router";
import { WalletProvider } from "./lib/wallet.tsx";
import { ToastProvider } from "./lib/toast.tsx";
import { Landing } from "./pages/landing/Landing.tsx";
import { AppStart } from "./pages/app/AppStart.tsx";
import { AccountRoute } from "./pages/app/AccountRoute.tsx";
import { Overview } from "./pages/app/Overview.tsx";
import { InboxPage } from "./pages/app/InboxPage.tsx";
import { ActivityPage } from "./pages/app/ActivityPage.tsx";
import { SendersPage } from "./pages/app/SendersPage.tsx";
import { NetworkPage } from "./pages/app/NetworkPage.tsx";
import { SettingsPage } from "./pages/app/SettingsPage.tsx";
import { NotFound } from "./pages/NotFound.tsx";

export function App() {
  return (
    <WalletProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={<AppStart />} />
            <Route path="/app/:who" element={<AccountRoute />}>
              <Route index element={<Overview />} />
              <Route path="inbox" element={<InboxPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="senders" element={<SendersPage />} />
              <Route path="network" element={<NetworkPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </WalletProvider>
  );
}
