"use client";
import {ui} from "@/lib/ui-copy";

import Sprite from "./connected/Sprite";
import {copy} from "@/lib/connected/copy";
import { useState } from "react";
import { useLang } from "@/lib/i18n";

export default function AuthScreen({ onAuthed }: { onAuthed: () => void }) {
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        setError(copy(lang)(res.status===409?"exists":res.status===400?"invalid":res.status===401?"auth":"failed"));
        return;
      }
      onAuthed();
    } catch {
      setError(copy(lang)("offline"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen gb-auth flex items-center justify-center px-4 relative">
      <button
        onClick={() => setLang(lang==="fr"?"en":"fr")}
        className="gb-lang absolute top-4 right-4 z-10 px-3 py-1.5 glass rounded-xl text-gray-300 text-xs font-medium"
      >
        {ui(lang,"AuthScreen.en")}
      </button>

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-5">
          <div className="gb-stage"><Sprite look={{robot:"Nova",stage:2,gear:{}}} mode="lab" /></div>
          <h1>GO BEYOND</h1>
          <p className="gb-edition">THE CONNECTED UPDATE</p>
          <p className="text-gray-400">{copy(lang)("tagline")}</p>
        </div>

        <form
          onSubmit={submit}
          className="glass-strong rounded-3xl p-6 space-y-4 animate-fade-up card-border-glow"
          style={{ animationDelay: "80ms" }}
        >
          <div className="flex bg-white/5 p-1 rounded-2xl mb-2">
            {(["login", "signup"] as const).map((m) => (
              <button
                type="button"
                key={m} aria-pressed={mode===m}
                onClick={() => setMode(m)}
                className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all duration-300 ${
                  mode === m
                    ? "bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-lg shadow-primary-500/25"
                    : "text-gray-400"
                }`}
              >
                {m === "login" ? t("auth.login") : t("auth.signup")}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs text-gray-400 mb-1 block">{t("auth.email")}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
              aria-label={t("auth.email")} autoComplete="email" placeholder={ui(lang,"AuthScreen.you_example_com")}
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">{t("auth.password")}</label>
            <input
              type="password" aria-label={t("auth.password")} autoComplete={mode==="login"?"current-password":"new-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/25 active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {loading ? "..." : mode === "login" ? t("auth.loginBtn") : t("auth.signupBtn")}
          </button>

          <p className="text-center text-xs text-gray-500">
            {t("auth.persist")}
          </p>
        </form>
      </div>
    </div>
  );
}
