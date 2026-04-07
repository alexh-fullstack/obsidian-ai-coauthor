import type { InsertOptions, EditOptions } from "../types";

export function renderInsertSection(
  container: HTMLElement,
  init: { type: InsertOptions["type"]; qty: number },
  onChange: (type: InsertOptions["type"], qty: number) => void
) {
  let type = init.type;
  let qty  = init.qty;

  const section = container.createDiv("aic-section");
  section.createDiv({ text: "What to insert", cls: "aic-label" });

  const opts = [
    { value: "sentences"  as const, label: "Sentences",           desc: "Short, focused text (≤20 words each)" },
    { value: "paragraphs" as const, label: "Paragraphs",          desc: "Fuller sections (≤250 words each)" },
    { value: "ai"         as const, label: "AI decides",          desc: "Best fit for the narrative context" },
    { value: "max"        as const, label: "As much as possible", desc: "Fill out the scene or argument fully" },
  ];

  let sliderRow: HTMLElement, slider: HTMLInputElement, valLabel: HTMLElement;

  const updateLabel = () => {
    if (type === "sentences")   valLabel.textContent = `${qty} sentence${qty > 1 ? "s" : ""}`;
    else if (type === "paragraphs") valLabel.textContent = `${qty} paragraph${qty > 1 ? "s" : ""}`;
    else valLabel.textContent = "";
  };

  opts.forEach(({ value, label, desc }) => {
    const row   = section.createDiv("aic-option-row");
    const radio = row.createEl("input", { attr: { type: "radio", name: "insert-type", value } });
    radio.checked = type === value;
    const lbl = row.createEl("label");
    lbl.createSpan({ text: label, cls: "aic-option-label" });
    lbl.createSpan({ text: desc,  cls: "aic-option-desc" });
    row.prepend(radio);
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      type = value;
      const show = value === "sentences" || value === "paragraphs";
      sliderRow.style.display = show ? "flex" : "none";
      slider.max = value === "paragraphs" ? "10" : "100";
      qty = Math.min(qty, Number(slider.max));
      slider.value = String(qty);
      updateLabel();
      onChange(type, qty);
    });
    lbl.addEventListener("click", () => radio.click());
  });

  sliderRow = section.createDiv("aic-slider-row");
  sliderRow.style.display = type === "sentences" || type === "paragraphs" ? "flex" : "none";
  sliderRow.createSpan({ text: "Quantity", cls: "aic-slider-label" });
  slider = sliderRow.createDiv("aic-slider-wrap").createEl("input", {
    attr: { type: "range", min: "1", max: type === "paragraphs" ? "10" : "100", value: String(qty), step: "1" },
    cls: "aic-slider",
  });
  valLabel = sliderRow.createSpan({ cls: "aic-slider-value" });
  updateLabel();
  slider.addEventListener("input", () => { qty = Number(slider.value); updateLabel(); onChange(type, qty); });
}

export function renderEditSection(
  container: HTMLElement,
  init: { type: EditOptions["type"]; ratio: number },
  onChange: (type: EditOptions["type"], ratio: number) => void
) {
  let type  = init.type;
  let ratio = init.ratio;

  const section = container.createDiv("aic-section");
  section.createDiv({ text: "How to edit", cls: "aic-label" });

  const opts = [
    { value: "expand" as const, label: "Expand", desc: "Make it longer, add detail" },
    { value: "shrink" as const, label: "Shrink", desc: "Make it shorter, tighten it up" },
    { value: "modify" as const, label: "Modify", desc: "Rewrite based on your instruction" },
  ];

  let ratioRow: HTMLElement, slider: HTMLInputElement, ratioLabel: HTMLElement;

  const updateLabel = () => {
    ratioLabel.textContent = type === "expand" ? `×${ratio}` : `÷${ratio}`;
  };

  opts.forEach(({ value, label, desc }) => {
    const row   = section.createDiv("aic-option-row");
    const radio = row.createEl("input", { attr: { type: "radio", name: "edit-type", value } });
    radio.checked = type === value;
    const lbl = row.createEl("label");
    lbl.createSpan({ text: label, cls: "aic-option-label" });
    lbl.createSpan({ text: desc,  cls: "aic-option-desc" });
    row.prepend(radio);
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      type = value;
      ratioRow.style.display = value !== "modify" ? "flex" : "none";
      updateLabel();
      onChange(type, ratio);
    });
    lbl.addEventListener("click", () => radio.click());
  });

  ratioRow = section.createDiv("aic-slider-row");
  ratioRow.style.display = type !== "modify" ? "flex" : "none";
  ratioRow.createSpan({ text: "Factor", cls: "aic-slider-label" });
  slider = ratioRow.createDiv("aic-slider-wrap").createEl("input", {
    attr: { type: "range", min: "1.25", max: "5", value: String(ratio), step: "0.25" },
    cls: "aic-slider",
  });
  ratioLabel = ratioRow.createSpan({ cls: "aic-slider-value" });
  updateLabel();
  slider.addEventListener("input", () => { ratio = Number(slider.value); updateLabel(); onChange(type, ratio); });
}
