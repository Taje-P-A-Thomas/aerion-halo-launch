// Pure pieces of the optional PayPal (sandbox) deposit, kept apart from the React component so they can be tested.

// The deposit option only exists when a public client ID is set.
export function isPaypalEnabled(clientId: string | undefined) {
  return (clientId || "").trim().length > 0;
}

export function paypalSdkUrl(clientId: string) {
  return `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
}

// The order PayPal creates: one purchase unit in US dollars. PayPal caps descriptions at 127 characters.
export function depositOrder(description: string, amount: number) {
  return {
    intent: "CAPTURE" as const,
    purchase_units: [
      { description: description.slice(0, 127), amount: { currency_code: "USD", value: amount.toFixed(2) } },
    ],
  };
}

// A capture only counts when PayPal says COMPLETED and gives an order id.
export function capturedOrderId(details: unknown): string | null {
  const d = details as { status?: unknown; id?: unknown } | null | undefined;
  return d?.status === "COMPLETED" && typeof d.id === "string" ? d.id : null;
}
