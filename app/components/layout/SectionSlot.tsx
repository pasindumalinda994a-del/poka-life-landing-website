"use client";

import type { SectionItem } from "@/config/sections.config";
import WaterCanvas from "@/app/components/WaterCanvas";

export interface SectionSlotProps {
  section: SectionItem;
  index: number;
  /** Call to register this section's audio element for scroll-based play/pause. */
  registerAudio: (index: number, el: HTMLAudioElement | null) => void;
}

export default function SectionSlot({ section, index, registerAudio }: SectionSlotProps) {
  const { id, label, audioSrc, backgroundImage } = section;
  const headingId = `section-heading-${id}`;

  return (
    <section
      className="section min-h-screen relative flex items-center justify-center overflow-hidden"
      aria-labelledby={headingId}
    >
      {audioSrc != null && (
        <audio
          ref={(el) => registerAudio(index, el)}
          src={audioSrc}
          loop
          aria-hidden
        />
      )}
      <div className="absolute inset-0 z-0 origin-center">
        <WaterCanvas sectionId={id} backgroundImage={backgroundImage} />
      </div>
      <h2 id={headingId} className="sr-only">
        {label}
      </h2>
    </section>
  );
}
