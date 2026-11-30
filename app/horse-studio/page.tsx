import type { Metadata } from "next";
import HorseStudio from "@/components/HorseStudio";

export const metadata: Metadata = {
  title: "Horse Studio | JD's Horse Ranch",
  description: "Compare the original rigged Clydesdale and tan horse models in immersive 3D, with real walking and running animation controls.",
  robots: { index: false, follow: false },
};

export default function HorseStudioPage() {
  return <HorseStudio />;
}
