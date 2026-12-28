"use client";

import { ClipboardList, X } from "lucide-react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import type { DriverOperativeNoteHit } from "@adam/types";

type NoteCategoryTone = { title: string; header: string; border: string; chip: string };

const CATEGORY_TONE_BY_ID: Record<number, string> = {
  1: "yellow",
  2: "red",
  3: "blue",
  4: "purple",
  5: "fuchsia",
  6: "orange",
  7: "teal",
  10: "green",
};

const TONES: Record<string, NoteCategoryTone> = {
  yellow: {
    title: "text-yellow-800 dark:text-yellow-200",
    header: "bg-yellow-100 dark:bg-yellow-950/50",
    border: "border-yellow-500",
    chip: "border-yellow-600 bg-yellow-100 text-yellow-900 dark:border-yellow-400 dark:bg-yellow-950 dark:text-yellow-200",
  },
  red: {
    title: "text-red-700 dark:text-red-300",
    header: "bg-red-100 dark:bg-red-950/50",
    border: "border-red-500",
    chip: "border-red-500 bg-red-100 text-red-800 dark:border-red-400 dark:bg-red-950 dark:text-red-200",
  },
  blue: {
    title: "text-blue-800 dark:text-blue-200",
    header: "bg-blue-100 dark:bg-blue-950/50",
    border: "border-blue-600",
    chip: "border-blue-600 bg-blue-100 text-blue-900 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-200",
  },
  purple: {
    title: "text-purple-800 dark:text-purple-200",
    header: "bg-purple-100 dark:bg-purple-950/50",
    border: "border-purple-600",
    chip: "border-purple-600 bg-purple-100 text-purple-900 dark:border-purple-400 dark:bg-purple-950 dark:text-purple-200",
  },
  fuchsia: {
    title: "text-pink-700 dark:text-pink-200",
    header: "bg-pink-100 dark:bg-pink-950/50",
    border: "border-pink-500",
    chip: "border-pink-500 bg-pink-100 text-pink-800 dark:border-pink-400 dark:bg-pink-950 dark:text-pink-200",
  },
  orange: {
    title: "text-orange-800 dark:text-orange-200",
    header: "bg-orange-100 dark:bg-orange-950/50",
    border: "border-orange-500",
    chip: "border-orange-500 bg-orange-100 text-orange-900 dark:border-orange-400 dark:bg-orange-950 dark:text-orange-200",
  },
  teal: {
    title: "text-teal-800 dark:text-teal-200",
    header: "bg-teal-100 dark:bg-teal-950/50",
    border: "border-teal-600",
    chip: "border-teal-600 bg-teal-100 text-teal-900 dark:border-teal-400 dark:bg-teal-950 dark:text-teal-200",
  },
  green: {
    title: "text-green-800 dark:text-green-200",
    header: "bg-green-100 dark:bg-green-950/50",
    border: "border-green-600",
    chip: "border-green-600 bg-green-100 text-green-900 dark:border-green-400 dark:bg-green-950 dark:text-green-200",
  },
  gray: {
    title: "text-gray-700 dark:text-gray-200",
    header: "bg-gray-100 dark:bg-gray-900/60",
    border: "border-gray-400",
    chip: "border-gray-400 bg-gray-100 text-gray-700 dark:border-gray-500 dark:bg-gray-900 dark:text-gray-200",
  },
};

function categoryTone(categoryId: number, dayOnly: boolean): NoteCategoryTone {
  const key = dayOnly ? "gray" : (CATEGORY_TONE_BY_ID[categoryId] ?? "gray");
  return TONES[key] ?? TONES.gray;
}

function choiceChipClass(label: string): string {
  const value = label.trim().toLocaleLowerCase("it");
  if (value === "ritiro") {
    return "border-sky-600 bg-sky-100 text-sky-800 dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200";
  }
  if (value === "lavaggio on-site") {
    return "border-fuchsia-600 bg-fuchsia-100 text-fuchsia-900 dark:border-fuchsia-400 dark:bg-fuchsia-950 dark:text-fuchsia-200";
  }
  return "border-purple-600 bg-purple-100 text-purple-900 dark:border-purple-400 dark:bg-purple-950 dark:text-purple-200";
}

