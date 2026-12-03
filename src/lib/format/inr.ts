const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Format whole-rupee integer amounts using the Indian numbering system. */
export function formatInrFromPaise(amountPaise: number): string {
  return inrFormatter.format(Math.round(amountPaise / 100));
}
