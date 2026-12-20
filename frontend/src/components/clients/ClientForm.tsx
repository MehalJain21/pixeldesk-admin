"use client";

import { useState, type FormEvent } from "react";
import PixelButton from "@/components/ui/PixelButton";
import PixelInput from "@/components/ui/PixelInput";
import PixelSelect from "@/components/ui/PixelSelect";
import type { Client, ClientStatus } from "@/types";

export interface ClientFormValues {
  name: string;
  email: string;
  phone: string;
  company: string;
  address: string;
  status: ClientStatus;
}

interface ClientFormProps {
  client?: Client | null;
  saving: boolean;
  error: string;
  onSubmit: (values: ClientFormValues) => void;
  onCancel: () => void;
}

export default function ClientForm({
  client,
  saving,
  error,
  onSubmit,
  onCancel,
}: ClientFormProps) {
  const [values, setValues] = useState<ClientFormValues>({
    name: client?.name ?? "",
    email: client?.email ?? "",
    phone: client?.phone ?? "",
    company: client?.company ?? "",
    address: client?.address ?? "",
    status: client?.status ?? "LEAD",
  });

  function update<K extends keyof ClientFormValues>(
    key: K,
    value: ClientFormValues[K]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      company: values.company.trim(),
      address: values.address.trim(),
      status: values.status,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <PixelInput
        label="Name"
        value={values.name}
        onChange={(e) => update("name", e.target.value)}
        required
      />
      <PixelInput
        label="Email"
        type="email"
        value={values.email}
        onChange={(e) => update("email", e.target.value)}
        required
      />
      <PixelInput
        label="Phone"
        value={values.phone}
        onChange={(e) => update("phone", e.target.value)}
      />
      <PixelInput
        label="Company"
        value={values.company}
        onChange={(e) => update("company", e.target.value)}
      />
      <PixelInput
        label="Address"
        value={values.address}
        onChange={(e) => update("address", e.target.value)}
      />
      <PixelSelect
        label="Status"
        value={values.status}
        onChange={(e) => update("status", e.target.value as ClientStatus)}
      >
        <option value="LEAD">Lead</option>
        <option value="ACTIVE">Active</option>
        <option value="INACTIVE">Inactive</option>
      </PixelSelect>

      {error && (
        <p className="border-4 border-black bg-hot p-3 text-white">{error}</p>
      )}

      <div className="flex justify-end gap-3">
        <PixelButton type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </PixelButton>
        <PixelButton type="submit" disabled={saving}>
          {saving ? "Saving..." : client ? "Save" : "Create"}
        </PixelButton>
      </div>
    </form>
  );
}