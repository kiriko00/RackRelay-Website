"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";
import { MarketGuide, marketName } from "./market-guide";
import { channels, type Channel } from "@/lib/desk/item";

const pieces = [
  {
    photo: "denim-jacket",
    name: "Indigo denim jacket",
    detail: "Corduroy collar · M",
    price: 86,
    title: "Contrast collar denim jacket",
  },
  {
    photo: "leather-bag",
    name: "Woven leather bag",
    detail: "Cognac · One size",
    price: 120,
    title: "Cognac woven shoulder bag",
  },
  {
    photo: "black-knit",
    name: "Wool crewneck",
    detail: "Midnight · L",
    price: 54,
    title: "Dark navy wool sweater",
  },
  {
    photo: "sneakers",
    name: "High-top sneakers",
    detail: "White and red · US 9",
    price: 70,
    title: "Red and white high tops",
  },
  {
    photo: "necklace",
    name: "Layered necklaces",
    detail: "Gold tone · 18 in",
    price: 38,
    title: "Gold tone chain set",
  },
];
const wrap = (i: number) =>
  ((i % pieces.length) + pieces.length) % pieces.length;

export function Rack({
  header,
  action,
  signup,
}: {
  header: ReactNode;
  action: ReactNode;
  signup: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const manual = useRef(false);
  const [index, setIndex] = useState(0);
  const [market, selectMarket] = useState<Channel>("ebay");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const piece = pieces[index];
  const slot = piece.photo + "/" + market;
  const price =
    prices[slot] ?? String(piece.price + (market === "depop" ? 9 : 0));

  // Scroll advances the rail by relative steps. Manual selections keep working
  // at any point, including after the stage has unpinned.
  useEffect(() => {
    const root = stage.current!;
    const reel = rail.current!;
    let step = 0;
    let frame = 0;
    function draw() {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const travel = rect.height - reel.offsetHeight;
      const progress =
        travel > 1 ? Math.max(0, Math.min(1, -rect.top / travel)) : 0;
      const position = progress * (pieces.length - 1);
      const next = Math.round(position);
      const delta = next - step;
      step = next;
      // Keep a chosen piece for the editor. Jumping straight to an anchor
      // should also keep the piece the seller was looking at.
      if (delta && !manual.current && progress > 0 && progress < 1)
        setIndex(next);
      if (progress === 0 && delta && !manual.current) setIndex(0);
      reel.style.setProperty(
        "--drift",
        (manual.current ? 0 : next - position) * 8 + "%",
      );
      reel.style.setProperty("--travel", String(progress));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  function choose(i: number) {
    manual.current = true;
    setIndex(i);
  }
  function move(direction: number) {
    choose(wrap(index + direction));
  }
  function point(e: PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    if (drag.current !== null) {
      el.style.setProperty(
        "--pull",
        Math.max(-100, Math.min(100, e.clientX - drag.current)) + "px",
      );
    } else if (e.pointerType === "mouse") {
      const box = el.getBoundingClientRect();
      el.style.setProperty(
        "--lean",
        ((e.clientX - box.left) / box.width - 0.5) * 5 + "deg",
      );
      el.style.setProperty(
        "--lift",
        ((e.clientY - box.top) / box.height - 0.5) * -24 + "px",
      );
    }
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (drag.current !== null && e.type === "pointerup") {
      const distance = e.clientX - drag.current;
      if (Math.abs(distance) > 36) move(distance < 0 ? 1 : -1);
    }
    drag.current = null;
    e.currentTarget.style.removeProperty("--pull");
    e.currentTarget.style.removeProperty("--lean");
    e.currentTarget.style.removeProperty("--lift");
  }
  return (
    <>
      <div className="rack-scroll" ref={stage}>
        <div className="rack-stage" ref={rail} data-piece={piece.photo}>
          {header}
          <section
            className="rack-hero"
            aria-label="Example inventory"
            aria-roledescription="carousel"
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                move(e.key === "ArrowLeft" ? -1 : 1);
              }
            }}
          >
            <div className="rack-intro">
              <h1>
                One item.
                <br />
                Seven <em>markets.</em>
              </h1>
              <p>
                Manage your resale inventory in one place. Set a price for each
                marketplace and see what to take down after a sale.
              </p>
              <div className="home-actions">
                {action}
                {signup ? (
                  <Link href="/local" prefetch={false}>
                    Use this browser
                  </Link>
                ) : (
                  <a href="#workflow">How it works</a>
                )}
              </div>
            </div>
            <div
              className="rack-visual"
              onPointerMove={point}
              onPointerDown={(e) => {
                if (
                  !e.isPrimary ||
                  e.button !== 0 ||
                  (e.target as HTMLElement).closest("button")
                )
                  return;
                drag.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
              onPointerLeave={(e) => {
                if (drag.current === null) release(e);
              }}
            >
              <div className="rack-image" key={piece.photo}>
                <Image
                  src={`/demo/${piece.photo}.jpg`}
                  fill
                  unoptimized
                  preload={index === 0}
                  loading={index === 0 ? undefined : "eager"}
                  alt={piece.name}
                  draggable={false}
                />
              </div>
              <button
                type="button"
                className="rack-tag"
                title="Switch marketplace"
                onClick={() => {
                  manual.current = true;
                  selectMarket(
                    channels[(channels.indexOf(market) + 1) % channels.length],
                  );
                }}
                aria-label={`${marketName(market)}, ${price || "no"} dollars. Show next marketplace`}
              >
                <svg
                  className="tag-string"
                  viewBox="0 0 100 100"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 2C47 6 86 26 97 99C73 42 17 31 2 2Z"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                </svg>
                <span className="tag-paper">
                  <span className="tag-market" aria-live="polite">
                    {market === "facebook_marketplace"
                      ? "Facebook"
                      : marketName(market)}{" "}
                    <span aria-hidden="true">⇄</span>
                  </span>
                  <strong>{price ? "$" + price : "—"}</strong>
                  <span className="tag-code" />
                </span>
              </button>
            </div>
            <div className="rack-controls">
              <a href="#workflow" className="rack-down">
                <span aria-hidden="true">↓</span> How it works
              </a>
              <div
                className="rack-thumbs"
                role="group"
                aria-label="Select an example item"
              >
                {pieces.map((p, i) => (
                  <button
                    key={p.photo}
                    type="button"
                    onClick={() => choose(i)}
                    aria-label={p.name}
                    aria-pressed={i === index}
                  >
                    <Image
                      src={`/demo/${p.photo}.jpg`}
                      alt=""
                      width={60}
                      height={72}
                      unoptimized
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
              <div className="rack-caption">
                <div aria-live="polite" aria-atomic="true">
                  <span>Sample {String(index + 1).padStart(2, "0")} / 05</span>
                  <strong>{piece.name}</strong>
                </div>
                <div className="rack-arrows">
                  {[-1, 1].map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      aria-label={dir === 1 ? "Next item" : "Previous item"}
                      onClick={() => move(dir)}
                    >
                      <svg
                        width="21"
                        height="21"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d="M3 12h18m-7-7 7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <MarketGuide
        item={piece}
        selected={market}
        select={(channel) => {
          manual.current = true;
          selectMarket(channel);
        }}
        price={price}
        update={(value) => {
          manual.current = true;
          setPrices((old) => ({ ...old, [slot]: value }));
        }}
      />
    </>
  );
}
