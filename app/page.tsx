"use client";

import { SECTION_LIST } from "@/config/sections.config";
import ScrollLayout from "@/app/components/layout/ScrollLayout";

export default function Home() {
  return <ScrollLayout sections={SECTION_LIST} />;
}
