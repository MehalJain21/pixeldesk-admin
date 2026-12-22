import { apiFetch } from "./api";

export type AiTone = "friendly" | "formal" | "firm";

export type AiEmail = {
  subject: string;
  body: string;
};

// Ask AI to write an email for one invoice
export function aiWriteInvoiceEmail(invoiceId: number, tone: AiTone) {
  return apiFetch<AiEmail>(`/ai/invoice-email/${invoiceId}`, {
    method: "POST",
    body: JSON.stringify({ tone }),
  });
}

// Ask AI to summarize one client
export function aiClientSummary(clientId: number) {
  return apiFetch<{ summary: string }>(`/ai/client-summary/${clientId}`);
}

// Ask AI for 3 tips about the dashboard numbers
export function aiInsights() {
  return apiFetch<{ tips: string[] }>(`/ai/insights`);
}