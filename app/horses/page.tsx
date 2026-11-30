import type { Metadata } from "next";
import Link from "next/link";
import HorseGallery from "@/components/HorseGallery";

export const metadata: Metadata = {
  title: "Explore the Horses | JD's Horse Ranch",
  description: "Explore original 3D horses and their available motion clips before planning a visit to JD's Horse Ranch.",
};

export default function HorsesPage() {
  return <main className="min-h-screen bg-[#102820]">
    <nav className="flex min-h-20 items-center justify-between border-b border-[#dbc39c]/25 px-6 text-[#f7f0e2] sm:px-10" aria-label="Ranch navigation">
      <Link className="font-editorial text-2xl" href="/">JD&apos;s Horse Ranch</Link>
      <Link className="text-sm font-semibold underline underline-offset-4" href="/">Back to the ranch</Link>
    </nav>
    <HorseGallery />
  </main>;
}
