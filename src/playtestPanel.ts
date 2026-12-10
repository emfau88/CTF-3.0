import type { LabStorage } from "./labSettings";
import {
  PLAYTEST_RATING_QUESTIONS,
  playtestReportFileName,
  readPlaytestArchive,
  storePlaytestReport,
  withPlaytestAnswers,
  type PlaytestRatingId,
  type PlaytestRatings,
  type PlaytestReport,
} from "./playtestReport";

/**
 * Questionnaire and local export in the result dialog. Only shown while the
 * `telemetry` lab switch is active.
 */
export function showPlaytestPanel(
  root: HTMLElement,
  initialReport: PlaytestReport,
  storage: LabStorage | null,
): void {
  const ratings: PlaytestRatings = {};
  let comment = "";
  let report = initialReport;
  storePlaytestReport(storage, report);

  const persist = (): void => {
    report = withPlaytestAnswers(initialReport, ratings, comment);
    storePlaytestReport(storage, report);
  };

  root.replaceChildren();
  const heading = document.createElement("div");
  heading.className = "v2-playtest-heading";
  heading.textContent = report.match.blind
    ? `Spieltest-Fragebogen · Variante ${report.match.blind.label} · Match ${report.match.blind.matchNumber}/${report.match.blind.total}`
    : "Spieltest-Fragebogen";
  const intro = document.createElement("p");
  intro.className = "v2-playtest-intro";
  intro.textContent = "Bitte alle vier Fragen beantworten (1–7), dann speichern.";
  root.append(heading, intro);

  for (const question of PLAYTEST_RATING_QUESTIONS) {
    root.append(createRatingRow(question, (value) => {
      ratings[question.id as PlaytestRatingId] = value;
      persist();
    }));
  }

  const commentField = document.createElement("textarea");
  commentField.id = "v2-playtest-comment";
  commentField.className = "v2-playtest-comment";
  commentField.rows = 2;
  commentField.maxLength = 2_000;
  commentField.placeholder = "Kommentar (optional)";
  commentField.setAttribute("aria-label", "Kommentar zum Match (optional)");
  commentField.addEventListener("input", () => {
    comment = commentField.value;
    persist();
  });
  root.append(commentField);

  const actions = document.createElement("div");
  actions.className = "v2-playtest-actions";
  const status = document.createElement("span");
  status.className = "v2-playtest-status";
  status.setAttribute("role", "status");

  const save = document.createElement("button");
  save.id = "v2-playtest-save";
  save.type = "button";
  save.textContent = "Spieltest-Daten speichern";
  save.addEventListener("click", () => {
    persist();
    const fileName = playtestReportFileName(report);
    downloadJson(fileName, report);
    const open = PLAYTEST_RATING_QUESTIONS.length - Object.keys(ratings).length;
    status.textContent = open > 0
      ? `Gespeichert: ${fileName} – ${open} von ${PLAYTEST_RATING_QUESTIONS.length} Fragen offen. Bitte ergänzen und erneut speichern.`
      : `Gespeichert: ${fileName}`;
    status.classList.toggle("is-incomplete", open > 0);
  });

  const exportAll = document.createElement("button");
  exportAll.id = "v2-playtest-export-all";
  exportAll.type = "button";
  exportAll.className = "v2-menu-secondary";
  const archiveSize = readPlaytestArchive(storage).length;
  exportAll.textContent = `Alle auf diesem Gerät (${archiveSize})`;
  exportAll.title = "Lädt alle lokal gesicherten Spieltests als eine Datei herunter.";
  exportAll.addEventListener("click", () => {
    persist();
    const archive = readPlaytestArchive(storage);
    const fileName = `core-arena-playtests-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    downloadJson(fileName, archive);
    status.textContent = `${archive.length} Spieltests gespeichert: ${fileName}`;
  });

  actions.append(save, exportAll, status);
  root.append(actions);
  root.classList.remove("is-hidden");
}

export function hidePlaytestPanel(root: HTMLElement | null): void {
  root?.classList.add("is-hidden");
  root?.replaceChildren();
}

function createRatingRow(
  question: typeof PLAYTEST_RATING_QUESTIONS[number],
  onChange: (value: number) => void,
): HTMLElement {
  const row = document.createElement("div");
  row.className = "v2-playtest-question";
  const label = document.createElement("span");
  label.className = "v2-playtest-label";
  label.id = `v2-playtest-label-${question.id}`;
  label.textContent = question.label;
  const scale = document.createElement("div");
  scale.className = "v2-playtest-scale";
  scale.setAttribute("role", "radiogroup");
  scale.setAttribute("aria-labelledby", label.id);
  const buttons: HTMLButtonElement[] = [];
  for (let value = 1; value <= 7; value += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(value);
    button.dataset.rating = `${question.id}:${value}`;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    button.setAttribute(
      "aria-label",
      `${question.label} ${value} von 7${value === 1 ? ` (${question.low})` : value === 7 ? ` (${question.high})` : ""}`,
    );
    button.addEventListener("click", () => {
      for (const other of buttons) {
        other.setAttribute("aria-checked", other === button ? "true" : "false");
      }
      onChange(value);
    });
    buttons.push(button);
    scale.append(button);
  }
  const hint = document.createElement("span");
  hint.className = "v2-playtest-hint";
  hint.textContent = `1 = ${question.low} · 7 = ${question.high}`;
  row.append(label, scale, hint);
  return row;
}

function downloadJson(fileName: string, value: unknown): void {
  const blob = new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
