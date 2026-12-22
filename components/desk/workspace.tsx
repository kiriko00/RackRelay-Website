"use client";

import { useEffect, useState, useRef } from "react";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/icons";
import { AssistedExport } from "@/components/marketplaces/assisted-export";
import {
  isImportMarketplace,
  type ImportMarketplace,
} from "@/lib/assisted/capabilities";
import { blankItem, forTemplate, pending, type Item } from "@/lib/desk/item";
import { commit, readItems } from "@/lib/desk/storage";
import { listingKit } from "@/lib/desk/transfer";
import { Glyph } from "./parts";
import { Inventory } from "./inventory";
import { Editor } from "./editor";
import { Review } from "./review";
import { StoragePanel } from "./storage-panel";

export function Workspace({ accounts }: { accounts: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [route, setRoute] = useState("new");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<Item | null>(null);
  const [transfer, setTransfer] = useState<{
    items: Item[];
    channel: ImportMarketplace;
  }>();
  const [page, id, channel] = route.split("/");
  const item = items.find((i) => i.id === id);
  const removals = items.reduce((n, i) => n + pending(i).length, 0);
  const notifyTimer = useRef<number>(0);
  const lock = useRef(false);
  const dirty = useRef(false);
  const last = useRef("new");
  function notify(message: string) {
    clearTimeout(notifyTimer.current);
    setMsg(message);
    notifyTimer.current = window.setTimeout(() => setMsg(""), 6500);
  }
  useEffect(() => {
    function onRoute() {
      const target = window.location.hash.slice(1) || "new";
      if (target === last.current) return;
      if (dirty.current && !confirm("Leave without saving your edits?")) {
        history.replaceState(null, "", "#" + last.current);
        return;
      }
      dirty.current = false;
      last.current = target;
      setEdit(null);
      setRoute(target);
      window.scrollTo(0, 0);
    }
    function guard(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    const sync =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("rackrelay-inventory")
        : null;
    if (sync)
      sync.onmessage = () => {
        if (!dirty.current)
          readItems()
            .then((fresh) => {
              setItems(fresh);
              setTransfer(undefined);
            })
            .catch(() => setError(true));
        else
          notify("Inventory changed in another tab. Save before continuing.");
      };
    onRoute();
    readItems()
      .then(setItems)
      .catch(() => setError(true))
      .finally(() => setReady(true));
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("beforeunload", guard);
    return () => {
      sync?.close();
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("beforeunload", guard);
    };
  }, []);
  async function persist(
    changes: Item[],
    action: "save" | "delete" | "import" = "save",
  ) {
    if (lock.current || !ready || error) return;
    lock.current = true;
    setBusy(true);
    try {
      const next = await commit(changes, action === "delete");
      dirty.current = false;
      setEdit(null);
      setItems(await readItems());
      if (typeof BroadcastChannel === "function") {
        const emitter = new BroadcastChannel("rackrelay-inventory");
        emitter.postMessage("changed");
        emitter.close();
      }
      const target =
        action === "save"
          ? "item/" +
            next[0].id +
            (channel && !next[0].sale ? "/" + channel : "")
          : "inventory";
      if (route !== target) window.location.hash = target;
      notify(
        action === "import"
          ? changes.length + " items added."
          : action === "delete"
            ? "Item deleted."
            : "Saved in this browser.",
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function template(chosen: Item[], provider: ImportMarketplace) {
    try {
      if (chosen.length > 24) throw new Error("Select up to 24 items.");
      chosen.forEach((i) => forTemplate(i, provider));
      setTransfer({ items: chosen, channel: provider });
      window.location.hash = "template";
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const selected =
    page === "item"
      ? "inventory"
      : page === "edit" || page === "duplicate"
        ? "new"
        : page;
  const current =
    page === "new"
      ? blankItem()
      : page === "duplicate" && item
        ? {
            ...item,
            id: "",
            sale: undefined,
            revision: 0,
            updated: "",
            sku: "",
            prepared: false,
            location: "",
            offers: item.offers.map(
              ({ channel, title, description, price, currency }) => ({
                channel,
                title,
                description,
                price,
                currency,
              }),
            ),
          }
        : item;
  return (
    <div className="rr">
      <a
        className="skip-link"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      <header>
        <div className="rr-width rr-nav">
          <Brand href="#new" />
          <nav aria-label="Workspace">
            <a
              href="#new"
              aria-current={selected === "new" ? "page" : undefined}
            >
              <Glyph name="plus" />
              New listing
            </a>
            <a
              href="#inventory"
              aria-current={selected === "inventory" ? "page" : undefined}
            >
              <Icon name="inventory" />
              Inventory
            </a>
            <a
              href="#listings"
              aria-current={selected === "listings" ? "page" : undefined}
            >
              <Icon name="listing" />
              Listings
            </a>
            <a
              href="#sales"
              aria-current={selected === "sales" ? "page" : undefined}
            >
              <Icon name="sale" />
              Sales{removals > 0 && <b>{removals}</b>}
            </a>
          </nav>
          <div className="rr-account">
            <a
              href="#storage"
              aria-current={page === "storage" ? "page" : undefined}
              aria-label="This browser, storage and imports"
            >
              <Glyph name="device" />
              <span>This browser</span>
              <Icon name="chevron-right" />
            </a>
            {accounts ? (
              <a className="rr-secondary" href="/dashboard">
                Sign in
              </a>
            ) : (
              <a href="#storage" aria-label="Help">
                <Glyph name="help" />
              </a>
            )}
          </div>
        </div>
      </header>
      <main tabIndex={-1} id="content" className="rr-width">
        {error ? (
          <div role="alert">
            Browser storage is unavailable. Allow site data and reload before
            creating your inventory.
          </div>
        ) : current && ["new", "edit", "duplicate"].includes(page) ? (
          <Editor
            key={route}
            item={edit ?? current}
            busy={busy || !ready}
            change={(value) => {
              dirty.current = true;
              setEdit(value);
            }}
            notify={notify}
            save={(i) => persist([i])}
          />
        ) : !ready ? (
          <p role="status">Opening inventory…</p>
        ) : page === "storage" ? (
          <StoragePanel
            items={items}
            add={(list) => persist(list, "import")}
            notify={notify}
            accounts={accounts}
          />
        ) : page === "item" && item ? (
          <Review
            key={item.id}
            initial={channel}
            item={item}
            busy={busy}
            save={(i) => persist([i])}
            notify={notify}
            template={(o) => {
              if (isImportMarketplace(o.channel)) template([item], o.channel);
            }}
            remove={() => {
              if (
                confirm(
                  "Permanently delete this item, its photos and any sale record from this browser?",
                )
              )
                void persist([item], "delete");
            }}
          />
        ) : page === "template" && transfer ? (
          <div className="rr-stack">
            <div>
              <button className="rr-link" onClick={() => history.back()}>
                <Glyph name="back" />
                Back
              </button>
            </div>
            <h1>Prepare import</h1>
            <AssistedExport
              items={transfer.items.map((i) =>
                forTemplate(i, transfer.channel),
              )}
              initialProvider={transfer.channel}
              local={{
                photos: (setup) =>
                  listingKit(transfer.items, transfer.channel, setup),
              }}
            />
          </div>
        ) : (
          <Inventory
            items={items}
            key={page}
            page={["listings", "sales"].includes(page) ? page : "inventory"}
            template={template}
            notify={notify}
          />
        )}
      </main>
      <footer className="rr-width">
        <a href="#storage">Storage & imports</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </footer>
      {msg && (
        <button className="rr-toast" onClick={() => setMsg("")}>
          <span role="status">{msg}</span>
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}
