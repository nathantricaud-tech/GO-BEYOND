import { PersonStanding, Split, Timer, House, Dumbbell, Sparkles, Weight, BicepsFlexed, HeartPulse, Crosshair, Activity, Armchair, Zap, Leaf, Shield } from "lucide-react";

const symbols: Record<string, typeof Activity> = {
  hp1: House, hp2: Zap, hp3: Leaf, hp4: Armchair,
  p1: PersonStanding, p2: Split, p3: Timer, p4: Shield, p5: Dumbbell,
  p6: Sparkles, p7: Weight, p8: BicepsFlexed, p9: HeartPulse, p10: Crosshair,
};

export default function ProgramIcon({ id }: { id: string }) {
  const Icon = symbols[id] ?? Activity;
  return <Icon aria-hidden className="gb-symbol inline-block p-2 rounded-xl bg-primary-500/15 text-primary-300" size={44} strokeWidth={1.9} />;
}
