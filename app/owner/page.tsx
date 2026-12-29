import type { Metadata } from "next";
import OwnerView from "@/components/owner/OwnerView";
import PageShell from "@/components/account/PageShell";

export const metadata: Metadata = {
  title: "Owner view · Aerion Halo",
  description: "The Aerion team's launch dashboard: stock, reservations, deposits and the waitlist.",
  robots: { index: false },
};

export default function OwnerPage() {
  return (
    <PageShell kicker="Owner view" title="Launch dashboard">
      <OwnerView />
    </PageShell>
  );
}
