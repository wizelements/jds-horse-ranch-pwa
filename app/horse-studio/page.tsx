import type { Metadata } from "next";
import NavigablePasture from "@/components/NavigablePasture";

export const metadata: Metadata = {
  title: "Interactive Pasture & Barns | JD's Horse Ranch",
  description: "Visit interactive 3D barns for riding lessons, guided trail rides, and special occasions. Watch the horses walk through JD's virtual pasture.",
  robots: { index: false, follow: false },
};

export default function HorseStudioPage() {
  return <NavigablePasture />;
}
