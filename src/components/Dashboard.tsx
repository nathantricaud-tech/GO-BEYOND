"use client";
import {ui} from "@/lib/ui-copy";
import { HomeCompanion, useCopy, useHub } from "./connected/Hub";
import { activeMs, clock, type Timer } from "@/lib/connected/time";
import {HomeBadge} from "./RankCinema";
import {RobotReminders} from "./RobotReminders";
import { Pixel } from "./Pixels";

import { useState, useEffect, useCallback, useRef } from "react";
import { calculateBMI, getMacroTargets } from "@/lib/nutrition";
import ActivityCalendar from "./ActivityCalendar";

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
}

interface WorkoutLog {
  id: number;
  exerciseName: string;
  category: string;
  duration: number;
  caloriesBurned: number | null;
  sets: number | null;
  reps: string | null;
  quest: boolean;
}

interface WorkoutDay {
  logs: WorkoutLog[];
  energy: number | null;
  completedMs: number;
  live: Timer | null;
}

function TrainingTime({ day }: { day: WorkoutDay }) {
  const [tick, setTick] = useState(() => Date.now());
  const live = day.live;
  useEffect(() => {
    if (!live || live.paused) return;
    const update = () => {
      if (!document.hidden) setTick(Date.now());
    };
    const interval = setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [live]);
  const value = clock(day.completedMs + (live ? activeMs(live, tick) : 0));
  return (
    <span
      className="font-bold text-blue-400 leading-8"
      style={{ fontSize: value.length > 5 ? "clamp(16px, 5vw, 21px)" : "clamp(20px, 6.6vw, 24px)" }}
    >
      {value}
    </span>
  );
}

interface FoodLog {
  id: number;
  foodName: string;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  mealType: string;
}

export default function Dashboard({ profile }: { profile: Profile }) {
  const { tr, lang } = useCopy();
  const { version } = useHub();
  const request = useRef<AbortController | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  const [todayFoods, setTodayFoods] = useState<FoodLog[]>([]);
  const [day, setDay] = useState<WorkoutDay | null>(null);
  const [waterGlasses, setWaterGlasses] = useState(0);
  const [loading, setLoading] = useState(true);

  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  useEffect(() => {
    const nextDay = Date.parse(today) + 86400000;
    const roll = setTimeout(
      () => setToday(new Date().toISOString().slice(0, 10)),
      Math.max(0, nextDay - Date.now()) + 100,
    );
    return () => clearTimeout(roll);
  }, [today]);
  const dailyTarget = profile.dailyCalorieTarget || 2000;
  const macros = getMacroTargets(dailyTarget, profile.goal);
  const bmi = calculateBMI(profile.weight, profile.height);

  const fetchAll = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    try {
      const [foodData, workoutData, waterData] = await Promise.all(
        ["food-log", "workout-log", "water"].map(async (path) => {
          const res = await fetch(`/api/${path}?profileId=${profile.id}&date=${today}`, { signal });
          if (!res.ok) throw new Error(String(res.status));
          return res.json();
        }),
      );
      if (signal.aborted) return;
      if (!Array.isArray(workoutData.logs) || !Number.isFinite(workoutData.completedMs)) throw new Error();
      setTodayFoods(foodData.logs);
      setDay(workoutData);
      setWaterGlasses(waterData.glasses);
      setFailed(false);
      refresh((n) => n + 1);
    } catch {
      if (!signal.aborted) setFailed(true);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [profile.id, today]);

  useEffect(() => {
    void Promise.resolve().then(fetchAll);
    window.addEventListener("online", fetchAll);
    window.addEventListener("focus", fetchAll);
    return () => {
      request.current?.abort();
      window.removeEventListener("online", fetchAll);
      window.removeEventListener("focus", fetchAll);
    };
  }, [fetchAll, version]);

  const deleteWorkout = async (id: number) => {
    try {
      const res = await fetch(`/api/workout-log?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      window.dispatchEvent(new Event("gb-rank-sync"));
      await fetchAll();
    } catch {
      setFailed(true);
    }
  };

  const addWater = async (delta: number) => {
    const next = Math.max(0, waterGlasses + delta);
    setWaterGlasses(next);
    await fetch("/api/water", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, glasses: next, date: today }),
    });
  };

  const totalCalories = todayFoods.reduce((s, l) => s + l.calories, 0);
  const totalProtein = todayFoods.reduce((s, l) => s + (l.protein || 0), 0);
  const totalCarbs = todayFoods.reduce((s, l) => s + (l.carbs || 0), 0);
  const totalFat = todayFoods.reduce((s, l) => s + (l.fat || 0), 0);
  const caloriePercentage = Math.min((totalCalories / dailyTarget) * 100, 100);
  const remaining = dailyTarget - totalCalories;

  const waterTarget = 8;
  const waterPct = Math.min((waterGlasses / waterTarget) * 100, 100);

  const getBMIInfo = (b: number) => {
    if (b < 18.5) return { label: ui(lang,"Dashboard.underweight"), color: "text-blue-400", bg: "bg-blue-500/20" };
    if (b < 25) return { label: ui(lang,"dashboard.normal"), color: "text-green-400", bg: "bg-green-500/20" };
    if (b < 30) return { label: ui(lang,"Dashboard.overweight"), color: "text-yellow-400", bg: "bg-yellow-500/20" };
    return { label: ui(lang,"Dashboard.obese"), color: "text-red-400", bg: "bg-red-500/20" };
  };
  const bmiInfo = getBMIInfo(bmi);

  const goalEmoji = profile.goal === "lose_weight" ? "🔥" : profile.goal === "gain_muscle" ? "💪" : "⚖️";
  const goalLabel = ui(lang,profile.goal==="lose_weight"?"goal.lose":profile.goal==="gain_muscle"?"goal.gain":"goal.maintain");
  const getGreeting = () => {
    const h = new Date().getHours();
    return ui(lang,h<12?"dashboard.goodmorning":h<18?"dashboard.goodafternoon":"dashboard.goodevening");
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-12 h-12 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" /></div>;
  }

  if (failed || !day) {
    return <div className="gb-panel gb-stack" role="alert">
      <p>{tr("failed")}</p>
      <button className="gb-btn" onClick={fetchAll}>{tr("retry")}</button>
    </div>;
  }
  const todayWorkouts = day.logs;
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="gb-ridge relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-600/30 via-primary-500/20 to-teal-600/10 p-6 border border-primary-500/20">
        <div className="bit-sky absolute top-0 right-0 w-64 h-64 bg-primary-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="relative">
          <div className="min-w-0">
            <div className="gb-welcome">
              <div className="min-w-0">
                <p className="text-primary-300/80 text-sm font-medium">{getGreeting()}</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 truncate">{profile.name}</h2>
              </div>
              <HomeCompanion/>
            </div>
            <p className="text-gray-300 mt-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
              <span className="text-gradient font-semibold">{remaining > 0 ? remaining : 0}</span> kcal {ui(lang,"Dashboard.remaining")}
            </p>
            <div className="flex flex-wrap gap-2 items-center mt-3"><HomeBadge/><div className="glass px-4 py-2.5 rounded-2xl flex items-center gap-2 w-fit">
              <span className="text-xl">{goalEmoji}</span>
              <span className="text-sm font-medium text-white">{goalLabel}</span></div>
            </div>
          </div>
          <div className="mt-4">
            <ActivityCalendar key={today.slice(0, 7)} profileId={profile.id} revision={revision} />
          </div>
        </div>
      </div>

      {/* Quick Stats Row */}
      <div className="bit-stats grid grid-cols-3 gap-3">
        {/* Today's Workouts */}
        <div className="glass rounded-2xl p-4 text-center card-hover">
          <div className="w-10 h-10 mx-auto rounded-xl bg-orange-500/20 flex items-center justify-center mb-2"><span className="text-xl"><Pixel name="training"/></span></div>
          <span className="text-2xl font-bold text-orange-400">{todayWorkouts.length}</span>
          <p className="text-xs text-gray-500 mt-0.5">{ui(lang,"Dashboard.exercises")}</p>
        </div>
        {/* Calories Burned */}
        <div className="glass rounded-2xl p-4 text-center card-hover">
          <div className="w-10 h-10 mx-auto rounded-xl bg-red-500/20 flex items-center justify-center mb-2"><span className="text-xl"><Pixel name="fire"/></span></div>
          <span className="text-2xl font-bold text-red-400">{day.energy ?? "–"}</span>
          <p className="text-xs text-gray-500 mt-0.5">{tr("dailyEnergy")}</p>
        </div>
        {/* Active session time */}
        <div className="glass rounded-2xl p-4 text-center card-hover">
          <div className="w-10 h-10 mx-auto rounded-xl bg-blue-500/20 flex items-center justify-center mb-2"><span className="text-xl"><Pixel name="timer"/></span></div>
          <TrainingTime day={day} />
          <p className="text-xs text-gray-500 mt-0.5">{tr("activeTime")}</p>
        </div>
      </div>

      {/* Calorie Ring + Water + Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Calorie Ring */}
        <div className="glass rounded-3xl p-6 flex flex-col items-center justify-center card-hover">
          <div className="relative w-40 h-40">
            <div className="absolute inset-0 bg-primary-500/15 rounded-full blur-2xl animate-pulse" style={{ animationDuration: "3s" }} />
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" className="text-white/5" strokeWidth="8" />
              <circle cx="60" cy="60" r="52" fill="none" stroke="url(#calGrad)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${(caloriePercentage / 100) * 327} 327`} className="transition-all duration-1000"
                style={{ filter: "drop-shadow(0 0 8px rgba(16, 185, 129, 0.5))" }} />
              <defs><linearGradient id="calGrad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#10b981" /><stop offset="100%" stopColor="#6ee7b7" /></linearGradient></defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-gradient">{totalCalories}</span>
              <span className="text-xs text-gray-400">/ {dailyTarget} kcal</span>
            </div>
          </div>
          <p className="text-sm text-gray-400 mt-3 font-medium">{ui(lang,"Dashboard.calories_intake")}</p>
        </div>

        {/* Water Tracker */}
        <div className="glass rounded-3xl p-6 card-hover">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-lg bg-blue-500/20 flex items-center justify-center text-sm"><Pixel name="drop" size={18}/></span>
            {ui(lang,"Dashboard.water_tracker")}
          </h3>
          <div className="flex items-center justify-center gap-4 mb-4">
            <button onClick={() => addWater(-1)} className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xl transition-all active:scale-90">−</button>
            <div className="text-center">
              <span className="text-4xl font-bold text-blue-400">{waterGlasses}</span>
              <span className="text-gray-500 text-sm block">/ {waterTarget} {ui(lang,"Dashboard.glasses")}</span>
            </div>
            <button onClick={() => addWater(1)} className="w-10 h-10 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 flex items-center justify-center text-xl transition-all active:scale-90">+</button>
          </div>
          <div className="h-3 bg-white/5 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all duration-500" style={{ width: `${waterPct}%` }} />
          </div>
          <div className="grid grid-cols-8 gap-1 mt-3">
            {Array.from({ length: waterTarget }).map((_, i) => (
              <div key={i} className={`h-6 rounded-md transition-all ${i < waterGlasses ? "bg-blue-500/40" : "bg-white/5"}`} />
            ))}
          </div>
        </div>

        {/* Body Stats */}
        <div className="glass rounded-3xl p-6 card-hover">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-lg bg-purple-500/20 flex items-center justify-center text-sm"><Pixel name="progress" size={18}/></span>
            {ui(lang,"Dashboard.your_stats")}
          </h3>
          <div className="space-y-2.5">
            <div className={`flex items-center justify-between p-3 rounded-xl ${bmiInfo.bg} border border-white/5`}>
              <span className="text-gray-300 text-sm">{ui(lang,"Dashboard.bmi")}</span>
              <div className="text-right"><span className={`font-bold ${bmiInfo.color}`}>{bmi}</span><span className={`text-xs ${bmiInfo.color} block opacity-80`}>{bmiInfo.label}</span></div>
            </div>
            {[
              { label: ui(lang,"Dashboard.weight"), value: `${profile.weight} kg`, icon: "⚖️" },
              { label: ui(lang,"Dashboard.height"), value: `${profile.height} cm`, icon: "📏" },
              ...(profile.targetWeight ? [{ label: ui(lang,"Dashboard.target"), value: `${profile.targetWeight} kg`, icon: "🎯" }] : []),
            ].map(s => (
              <div key={s.label} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                <span className="text-gray-400 text-sm flex items-center gap-2"><span>{s.icon}</span>{s.label}</span>
                <span className="font-semibold text-white">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Macros */}
      <div className="glass rounded-3xl p-6 card-hover">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-5">
          <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500/20 to-pink-500/20 flex items-center justify-center text-sm"><Pixel name="dots" size={18}/></span>
          {ui(lang,"Dashboard.today_s_macros")}
        </h3>
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: ui(lang,"Dashboard.protein"), value: totalProtein, target: macros.protein, color: "from-blue-500 to-cyan-500", emoji: "🥩" },
            { label: ui(lang,"Dashboard.carbs"), value: totalCarbs, target: macros.carbs, color: "from-amber-500 to-orange-500", emoji: "🍞" },
            { label: ui(lang,"Dashboard.fat"), value: totalFat, target: macros.fat, color: "from-pink-500 to-rose-500", emoji: "🥑" },
          ].map(m => (
            <div key={m.label}>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="text-sm">{m.emoji}</span>
                <span className="text-xs text-gray-400">{m.label}</span>
              </div>
              <div className="text-lg font-bold text-white">{Math.round(m.value)}g <span className="text-xs text-gray-500 font-normal">/ {m.target}g</span></div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden mt-2">
                <div className={`h-full bg-gradient-to-r ${m.color} rounded-full transition-all duration-700`} style={{ width: `${Math.min((m.value / m.target) * 100, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Today's Workouts */}
      {todayWorkouts.length > 0 && (
        <div className="glass rounded-3xl p-6">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-lg bg-orange-500/20 flex items-center justify-center text-sm"><Pixel name="training" size={18}/></span>
            {ui(lang,"Dashboard.today_s_training")}
          </h3>
          <div className="space-y-2">
            {todayWorkouts.map(w => (
              <div key={w.id} className="flex items-center justify-between gap-2 px-3 py-3 bg-white/5 rounded-xl group">
                <div className="min-w-0">
                  {w.quest && <p className="text-xs text-amber-300">{ui(lang,"RankGallery.daily_quest")}</p>}
                  <p className="text-sm text-gray-300 break-words">{w.exerciseName}</p>
                  <span className="text-xs text-gray-400">
                    {w.sets && w.reps ? `${w.sets} × ${w.reps}` : w.reps || `${w.duration} min`}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 flex-shrink-0">
                  {w.caloriesBurned != null && <span className="text-red-300">≈ {w.caloriesBurned} kcal</span>}
                  <button
                    onClick={() => deleteWorkout(w.id)}
                    aria-label={ui(lang,"Dashboard.delete_this_exercise")}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-60 group-hover:opacity-100 active:scale-90"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <RobotReminders profileId={profile.id}/>
    </div>
  );
}
