"use client";

import { useState, useEffect, useCallback } from "react";
import { RobotToast } from "@/components/RobotReminders";
import { RankWatcher } from "@/components/RankCinema";
import { useSeason, Weather } from "@/components/Season";
import { Pixel } from "@/components/Pixels";
import ProfileSetup from "@/components/ProfileSetup";
import Dashboard from "@/components/Dashboard";
import MealPlanner from "@/components/MealPlanner";
import Recipes from "@/components/Recipes";
import Exercises from "@/components/Exercises";
import ProgressHub from "@/components/ProgressHub";
import AuthScreen from "@/components/AuthScreen";
import AvatarTheme from "@/components/AvatarTheme";
import ReflexGame from "@/components/ReflexGame";
import { useLang } from "@/lib/i18n";

interface Profile {
  id: number;
  name: string;
  age: number;
  weight: number;
  height: number;
  gender: string;
  activityLevel: string;
  goal: string;
  targetWeight: number | null;
  dailyCalorieTarget: number | null;
  avatar?: string | null;
}

type TabType = "dashboard" | "training" | "nutrition" | "recipes" | "progress";

function TabIcon({ tab }: { tab: TabType }) {
  return <span className="bit-tab"><Pixel name={tab} size={24}/></span>;
}

export default function Home() {
  useSeason();
  const { t, lang, setLang } = useLang();
  const [authed, setAuthed] = useState<boolean | null>(null); // null = checking session
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [showProfileEdit, setShowProfileEdit] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [activeTab]);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.user) {
        setAuthed(true);
        setProfile(data.profile || null);
      } else {
        setAuthed(false);
      }
    } catch {
      setAuthed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  async function handleLogout() {
    try {
      const reg=await navigator.serviceWorker?.getRegistration();
      const sub=await reg?.pushManager?.getSubscription();
      if(sub) await sub.unsubscribe();
    } catch {}
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthed(false);
    setProfile(null);
  }

  // ---- 1. Checking existing session (auto-reconnect) ----
  if (authed === null || loading) {
    return (
      <div className="min-h-screen bg-mesh flex items-center justify-center">
        <div className="text-center animate-fade-up">
          <div className="relative inline-block">
            <div className="absolute inset-0 bg-primary-500/30 rounded-3xl blur-2xl animate-pulse-slow" />
            <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-2xl shadow-primary-500/30">
              <img alt="" src="/icons/arcade.svg" width="56" height="56" />
            </div>
          </div>
          <p className="text-gray-400 mt-4">{t("auth.loading")}</p>
        </div>
      </div>
    );
  }

  // ---- 2. Not logged in ----
  if (!authed) {
    return <><Weather/><AuthScreen onAuthed={checkSession} /></>;
  }

  // ---- 3. Logged in, no profile yet (or editing) ----
  if (!profile || showProfileEdit) {
    return (
      <ProfileSetup
        existingProfile={profile}
        onComplete={() => {
          setShowProfileEdit(false);
          checkSession();
        }}
      />
    );
  }

  const tabs: { id: TabType; label: string; }[] = [
    { id: "dashboard", label: t("nav.dashboard") },
    { id: "training", label: t("nav.training") },
    { id: "nutrition", label: t("nav.nutrition") },
    { id: "recipes", label: t("nav.recipes") },
    { id: "progress", label: t("nav.progress") },
  ];

  const bgTintByTab: Record<TabType, string> = {
    dashboard: "bg-mesh-dashboard",
    training: "bg-mesh-training",
    nutrition: "bg-mesh-nutrition",
    recipes: "bg-mesh-recipes",
    progress: "bg-mesh-progress",
  };

  return (
    <div className={`min-h-screen bg-mesh ${bgTintByTab[activeTab]} pb-24 sm:pb-6`}>
      <Weather home={activeTab === "dashboard"}/>
      <AvatarTheme avatarId={profile.avatar} />
      <header className="sticky top-0 z-40 glass-strong safe-top">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-primary-500/30 rounded-xl blur-lg" />
              <div className="gb-menu-mark relative w-10 h-10 flex items-center justify-center shadow-lg shadow-primary-500/30">
                <img alt="" width="64" height="64" src="/icons/arcade.svg" className="w-full h-full rounded-md" />
              </div>
            </div>
            <h1 className="text-xl font-bold text-gradient">GO BEYOND</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === "fr" ? "en" : "fr")}
              className="px-3 py-2 glass rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-all text-sm font-medium"
              title="FR / EN"
            >
              {lang === "fr" ? "🇫🇷 FR" : "🇬🇧 EN"}
            </button>
            <button
              onClick={() => setShowProfileEdit(true)}
              className="flex items-center gap-2 px-4 py-2 glass rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-all group"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500/20 to-primary-600/10 flex items-center justify-center group-hover:from-primary-500/30 group-hover:to-primary-600/20 transition-all">
                <span>👤</span>
              </div>
              <span className="hidden sm:inline text-sm font-medium">{profile.name}</span>
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-2 glass rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all text-sm"
              title={t("header.logout")}
            >
              🚪
            </button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 hidden sm:block pb-2">
          <div className="flex gap-1 bg-white/5 p-1 rounded-2xl">
            {tabs.map((tab) => (
              <button
                key={tab.id} aria-current={activeTab === tab.id ? "page" : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 flex-1 px-4 py-2.5 text-sm font-medium rounded-xl transition-all duration-300 ${
                  activeTab === tab.id
                    ? "bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-lg shadow-primary-500/25"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span className="bit-slot"><TabIcon tab={tab.id} /></span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main key={activeTab} className="max-w-4xl mx-auto px-4 py-6 tab-transition">
        {activeTab === "dashboard" && <Dashboard profile={profile} />}
        {activeTab === "training" && <Exercises userGoal={profile.goal} profileId={profile.id} />}
        {activeTab === "nutrition" && <MealPlanner profile={profile} />}
        {activeTab === "recipes" && <Recipes userGoal={profile.goal} profileId={profile.id} />}
        {activeTab === "progress" && <ProgressHub profile={profile} onWeightLogged={checkSession} />}
      </main>

      <nav className="bit-dock sm:hidden fixed bottom-0 left-0 right-0 glass-strong z-40 safe-bottom">
        <div className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.id} aria-current={activeTab === tab.id ? "page" : undefined}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center gap-1 py-3 transition-all relative tappable ${
                activeTab === tab.id ? "text-primary-400" : "text-gray-500"
              }`}
            >
              {activeTab === tab.id && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-primary-500 to-primary-400 rounded-full" />
              )}
              <span className="bit-slot"><TabIcon tab={tab.id} /></span>
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <RobotToast/>
      <RankWatcher key={profile.id} profileId={profile.id} tab={activeTab} />
      <ReflexGame profileId={profile.id} />
    </div>
  );
}
