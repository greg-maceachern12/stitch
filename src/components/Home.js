"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import SiteChrome from "@/components/SiteChrome";
import HowItWorks from "@/components/HowItWorks";
import { useStitchProModal } from "@/components/StitchProChiclet";
import { PRO_FEATURES } from "@/lib/proFeatures";

const VALUE_PROPS = [
  {
    image: "/illustrations/palace.webp",
    alt: "Robed figures below the carved towers of a desert palace",
    title: "Lore-accurate",
    body: "Illustrations are drawn from the author's own prose — characters, places, and scenes as described on the page.",
  },
  {
    image: "/illustrations/travelers.webp",
    alt: "Two travelers crossing a ridge as ships emerge from the haze",
    title: "Spoiler-aware",
    body: "Stitch asks the model to show what you know at that point in the story and leave later twists out of the picture.",
  },
  {
    image: "/illustrations/cavern.webp",
    alt: "A visitor facing a colossal figure in a cavern lit from below",
    title: "Reads like a real edition",
    body: "Art is placed and sized to flow with the text in the exported EPUB, like a printed illustrated book.",
  },
  {
    image: "/illustrations/sunset.webp",
    alt: "Two animals silhouetted against a red sunset over the dunes",
    title: "A style per book",
    body: "Oil painting, watercolor, anime, or photoreal — pick the look that fits each title and keep it through the whole book.",
  },
];

const INSPIRATION = [
  {
    src: "/illustrations/towers.webp",
    alt: "A crowd gathering below the spires of a sunlit city",
    width: 1417,
    height: 2000,
  },
  {
    src: "/illustrations/desert.webp",
    alt: "Two hooded figures leaving an aircraft in the dunes",
    width: 1417,
    height: 2000,
  },
  {
    src: "/illustrations/chamber.webp",
    alt: "A beam of red light cutting through a shadowed chamber",
    width: 1080,
    height: 883,
  },
  {
    src: "/illustrations/hall.webp",
    alt: "Three tiny figures approaching the towering doors of a great hall",
    width: 1417,
    height: 2000,
  },
  {
    src: "/illustrations/procession.webp",
    alt: "A procession carrying a glowing cube through shafts of blue light",
    width: 1417,
    height: 2000,
  },
  {
    src: "/illustrations/vessel.webp",
    alt: "Onlookers watching a figure suspended inside a luminous tank",
    width: 1080,
    height: 883,
  },
  {
    src: "/illustrations/night.webp",
    alt: "A hooded crowd passing through a city gate at night",
    width: 1063,
    height: 1500,
  },
  {
    src: "/illustrations/flight.webp",
    alt: "A figure suspended above golden dunes in front of the sun",
    width: 1080,
    height: 883,
  },
  {
    src: "/illustrations/city.webp",
    alt: "A crowned figure overlooking a vast desert city, illustrated by Marc Simonetti",
    width: 1920,
    height: 886,
  },
];

function InspirationGallery() {
  const strip = useRef(null);

  function browse(direction) {
    const gallery = strip.current;
    const end = gallery.scrollWidth - gallery.clientWidth;
    const stops = Array.from(gallery.children, (image) => image.offsetLeft).filter((x) => x < end);
    stops.push(end);
    const left = direction > 0
      ? stops.find((x) => x > gallery.scrollLeft + 1) ?? 0
      : stops.findLast((x) => x < gallery.scrollLeft - 1) ?? end;
    gallery.scrollTo({ left });
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-20 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl">Art that inspired Stitch</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Reference art for Frank Herbert’s <cite>Dune Messiah</cite> and{" "}
            <cite>Children of Dune</cite>.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous illustrations"
            className="btn-ghost h-11 w-11 justify-center rounded-full p-0"
            onClick={() => browse(-1)}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next illustrations"
            className="btn-ghost h-11 w-11 justify-center rounded-full p-0"
            onClick={() => browse(1)}
          >
            <ArrowRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={strip}
        role="region"
        aria-label="Dune reference illustrations"
        tabIndex={0}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 motion-safe:scroll-smooth"
      >
        {INSPIRATION.map(({ src, alt, width, height }) => (
          <Image
            key={src}
            src={src}
            alt={alt}
            width={width}
            height={height}
            sizes={`${Math.ceil((352 * width) / height)}px`}
            className="h-[min(70vw,22rem)] w-auto max-w-none shrink-0 snap-start rounded-md"
          />
        ))}
      </div>
    </section>
  );
}

