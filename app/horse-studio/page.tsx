import type { Metadata } from "next";
import RanchJourney from "@/components/RanchJourney";

export const metadata: Metadata = {
  title: "Horse Studio | JD's Horse Ranch",
  description: "Explore the 3D pasture at JD’s Horse Ranch: select barns for trail rides, riding lessons, and special occasions, and follow the animated horses to each destination.",
  robots: { index: false, follow: false },
};

export default function HorseStudioPage() {
  return <RanchJourney />;
}
