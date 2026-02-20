"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useScrollPin } from "@/hooks/useScrollPin";
import { useSectionAudio } from "@/hooks/useSectionAudio";
import type { SectionItem } from "@/config/sections.config";
import SectionSlot from "./SectionSlot";

const BottleScene = dynamic(
  () => import("@/app/components/scene/BottleScene").then((m) => m.default),
  { ssr: false }
);

export interface ScrollLayoutProps {
  sections: SectionItem[];
}

function registerAudio(
  audioRefsRef: React.MutableRefObject<HTMLAudioElement[]>,
  index: number,
  el: HTMLAudioElement | null
) {
  if (el) {
    audioRefsRef.current[index] = el;
  }
}

export default function ScrollLayout({ sections }: ScrollLayoutProps) {
  const scrollProgressRef = useScrollPin();
  const audioRefsRef = useRef<HTMLAudioElement[]>([]);

  useSectionAudio(audioRefsRef);

  return (
    <div className="bg-black text-white font-sans">
      <div
        className="fixed inset-0 z-10 pointer-events-none bg-transparent flex items-center justify-center"
        aria-hidden
      >
        <div className="w-[280px] h-[420px] shrink-0 bg-transparent pointer-events-none relative">
          <BottleScene scrollProgressRef={scrollProgressRef} />
        </div>
      </div>
      <main className="w-full container overflow-hidden">
        <div>
          {sections.map((section, index) => (
            <SectionSlot
              key={section.id}
              section={section}
              index={index}
              registerAudio={(i, el) => registerAudio(audioRefsRef, i, el)}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
