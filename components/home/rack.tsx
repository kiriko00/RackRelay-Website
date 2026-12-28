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
    photo: "bag",
    noun: "bag",
    name: "Suede shoulder bag",
    detail: "Cognac · One size",
    price: 115,
    title: "Brown suede crescent bag",
  },
  {
    photo: "knit",
    noun: "sweater",
    name: "Cable knit sweater",
    detail: "Ivory · S",
    price: 64,
    title: "Cream fisherman sweater",
  },
  {
    photo: "denim",
    noun: "jacket",
    name: "Denim trucker jacket",
    detail: "Light wash · L",
    price: 86,
    title: "Faded blue denim jacket",
  },
  {
    photo: "field",
    noun: "jacket",
    name: "Waxed field jacket",
    detail: "Olive · XL",
    price: 180,
    title: "Olive canvas coat with corduroy collar",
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

  // Manual selections keep the same item in view when the seller scrolls to pricing.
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
      if (delta && !manual.current && (progress < 1 || -rect.top <= travel + 1))
        setIndex(next);
      reel.style.setProperty(
        "--drift",
        (manual.current ? 0 : next - position) * 1.4 + "%",
      );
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
        Math.max(-22, Math.min(22, (e.clientX - drag.current) / 4)) + "px",
      );
    } else if (e.pointerType === "mouse") {
      const box = el.getBoundingClientRect();
      el.style.setProperty(
        "--pan",
        ((e.clientX - box.left) / box.width - 0.5) * -22 + "px",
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
    e.currentTarget.style.removeProperty("--pan");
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
              <span className="rack-label">Inventory for resellers</span>
              <h1>
                Where else{" "}
                <br />
                did I list this?
              </h1>
              <p>
                Save your listing links with each item in Rackrelay. When your{" "}
                {piece.noun} sells on Depop, you’ll know if you still need to
                take it off eBay.
              </p>
              <div className="home-actions">
                {action}
                {signup ? (
                  <Link href="/local" prefetch={false}>
                    Try without an account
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
              <div className="rack-image">
                {pieces.map((item, i) => (
                  <Image
                    key={item.photo}
                    src={`/demo/${item.photo}.jpg`}
                    fill
                    unoptimized
                    preload={i === 0}
                    loading={i === 0 ? undefined : "eager"}
                    alt={i === index ? item.name : ""}
                    data-active={i === index}
                    draggable={false}
                  />
                ))}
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
              >
                <span className="tag-dot" aria-hidden="true" />
                <span className="tag-paper">
                  <strong>{piece.name}</strong>
                  <span className="tag-market" aria-live="polite">
                    {marketName(market)} <b>{price ? "$" + price : "—"}</b>
                  </span>
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    stroke="currentColor"
                    strokeWidth="1.65"
                    fill="none"
                  >
                    <path d="M3 8h17l-5-5M21 16H4l5 5" />
                  </svg>
                </span>
                <span className="sr-only">Show next marketplace</span>
              </button>
            </div>
            <div className="rack-controls">
              <div className="rack-caption">
                <span
                  aria-live="polite"
                  aria-atomic="true"
                  className="rack-label"
                >
                  Sample inventory &nbsp; {String(index + 1).padStart(2, "0")} /{" "}
                  {String(pieces.length).padStart(2, "0")}
                  <span className="sr-only"> {piece.name}</span>
                </span>
              </div>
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