function useRevealOnScroll() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const targets = root.querySelectorAll("[data-reveal]");
    if (prefersReducedMotion) {
      targets.forEach((el) => el.classList.add("home-reveal--visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("home-reveal--visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return rootRef;
}

function Reveal({ children, className = "", delay = 0 }) {
  return (
    <div
      data-reveal
      className={`home-reveal ${className}`}
      style={{ "--reveal-delay": `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function ProFeatureCard({ feature, index }) {
  const Icon = feature.icon;

  return (
    <Reveal delay={index * 80}>
      <Link
        href={`/pro/${feature.slug}`}
        className="group flex h-full flex-col rounded-md border border-border bg-surface p-5 transition-colors hover:bg-hover-surface"
      >
        <span className="stitch-pro-feature-icon flex h-9 w-9 items-center justify-center rounded-md">
          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </span>
        <h3 className="mt-4 font-display-semibold text-base text-foreground">
          {feature.title}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
          {feature.description}
        </p>
        <span className="mt-4 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--pro-blue)] transition-colors group-hover:underline">
          Learn more
          <ArrowUpRight className="h-3 w-3" aria-hidden />
        </span>
      </Link>
    </Reveal>
  );
}

export default function Home() {
  const rootRef = useRevealOnScroll();
  const proModal = useStitchProModal();

  return (
    <SiteChrome variant="landing">
      <div ref={rootRef} className="w-full">
        <section className="relative overflow-hidden bg-[#1d100f] text-white">
          <div className="absolute inset-x-0 top-0 h-[78vw] md:h-full">
            <Image
              src="/style-refs/oil-painting.jpg"
              alt="A rider on a blue dragon flying through sunlit clouds"
              fill
              priority
              sizes="(max-width: 767px) 132vw, (max-width: 960px) 960px, 100vw"
              className="object-cover object-center"
            />
            <div className="home-hero-scrim absolute inset-0" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-[60vw] sm:px-6 md:py-28 lg:px-8 lg:py-32">
            <div className="max-w-md md:w-1/2">
              <h1 className="text-[min(12vw,3rem)] leading-[1.02] sm:text-6xl lg:text-7xl xl:text-[5rem]">
                Turn words <br />
                into worlds
              </h1>
              <p className="mt-5 text-base leading-relaxed text-white/90 lg:text-lg">
                Upload an EPUB and Stitch turns the book’s most vivid passages
                into illustrations in your chosen style.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/app"
                  className="btn-ghost justify-center px-5 py-3 focus-visible:outline-white"
                >
                  Open the app
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <a
                  href="#how-it-works"
                  className="btn-ghost justify-center border-white/50 bg-black/20 py-3 text-white hover:bg-white/15 focus-visible:outline-white"
                >
                  See how it works
                </a>
              </div>
            </div>
          </div>
        </section>

        <HowItWorks />

        {/* Why Stitch */}
        <section className="border-b border-border py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-3xl font-semibold text-foreground sm:text-4xl">
                  Why Stitch
                </h2>
                <p className="mt-4 text-base text-muted">
                  Built for readers who want to see what the author described.
                </p>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2">
              {VALUE_PROPS.map((prop, index) => (
                <Reveal key={prop.title} delay={index * 60}>
                  <div className="relative aspect-[2/1] overflow-hidden rounded-md">
                    <Image
                      src={prop.image}
                      alt={prop.alt}
                      fill
                      sizes="(max-width: 639px) 100vw, (max-width: 1152px) 50vw, 528px"
                      className="object-cover"
                    />
                  </div>
                  <h3 className="mt-4 font-display-semibold text-xl text-foreground">
                    {prop.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {prop.body}
                  </p>
                </Reveal>
              ))}
            </div>
            <p className="mt-8 text-center text-xs text-muted">
              Reference art from <cite>Dune Messiah</cite> and <cite>Children of Dune</cite>
            </p>
          </div>
        </section>

        {/* Stitch Pro */}
        <section className="border-b border-border bg-surface py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="pro-gradient-ring rounded-md">
              <div className="pro-gradient-ring-inner pro-gradient-ring-inner--fill overflow-hidden rounded-md p-6 sm:p-10">
                <div className="relative">
                  <div
                    className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 opacity-20 sm:h-64 sm:w-64"
                    aria-hidden
                  >
                    <Image
                      src="/pro_bg.png"
                      alt=""
                      fill
                      sizes="256px"
                      className="object-contain object-right-top"
                    />
                  </div>

                  <Reveal>
                    <div className="relative max-w-xl">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pro-blue)]/25 bg-[var(--pro-blue)]/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--pro-blue)]">
                        <Sparkles className="h-3 w-3" strokeWidth={2} aria-hidden />
                        Stitch Pro
                      </span>
                      <h2 className="mt-4 text-3xl font-semibold text-foreground sm:text-4xl">
                        Beyond the free preview
                      </h2>
                      <p className="mt-4 text-base leading-relaxed text-muted">
                        Your first three chapters stay free. With Pro, choose your
                        image model, add in-chapter art and a Story Atlas, and keep
                        characters recognizable across scenes.
                      </p>
                    </div>
                  </Reveal>

                  <div className="relative mt-10 grid gap-4 sm:grid-cols-2">
                    {PRO_FEATURES.map((feature, index) => (
                      <ProFeatureCard
                        key={feature.id}
                        feature={feature}
                        index={index}
                      />
                    ))}
                  </div>

                  <Reveal delay={240}>
                    <div className="relative mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <button
                        ref={proModal.triggerRef}
                        type="button"
                        onClick={proModal.openModal}
                        className="btn-pro-primary"
                        aria-haspopup="dialog"
                        aria-expanded={proModal.open}
                        aria-controls={proModal.open ? proModal.dialogId : undefined}
                      >
                        Request access
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </button>
                      <p className="text-sm text-muted">
                        Coming soon — join the waitlist for early access.
                      </p>
                    </div>
                  </Reveal>
                </div>
              </div>
            </div>
          </div>
        </section>

        <InspirationGallery />

        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
            <Reveal>
              <h2 className="text-3xl font-semibold text-foreground sm:text-4xl">
                Ready to illustrate your next read?
              </h2>
              <p className="mx-auto mt-4 max-w-md text-base text-muted">
                Upload an EPUB and see your book come to life — free for the first
                three chapters.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/app" className="btn-primary w-full sm:w-auto sm:min-w-[180px]">
                  Open the app
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link href="/about" className="btn-ghost w-full sm:w-auto">
                  Read our story
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </div>

      {proModal.modal}
    </SiteChrome>
  );
}
