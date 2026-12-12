export type MatchablePayment = {
  amount: number;
  created_at: string;
  slip_ref: string | null;
  invoices: {
    unique_amount: number;
    created_at: string;
  } | null;
};

export function calculateMatchScore(r: MatchablePayment): number {
  let s = 0;
  if (r.invoices && Number(r.amount) === Number(r.invoices.unique_amount)) s += 50;
  if (
    r.invoices &&
    Math.abs(+new Date(r.created_at) - +new Date(r.invoices.created_at)) <= 7 * 86_400_000
  ) {
    s += 20;
  }
  if (r.slip_ref) s += 30;
  return s;
}
