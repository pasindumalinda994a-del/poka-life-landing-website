"use client";

import { StartExperience } from "@/app/sections";
import Header from "@/app/sections/Header";

export default function Home() {
  return (
    <main className="relative min-h-screen bg-black">
      <Header />
      <StartExperience />
    </main>
  );
}
