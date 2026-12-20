"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import PixelButton from "@/components/ui/PixelButton";
import PixelInput from "@/components/ui/PixelInput";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Already logged in? Go to the dashboard
  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <form onSubmit={handleSubmit} className="pixel-box w-full max-w-md p-8">
        <h1 className="font-pixel text-xl leading-relaxed text-neon">
          PIXELDESK
        </h1>
        <p className="mt-3 font-pixel text-[10px] leading-relaxed text-sun">
          PRESS START TO LOGIN<span className="blink">_</span>
        </p>

        <div className="mt-8 flex flex-col gap-5">
          <PixelInput
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          <PixelInput
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            required
          />

          {error && (
            <p className="border-4 border-black bg-hot p-3 text-white">
              {error}
            </p>
          )}

          <PixelButton type="submit" disabled={submitting}>
            {submitting ? "Loading..." : "▶ Start"}
          </PixelButton>
        </div>
      </form>
    </main>
  );
}