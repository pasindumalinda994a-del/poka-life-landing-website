/* Header aligned to the global grid: logo left, menu right */
"use client";

import Image from "next/image";
import Link from "next/link";
import { Container } from "@/app/components/layout/Container";

export default function Header() {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30">
      <Container className="py-4 md:py-6 flex items-center justify-between pointer-events-auto">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo/Poka-Life-Logo copy.png"
            alt="Poka-Life"
            width={120}
            height={48}
            className="h-8 w-auto md:h-10 object-contain"
            priority
          />
        </Link>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center"
          aria-label="Open menu"
        >
          <span className="sr-only">Open menu</span>
          <span className="flex flex-col gap-[6px]">
            <span className="block h-[6px] w-[32px] bg-white" />
            <span className="block h-[6px] w-[32px] bg-white" />
          </span>
        </button>
      </Container>
    </header>
  );
}

