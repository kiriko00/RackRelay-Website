"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { accountDraft } from "@/lib/desk/account";
import { readItems, cloudPhotos } from "@/lib/desk/storage";
import type { Item } from "@/lib/desk/item";
import { photoFile } from "@/lib/desk/transfer";

export function AccountImport({
  owner,
  email,
}: {
  owner: string;
  email: string;
}) {
  const [items, set] = useState<Item[]>();
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState("");
  const [copied, show] = useState("");
  useEffect(() => {
    readItems()
      .then(set)
      .catch(() => notify("Cannot read this device’s storage."));
  }, []);
  async function copy(item: Item) {
    setBusy(true);
    notify("");
    show("");
    try {
      const body = new FormData();
      body.set("submissionId", item.id);
      body.set("expectedOwner", owner);
      body.set("mode", "draft");
      body.set("listing", JSON.stringify(accountDraft(item)));
      (await cloudPhotos(item.photos)).forEach((photo, i) =>
        body.append("photos", photoFile(photo, i)),
      );
      const response = await fetch("/api/inventory", { method: "POST", body });
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Sign in to this account again."
            : "Could not confirm import. Check your cloud inventory or retry this same item.",
        );
      const result = await response.json();
      if (result.id !== item.id)
        throw new Error("Could not confirm this copy.");
      show(item.id);
      notify(
        "This item is in your cloud inventory. Existing copies were left unchanged.",
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Import from this browser</h1>
      <p className="break-words">
        Copy an unlisted USD item to <strong>{email}</strong> as a draft. This
        includes product details, marketplace variations and photos, which may
        be resized for upload. Private storage locations stay on this device.
      </p>
      <p>
        The two copies are independent. Repeating an import keeps the existing
        cloud item. Track publication and sales in one workspace to avoid
        duplicate posts.
      </p>
      <Link
        className="button button-secondary"
        prefetch={false}
        href="/local#inventory"
      >
        Browser inventory
      </Link>
      {message && (
        <p role="status">
          {message}{" "}
          {copied && (
            <Link className="underline" href={"/inventory/" + copied}>
              View cloud item
            </Link>
          )}
        </p>
      )}
      {items?.length === 0 && <p>No items saved in this browser.</p>}
      {items?.map((item) => {
        let problem = "";
        try {
          accountDraft(item);
        } catch (e) {
          problem = (e as Error).message;
        }
        return (
          <article
            className="panel flex flex-wrap items-center justify-between gap-3 p-4"
            key={item.id}
          >
            <div className="min-w-0">
              <h2 className="break-words font-semibold">{item.title}</h2>
              <p className="text-sm text-muted-foreground">
                {item.photos.length} photos · {item.offers.length} marketplaces
              </p>
            </div>
            {problem ? (
              <p className="text-sm">{problem}</p>
            ) : (
              <button
                className="button button-primary"
                disabled={busy}
                onClick={() => copy(item)}
              >
                Copy draft to account
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
