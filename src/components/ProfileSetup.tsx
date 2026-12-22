"use client";
import {ui} from "@/lib/ui-copy";

import { useState } from "react";
import {copy} from "@/lib/connected/copy";
import { useLang } from "@/lib/i18n";

interface ProfileSetupProps {
  onComplete: () => void;
  existingProfile?: ProfileData | null;
}

interface ProfileData {
  id?: number;
  name: string;
  age: number;
  weight: number;
  height: number;
  gender: string;
  activityLevel: string;
  goal: string;
  targetWeight?: number | null;
  avatar?: string | null;
}

export default function ProfileSetup({ onComplete, existingProfile }: ProfileSetupProps) {
  const { lang } = useLang();
  const [step, setStep] = useState(0);
  const [error,fail]=useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<ProfileData>({
    name: existingProfile?.name || "",
    age: existingProfile?.age || 25,
    weight: existingProfile?.weight || 70,
    height: existingProfile?.height || 170,
    gender: existingProfile?.gender || "male",
    activityLevel: existingProfile?.activityLevel || "moderate",
    goal: existingProfile?.goal || "maintain",
    targetWeight: existingProfile?.targetWeight || undefined,
    avatar: existingProfile?.avatar ?? null,
  });

  const steps = [
    { title: ui(lang,"ProfileSetup.about_you"), icon: "👤", description: ui(lang,"ProfileSetup.tell_us_your_name_and_age") },
    { title: ui(lang,"ProfileSetup.body_metrics"), icon: "📏", description: ui(lang,"ProfileSetup.your_physical_measurements") },
    { title: ui(lang,"ProfileSetup.your_goals"), icon: "🎯", description: ui(lang,"ProfileSetup.what_do_you_want_to_achieve") },
  ];

  const handleSubmit = async () => {
    fail(false);
    setLoading(true);
    try {
      const method = existingProfile?.id ? "PUT" : "POST";
      const body = existingProfile?.id ? { ...form, id: existingProfile.id } : form;

      const res = await fetch("/api/profile", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok)throw Error();
      if (res.ok) {
        onComplete();
      }
    } catch {
      fail(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-mesh flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8 animate-slide-down">
          <div className="relative inline-block">
            <div className="absolute inset-0 bg-primary-500/30 rounded-3xl blur-2xl animate-pulse" />
            <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-2xl shadow-primary-500/30">
            <span className="text-4xl">⚡</span>
          </div>
          </div>
          <h1 className="text-4xl font-bold mt-5 text-gradient">GO BEYOND</h1>
          <p className="text-gray-400 mt-2">{ui(lang,"ProfileSetup.your_complete_training_companion")}</p>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-3 mb-8 animate-fade-in">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center">
              <button
                onClick={() => i < step && setStep(i)}
                className={`relative flex items-center justify-center w-12 h-12 rounded-2xl transition-all duration-300 ${
                  i === step
                    ? "bg-gradient-to-br from-primary-500 to-primary-600 shadow-lg shadow-primary-500/30 scale-110"
                    : i < step
                    ? "bg-primary-500/20 text-primary-400"
                    : "bg-white/5 text-gray-500"
                }`}
              >
                {i < step ? (
                  <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <span className="text-lg">{s.icon}</span>
                )}
              </button>
              {i < steps.length - 1 && (
                <div className={`w-12 h-1 mx-2 rounded-full transition-all duration-500 ${i < step ? "bg-primary-500" : "bg-white/10"}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step title */}
        <div className="text-center mb-6 animate-slide-up">
          <h2 className="text-xl font-bold text-white">{steps[step].title}</h2>
          <p className="text-gray-500 text-sm mt-1">{steps[step].description}</p>
        </div>

        {/* Form card */}
        <div className="glass-strong rounded-3xl p-6 shadow-2xl animate-scale-in">
          {error&&<p role="alert">{copy(lang)("error")}</p>}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{ui(lang,"ProfileSetup.your_name")}</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-4 input-modern rounded-2xl text-white placeholder-gray-500 focus:outline-none"
                  placeholder={ui(lang,"ProfileSetup.enter_your_name")}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{ui(lang,"ProfileSetup.age")}</label>
                <input
                  type="number"
                  value={form.age || ""}
                  onChange={(e) => setForm({ ...form, age: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-4 input-modern rounded-2xl text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">{ui(lang,"ProfileSetup.gender")}</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: "male", label: ui(lang,"ProfileSetup.male"), icon: "♂️" },
                    { value: "female", label: ui(lang,"ProfileSetup.female"), icon: "♀️" },
                  ].map((g) => (
                    <button
                      key={g.value}
                      onClick={() => setForm({ ...form, gender: g.value })}
                      className={`p-5 rounded-2xl border-2 transition-all duration-300 text-center group ${
                        form.gender === g.value
                          ? "border-primary-500 bg-primary-500/10 shadow-lg shadow-primary-500/20"
                          : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10"
                      }`}
                    >
                      <span className="text-3xl block mb-2 group-hover:scale-110 transition-transform">{g.icon}</span>
                      <span className={`text-sm font-medium ${form.gender === g.value ? "text-primary-400" : "text-gray-400"}`}>
                        {g.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{ui(lang,"ProfileSetup.weight")}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.weight || ""}
                    onChange={(e) => setForm({ ...form, weight: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-4 pr-12 input-modern rounded-2xl text-white focus:outline-none text-lg font-semibold"
                    step="0.1"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">kg</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{ui(lang,"ProfileSetup.height")}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.height || ""}
                    onChange={(e) => setForm({ ...form, height: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-4 pr-12 input-modern rounded-2xl text-white focus:outline-none text-lg font-semibold"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">cm</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{ui(lang,"ProfileSetup.target_weight")} <span className="text-gray-500">{ui(lang,"ProfileSetup.optional")}</span></label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.targetWeight || ""}
                    onChange={(e) => setForm({ ...form, targetWeight: e.target.value ? parseFloat(e.target.value) : undefined })}
                    className="w-full px-4 py-4 pr-12 input-modern rounded-2xl text-white placeholder-gray-500 focus:outline-none"
                    placeholder={ui(lang,"ProfileSetup.your_goal_weight")}
                    step="0.1"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">kg</span>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">{ui(lang,"ProfileSetup.activity_level")}</label>
                <div className="space-y-2">
                  {[
                    { value: "sedentary", label: ui(lang,"ProfileSetup.sedentary"), desc: ui(lang,"ProfileSetup.little_or_no_exercise"), icon: "🪑" },
                    { value: "light", label: ui(lang,"ProfileSetup.lightly_active"), desc: ui(lang,"ProfileSetup.light_exercise_1_3_days_week"), icon: "🚶" },
                    { value: "moderate", label: ui(lang,"ProfileSetup.moderately_active"), desc: ui(lang,"ProfileSetup.moderate_exercise_3_5_days_week"), icon: "🏃" },
                    { value: "active", label: ui(lang,"ProfileSetup.very_active"), desc: ui(lang,"ProfileSetup.hard_exercise_6_7_days_week"), icon: "💪" },
                    { value: "very_active", label: ui(lang,"ProfileSetup.extra_active"), desc: ui(lang,"ProfileSetup.very_intense_exercise_daily"), icon: "🏋️" },
                  ].map((level) => (
                    <button
                      key={level.value}
                      onClick={() => setForm({ ...form, activityLevel: level.value })}
                      className={`w-full flex items-center gap-3 p-4 rounded-xl border transition-all duration-300 text-left ${
                        form.activityLevel === level.value
                          ? "border-primary-500 bg-primary-500/10"
                          : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10"
                      }`}
                    >
                      <span className="text-2xl">{level.icon}</span>
                      <div className="flex-1">
                        <div className={`text-sm font-medium ${form.activityLevel === level.value ? "text-primary-400" : "text-gray-300"}`}>
                          {level.label}
                        </div>
                        <div className="text-xs text-gray-500">{level.desc}</div>
                      </div>
                      {form.activityLevel === level.value && (
                        <div className="w-5 h-5 rounded-full bg-primary-500 flex items-center justify-center">
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">{ui(lang,"ProfileSetup.your_goal")}</label>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { value: "lose_weight", label: ui(lang,"ProfileSetup.lose_weight"), desc: ui(lang,"ProfileSetup.burn_fat_slim_down"), icon: "🔥", color: "from-blue-500 to-cyan-500" },
                    { value: "gain_muscle", label: ui(lang,"ProfileSetup.build_muscle"), desc: ui(lang,"ProfileSetup.gain_strength_mass"), icon: "💪", color: "from-orange-500 to-red-500" },
                    { value: "maintain", label: ui(lang,"ProfileSetup.maintain_weight"), desc: ui(lang,"ProfileSetup.stay_fit_healthy"), icon: "⚖️", color: "from-green-500 to-emerald-500" },
                  ].map((g) => (
                    <button
                      key={g.value}
                      onClick={() => setForm({ ...form, goal: g.value })}
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 transition-all duration-300 ${
                        form.goal === g.value
                          ? "border-primary-500 bg-primary-500/10"
                          : "border-white/10 bg-white/5 hover:border-white/20"
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${g.color} flex items-center justify-center shadow-lg`}>
                        <span className="text-2xl">{g.icon}</span>
                      </div>
                      <div className="flex-1 text-left">
                        <span className={`font-semibold block ${form.goal === g.value ? "text-primary-400" : "text-white"}`}>
                          {g.label}
                        </span>
                        <span className="text-xs text-gray-500">{g.desc}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-8">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-6 py-3.5 rounded-xl bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white transition-all font-medium"
              >
                {ui(lang,"ProfileSetup.back")}
              </button>
            )}
            {step < 2 ? (
              <button
                onClick={() => setStep(step + 1)}
                disabled={step === 0 && !form.name}
                className="flex-1 px-6 py-3.5 btn-primary rounded-xl text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {ui(lang,"ProfileSetup.continue")}
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="flex-1 px-6 py-3.5 btn-primary rounded-xl text-white font-semibold disabled:opacity-50"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {ui(lang,"ProfileSetup.saving")}
                  </span>
                ) : existingProfile?.id ? (
                  ui(lang,"ProfileSetup.update_profile")
                ) : (
                  <>{ui(lang,"ProfileSetup.get_started")}</>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-gray-600 text-xs mt-6">
          {ui(lang,"ProfileSetup.by_continuing_you_agree_to_our")}
        </p>

        {existingProfile?.id && <DangerZone profileId={existingProfile.id} />}
      </div>
    </div>
  );
}

function DangerZone({ profileId }: { profileId: number }) {
  const { lang } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [failed,failReset]=useState(false);
  const [resetting, setResetting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleReset() {
    setResetting(true);
    try {
      const res=await fetch("/api/profile/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      if(!res.ok)throw Error();
      localStorage.removeItem("gb_last_rank_"+profileId);
      setDone(true);
      setConfirming(false);
    }catch{failReset(true)} finally {
      setResetting(false);
    }
  }

  return (
    <div className="mt-8 pt-6 border-t border-white/5">
      <h3 className="text-xs font-semibold text-red-400/70 uppercase tracking-wider mb-3">{ui(lang,"ProfileSetup.danger_zone")}</h3>
      {failed&&<p role="alert">{copy(lang)("error")}</p>}
      {done ? (
        <p className="text-sm text-primary-400 bg-primary-500/10 border border-primary-500/20 rounded-xl px-4 py-3">
          {ui(lang,"ProfileSetup.progress_reset_reload_the_app_to")}
        </p>
      ) : !confirming ? (
        <button
          onClick={() => setConfirming(true)}
          className="w-full py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/15 transition-colors"
        >
          {ui(lang,"ProfileSetup.reset_my_progress")}
        </button>
      ) : (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 space-y-3">
          <p className="text-sm text-red-300">
            {copy(lang)("resetWarning")}
          </p>
          <div className="flex gap-2">
            <button onClick={() => setConfirming(false)} className="flex-1 py-2.5 rounded-lg bg-white/5 text-gray-300 text-sm">
              {ui(lang,"ProfileSetup.cancel")}
            </button>
            <button
              onClick={handleReset}
              disabled={resetting}
              className="flex-1 py-2.5 rounded-lg bg-red-500 text-white text-sm font-medium disabled:opacity-60"
            >
              {resetting ? "..." : (ui(lang,"ProfileSetup.yes_erase_everything"))}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
