"use client";

import { useState, type FormEvent } from "react";
import PixelButton from "@/components/ui/PixelButton";
import PixelInput from "@/components/ui/PixelInput";
import PixelSelect from "@/components/ui/PixelSelect";
import { formatMoney } from "@/lib/format";
import type { Client, Invoice } from "@/types";

export interface InvoiceFormValues {
  clientId: number;
  dueDate: string;
  items: { description: string; quantity: number; price: number }[];
}

// Inputs always hold text, so each row keeps strings
interface ItemRow {
  description: string;
  quantity: string;
  price: string;
}

interface InvoiceFormProps {
  invoice?: Invoice | null;
  clients: Client[];
  saving: boolean;
  error: string;
  onSubmit: (values: InvoiceFormValues) => void;
  onCancel: () => void;
}

export default function InvoiceForm({
  invoice,
  clients,
  saving,
  error,
  onSubmit,
  onCancel,
}: InvoiceFormProps) {
  const [clientId, setClientId] = useState(
    invoice ? String(invoice.clientId) : ""
  );
  const [dueDate, setDueDate] = useState(
    invoice ? invoice.dueDate.slice(0, 10) : ""
  );
  const [rows, setRows] = useState<ItemRow[]>(
    invoice?.items && invoice.items.length > 0
      ? invoice.items.map((item) => ({
          description: item.description,
          quantity: String(item.quantity),
          price: String(Number(item.price)),
        }))
      : [{ description: "", quantity: "1", price: "" }]
  );

  function updateRow(index: number, key: keyof ItemRow, value: string) {
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, [key]: value } : row))
    );
  }

  function addRow() {
    setRows((current) => [
      ...current,
      { description: "", quantity: "1", price: "" },
    ]);
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  // Live total, counted in paise so decimals stay exact
  const totalPaise = rows.reduce((sum, row) => {
    const quantity = Number(row.quantity);
    const price = Number(row.price);
    if (!Number.isFinite(quantity) || !Number.isFinite(price)) return sum;
    return sum + Math.round(price * 100) * quantity;
  }, 0);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      clientId: Number(clientId),
      dueDate,
      items: rows.map((row) => ({
        description: row.description.trim(),
        quantity: Number(row.quantity),
        price: Number(row.price),
      })),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <PixelSelect
          label="Client"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          required
        >
          <option value="">Choose a client</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </PixelSelect>

        <PixelInput
          label="Due date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          required
        />
      </div>

      <div className="flex flex-col gap-3">
        <p className="font-pixel text-[10px] uppercase text-muted">Items</p>

        {rows.map((row, index) => (
          <div
            key={index}
            className="grid grid-cols-[1fr_88px_120px_32px] items-center gap-2"
          >
            <input
              className="pixel-input"
              placeholder="Description"
              aria-label="Description"
              value={row.description}
              onChange={(e) => updateRow(index, "description", e.target.value)}
              required
            />
            <input
              className="pixel-input"
              type="number"
              min="1"
              step="1"
              aria-label="Quantity"
              value={row.quantity}
              onChange={(e) => updateRow(index, "quantity", e.target.value)}
              required
            />
            <input
              className="pixel-input"
              type="number"
              min="0"
              step="0.01"
              placeholder="Price"
              aria-label="Price"
              value={row.price}
              onChange={(e) => updateRow(index, "price", e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => removeRow(index)}
              disabled={rows.length === 1}
              aria-label="Remove item"
              className="font-pixel text-xs text-hot disabled:opacity-30"
            >
              X
            </button>
          </div>
        ))}

        <div>
          <PixelButton type="button" variant="ghost" onClick={addRow}>
            + Add item
          </PixelButton>
        </div>
      </div>

      <div className="flex items-center justify-between border-4 border-line bg-night p-4">
        <p className="font-pixel text-[10px] uppercase text-muted">Total</p>
        <p className="font-pixel text-sm text-neon">
          {formatMoney(totalPaise / 100)}
        </p>
      </div>

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      <div className="flex justify-end gap-3">
        <PixelButton type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </PixelButton>
        <PixelButton type="submit" disabled={saving}>
          {saving ? "Saving..." : invoice ? "Save" : "Create draft"}
        </PixelButton>
      </div>
    </form>
  );
}