export function DriverOperativeNotesButton({
  logisticCode,
  onOpen,
}: {
  logisticCode: string;
  onOpen: () => void;
}) {
  return (
    <button
      aria-label={`Vedi le note operative di ${logisticCode}`}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-purple-600 bg-white text-purple-600 transition hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-200 dark:hover:bg-purple-900/50"
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
      title="Vedi le note operative"
      type="button"
    >
      <ClipboardList aria-hidden className="size-5" />
    </button>
  );
}

export function DriverOperativeNotesDialog({
  open,
  logisticCode,
  hits,
  onClose,
}: {
  open: boolean;
  logisticCode: string;
  hits: DriverOperativeNoteHit[];
  onClose: () => void;
}) {
  return (
    <Dialog onClose={onClose} open={open}>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
        onClick={(event) => event.stopPropagation()}
      >
        <DialogPanel className="autisti-glass flex max-h-[88vh] w-full max-w-lg flex-col gap-4 overflow-hidden rounded-2xl border p-4 shadow-xl dark:border-autisti-dark-700">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-full border-2 border-purple-600 bg-white text-purple-600 dark:bg-purple-950/40 dark:text-purple-200">
                <ClipboardList aria-hidden className="size-5" />
              </span>
              <div>
                <DialogTitle className="text-base font-medium text-autisti-text dark:text-autisti-dark-100">
                  Note di {logisticCode}
                </DialogTitle>
                <p className="text-sm text-autisti-muted dark:text-autisti-dark-300">Note operative di questo appartamento</p>
              </div>
            </div>
            <button
              aria-label="Chiudi"
              className="inline-flex size-9 items-center justify-center rounded-full border border-[color:var(--autisti-glass-border)] text-autisti-muted transition hover:border-autisti-primary/40 dark:text-autisti-dark-300"
              onClick={onClose}
              type="button"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
            {hits.map((hit) => {
              const tone = categoryTone(hit.categoryId, hit.dayOnly);
              return (
                <section className={`overflow-hidden rounded-xl border-2 bg-white shadow-sm dark:bg-autisti-dark-950 ${tone.border}`} key={hit.categoryId}>
                  <header className={`border-b px-3 py-1.5 text-sm font-semibold ${tone.header} ${tone.border} ${tone.title}`}>
                    {hit.category}
                  </header>
                  <ul>
                    {hit.entries.map((entry, index) => {
                      const clock = entry.time ? entry.time.replace(/^0(\d:)/, "$1") : null;
                      return (
                        <li className="border-b border-slate-200/80 px-3 py-2 last:border-b-0 dark:border-slate-700/60" key={`${hit.category}-${index}`}>
                          {entry.choice || clock || entry.billing ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entry.choice ? (
                                <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium uppercase ${choiceChipClass(entry.choice)}`}>
                                  {entry.choice}
                                </span>
                              ) : null}
                              {clock ? (
                                <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${entry.choice ? choiceChipClass(entry.choice) : tone.chip}`}>
                                  entro le {clock}
                                </span>
                              ) : null}
                              {entry.billing ? (
                                <span
                                  className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium uppercase ${
                                    entry.billing === "Sì"
                                      ? "border-green-600 bg-green-500/30 text-green-800 dark:border-green-400 dark:bg-green-500/40 dark:text-green-200"
                                      : "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300"
                                  }`}
                                >
                                  {entry.billing === "Sì" ? "Da fatturare" : "Da non fatturare"}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          {entry.street ? <p className="mt-1.5 text-sm leading-5 text-autisti-muted dark:text-autisti-dark-300">{entry.street}</p> : null}
                          {entry.reasons.map((reason) => (
                            <p className="mt-1.5 text-sm leading-5 text-autisti-text dark:text-autisti-dark-100" key={`${reason.label}-${reason.text}`}>
                              <span className="text-autisti-muted dark:text-autisti-dark-300">{reason.label}: </span>
                              {reason.text}
                            </p>
                          ))}
                          {entry.materials.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {entry.materials.map((name) => (
                                <span
                                  className="inline-flex items-center rounded border border-yellow-600 bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800 dark:border-yellow-400 dark:bg-yellow-950 dark:text-yellow-200"
                                  key={name}
                                >
                                  {name}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {entry.notes.map((note) => (
                            <p
                              className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-slate-100 px-3 py-2 text-sm leading-5 text-autisti-text dark:bg-autisti-dark-800 dark:text-autisti-dark-100"
                              key={note}
                            >
                              {note}
                            </p>
                          ))}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
