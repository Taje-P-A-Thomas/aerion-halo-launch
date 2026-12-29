import type { Metadata } from "next";
import AccountView from "@/components/account/AccountView";
import PageShell from "@/components/account/PageShell";

export const metadata: Metadata = {
  title: "Your account · Aerion Halo",
  description: "Sign in to see and manage your Aerion Halo reservations.",
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <PageShell kicker="Account" title="Your Aerion account">
      <AccountView />
    </PageShell>
  );
}
