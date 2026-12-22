import Link from "next/link";
import { useState } from "react";
import { backup, restore } from "@/lib/desk/storage";
import { columns, importDrafts, type Item } from "@/lib/desk/item";
import { download } from "@/lib/desk/transfer";
import { writeCsv } from "@/lib/assisted/csv";

export function StoragePanel({
  items,
  add,
  notify,
  accounts,
}: {
  items: Item[];
  add: (items: Item[]) => Promise<void>;
  notify: (msg: string) => void;
  accounts: boolean;
}) {
  const [working, set] = useState(false);
  async function read(file?: File) {
    if (!file) return;
    set(true);
    try {
      const csv = file.name.toLowerCase().endsWith(".csv");
      if (csv && file.size > 512 * 1024)
        throw new Error("Use a CSV file under 512 KB.");
      const changes = csv
        ? importDrafts(await file.text())
        : await restore(file, items);
      if (!changes.length) {
        notify("All these records already exist here.");
        return;
      }
      if (
        confirm(
          "Add " +
            changes.length +
            (csv ? " new drafts" : " items") +
            " to this browser? Existing records will stay in place.",
        )
      )
        await add(changes);
    } catch (e) {
      notify(
        e instanceof SyntaxError
          ? "Use a Rackrelay backup or a CSV file."
          : (e as Error).message,
      );
    } finally {
      set(false);
    }
  }
  async function saveBackup() {
    set(true);
    try {
      let batch: Item[] = [];
      let part = 1;
      let total = 0;
      async function savePart() {
        download(
          await backup(batch),
          "rackrelay-" +
            new Date().toISOString().slice(0, 10) +
            "-" +
            part++ +
            ".json",
        );
        batch = [];
        total = 0;
      }
      for (const i of items) {
        const bytes =
          i.photos.reduce((sum, p) => sum + p.size, 0) +
          JSON.stringify(i).length * 4;
        if (total + bytes > 80 * 1024 * 1024 && batch.length) await savePart();
        total += bytes;
        batch.push(i);
      }
      if (batch.length) await savePart();
      notify(
        "Check your downloads for " +
          (part - 1) +
          " backup file(s). Keep every part private.",
      );
    } catch {
      notify("Could not create the backup. Please try again.");
    } finally {
      set(false);
    }
  }
  return (
    <div className="rr-stack">
      <h1>Storage & imports</h1>
      <fieldset disabled={working} className="rr-split">
        <section className="rr-box rr-stack">
          <h2>This browser · {items.length} items</h2>
          <p>
            Inventory and photos are saved in this browser profile on this
            website. Anyone using this profile can open them. Clearing site
            data, private browsing or low storage can erase your work.
          </p>
          <p>
            Back up regularly. To move devices, restore each downloaded JSON
            file. Backups include private photos, storage locations, listing
            links and sales. Existing item IDs are skipped.
          </p>
          <div>
            <button
              className="rr-primary"
              disabled={!items.length}
              onClick={saveBackup}
            >
              Download backup
            </button>
          </div>
          <h2>Import items</h2>
          <p>
            Restore a trusted backup, or add up to 500 unsold items as drafts
            with a CSV (512 KB). Use the sample headers and include a title.
            Only matching columns are imported. CSV creates new records each
            time.
          </p>
          <button
            className="rr-link"
            onClick={() =>
              download(
                new Blob([writeCsv([columns])], { type: "text/csv" }),
                "inventory-template.csv",
              )
            }
          >
            Download CSV template
          </button>
          <label className="rr-field">
            Choose backup or CSV
            <input
              type="file"
              accept=".json,.csv"
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </section>
        <aside className="rr-box rr-stack">
          <h2>How to crosslist</h2>
          <p>1. Save your item once and select its marketplaces.</p>
          <p>
            2. Customize each version. Copy fields, download photos or fill an
            eligible seller template. Post on the marketplace and confirm the
            result here.
          </p>
          <p>
            3. Record a sale from Inventory. Check Sales for listings you still
            need to remove.
          </p>
          {accounts && (
            <>
              <h2>Existing cloud account</h2>
              <p>
                Account inventory is separate. Sign in to copy eligible local
                items as drafts or open your saved account inventory.
              </p>
              <Link
                prefetch={false}
                className="rr-secondary"
                href="/inventory/import"
              >
                Import to account
              </Link>
              <a className="rr-link" href="/dashboard">
                Open cloud workspace ↗
              </a>
            </>
          )}
        </aside>
      </fieldset>
    </div>
  );
}
