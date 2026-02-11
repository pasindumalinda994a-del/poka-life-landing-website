"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import Restoraion from "./sections/Restoraion";
import PeakNight from "./sections/PeakNight";
import NeonShift from "./sections/NeonShift";
import FlaverHorizon from "./sections/FlaverHorizon";
import PurePower from "./sections/PurePower";
import BirthOfGold from "./sections/BirthOfGold";

gsap.registerPlugin(ScrollTrigger);

export default function Home() {
  const audioRefs = useRef<HTMLAudioElement[]>([]);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const sections = gsap.utils.toArray<HTMLElement>(".section");
    if (!sections.length) return;

    let maxHeight = 0;

    const getMaxHeight = () => {
      maxHeight = 0;
      sections.forEach((section) => {
        maxHeight += section.offsetHeight;
      });
    };

    getMaxHeight();

    ScrollTrigger.addEventListener("refreshInit", getMaxHeight);

    const scrollTween = gsap.to(sections, {
      y: () => -(maxHeight - window.innerHeight),
      ease: "none",
      scrollTrigger: {
        trigger: ".container",
        pin: true,
        scrub: true,
        start: 1,
        end: () => "+=" + (maxHeight || window.innerHeight) * 2,
        invalidateOnRefresh: true,
        onLeave: (self) => {
          self.scroll(self.start + 2);
          ScrollTrigger.update();
        },
        onLeaveBack: (self) => {
          self.scroll(self.end - 2);
          ScrollTrigger.update();
        },
      },
    });

    // Create individual ScrollTriggers for each section to control audio
    const sectionAudioTriggers: ScrollTrigger[] = [];

    sections.forEach((section, index) => {
      const audio = audioRefs.current[index];
      if (!audio) return;

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "top center",
        end: "bottom center",
        onEnter: () => {
          audio.play().catch(() => {
            // Ignore autoplay errors; browser may require user interaction
          });
        },
        onEnterBack: () => {
          audio.play().catch(() => {});
        },
        onLeave: () => {
          audio.pause();
        },
        onLeaveBack: () => {
          audio.pause();
        },
      });

      sectionAudioTriggers.push(trigger);
    });

    return () => {
      ScrollTrigger.removeEventListener("refreshInit", getMaxHeight);
      sectionAudioTriggers.forEach((t) => t.kill());
      scrollTween.scrollTrigger?.kill();
      scrollTween.kill();
    };
  }, []);

  return (
    <div className="bg-black text-white font-sans">
      <main className="w-full container overflow-hidden">
        <div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[0] = el;
              }}
              src="/restoration.mp3"
              loop
            />
            <Restoraion />
          </div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[1] = el;
              }}
              src="/peak-night.mp3"
              loop
            />
            <PeakNight />
          </div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[2] = el;
              }}
              src="/neon-shift.mp3"
              loop
            />
            <NeonShift />
          </div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[3] = el;
              }}
              src="/flaver-horizon.mp3"
              loop
            />
            <FlaverHorizon />
          </div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[4] = el;
              }}
              src="/pure-power.mp3"
              loop
            />
            <PurePower />
          </div>
          <div className="section min-h-screen">
            <audio
              ref={(el) => {
                if (el) audioRefs.current[5] = el;
              }}
              src="/birth-of-gold.mp3"
              loop
            />
            <BirthOfGold />
          </div>
        </div>
      </main>
    </div>
  );
}
