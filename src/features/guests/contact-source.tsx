import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/features/weddings/shared";
import { Dialog } from "@/features/weddings/dialog";
import { contact, googleContacts, parseCards, phonePicker, type Contact } from "./contacts";

export function ContactSource({
  clientId,
  close,
  review,
}: {
  clientId?: string;
  close: () => void;
  review: (contacts: Contact[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const picker = phonePicker();
  useEffect(() => () => request.current?.abort(), []);

  async function load(source: (signal: AbortSignal) => Promise<Contact[]>) {
    setLoading(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const contacts = await source(controller.signal);
      if (!controller.signal.aborted) {
        if (!contacts.length)
          setError("No contacts found. Try a different account or a vCard (.vcf) export.");
        else review(contacts);
      }
    } catch (e) {
      if (!controller.signal.aborted && !(e instanceof DOMException && e.name === "AbortError")) {
        setError("Couldn’t read contacts. Check your access or try a vCard (.vcf) export.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      title="Import contacts"
      description="Choose people to review before adding them to your guest list."
      close={close}
    >
      <div className="space-y-4 text-body-sm">
        <section className="rounded-lg border border-outline bg-canvas p-4">
          <div className="mb-2 flex items-center gap-2 text-base font-semibold text-primary-hover">
            <Icon name="group" size={21} />
            Google Contacts
          </div>
          {clientId && (
            <>
              <Script
                src="https://accounts.google.com/gsi/client"
                onReady={() => setReady(true)}
                onError={() => setError("Google couldn’t load. You can still import a file below.")}
              />
              <p>
                Choose your Google account to read saved names and phone numbers. Your Google contacts won’t
                change.
              </p>
              <Button
                className="my-3 w-full"
                disabled={loading || !ready}
                onClick={() => load((signal) => googleContacts(clientId, signal))}
              >
                Connect Google Contacts
              </Button>
            </>
          )}
          <p className="leading-relaxed text-on-surface-muted">
            {clientId ? "Or open " : "Open "}
            <a
              className="focus-ring font-semibold text-primary underline"
              href="https://contacts.google.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Contacts ↗
            </a>
            , select people and choose <strong>More actions → Export → vCard</strong>. Choose the saved file
            below.
          </p>
        </section>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept=".vcf,.vcard,text/vcard,text/x-vcard"
          aria-label="vCard files"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!files.length) return;
            if (files.reduce((sum, f) => sum + f.size, 0) > 32 * 1024 * 1024) {
              setError("Choose up to 32 MB at a time. Try exporting smaller groups.");
              return;
            }
            void load(async (signal) => {
              const contacts: Contact[] = [];
              for (const file of files) {
                signal.throwIfAborted();
                for (const row of parseCards(await file.text())) contacts.push(row);
              }
              return contacts;
            });
          }}
        />
        <Button
          className="w-full"
          variant={clientId ? "secondary" : "primary"}
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          <Icon name="folder" />
          Choose vCard file
        </Button>
        {picker?.select && (
          <Button
            variant="secondary"
            disabled={loading}
            className="w-full"
            onClick={() =>
              load(async () => {
                const rows = await picker.select(["name", "tel"], { multiple: true });
                return rows.map((row) => contact(row.name?.[0] ?? "", row.tel ?? []));
              })
            }
          >
            Choose from phone
          </Button>
        )}
        {loading && <p role="status">Reading contacts…</p>}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <p className="text-on-surface-muted">
          Also accepts .vcf files from iCloud or your phone. Only contacts you confirm are saved to the
          wedding. No invitations are sent.
        </p>
      </div>
    </Dialog>
  );
}
