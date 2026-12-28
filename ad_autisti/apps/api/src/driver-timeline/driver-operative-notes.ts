import type { DriverOperativeNoteEntry, DriverOperativeNoteHit } from "@adam/types";
import type { PrismaClient } from "@adam/db";

type FieldKind = "text" | "long_text" | "adam_code" | "street" | "time" | "yes_no" | "choice" | "materials";

type Field = {
  id: number;
  categoryId: number;
  label: string;
  kind: FieldKind;
  visibleWhenOptionId: number | null;
  options: Array<{ id: number; label: string }>;
};

type Entry = {
  id: number;
  categoryId: number;
  customerName: string;
  values: Record<string, string>;
  materials: Array<{ fieldId: number; packageId: number | null; name: string; quantity: number }>;
};

type Category = {
  id: number;
  name: string;
  dayOnly: boolean;
};

type PackageInfo = {
  id: number;
  name: string;
  items: Array<{ name: string; quantity: number }>;
};

function asNumber(value: unknown): number {
  const number = typeof value === "bigint" ? Number(value) : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function sqlIntList(ids: number[]): string {
  const safe = ids.filter((id) => Number.isInteger(id) && id > 0);
  if (safe.length === 0) {
    throw new Error("Invalid SQL id list.");
  }
  return safe.join(",");
}

function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

export function operativeNoteCodeKey(value: string): string {
  const trimmed = value.trim().toLowerCase();
  const digits = trimmed.replace(/^0+/, "");
  return digits || trimmed;
}

/** Categorie autisti: 3 Restituzioni Strutture, 4 Pulizie Straordinarie, 5 Logistiche Varie, 10 Gestione Tessili. */
const DRIVER_OPERATIVE_NOTE_CATEGORY_IDS = new Set([3, 4, 5, 10]);

export function isDriverOperativeNoteCategory(categoryId: number): boolean {
  return DRIVER_OPERATIVE_NOTE_CATEGORY_IDS.has(categoryId);
}

function textOf(entry: Entry, fieldId: number): string {
  return String(entry.values[String(fieldId)] ?? "").trim();
}

function fieldVisible(field: Field, entry: Entry, fields: Field[]): boolean {
  if (field.visibleWhenOptionId == null) {
    return true;
  }

  const owner = fields.find((item) => item.options.some((option) => option.id === field.visibleWhenOptionId));
  if (!owner) {
    return false;
  }

  const selected = owner.options.find((option) => String(option.id) === textOf(entry, owner.id));
  if (!selected) {
    return false;
  }

  if (field.kind === "yes_no") {
    const label = selected.label.trim().toLocaleLowerCase("it");
    return label === "consegna" || label === "lavaggio on-site";
  }

  return String(selected.id) === String(field.visibleWhenOptionId);
}

function countLabel(name: string, quantity: number): string {
  return quantity > 1 ? `${name.trim()} × ${quantity}` : name.trim();
}

function materialLabel(
  line: { packageId: number | null; name: string; quantity: number },
  packages: PackageInfo[],
): string {
  const label = countLabel(line.name, line.quantity);
  const pack = line.packageId != null ? packages.find((item) => item.id === line.packageId) : undefined;
  const items = (pack?.items ?? []).map((item) => countLabel(item.name, item.quantity));
  return items.length > 0 ? `${label} (${items.join(", ")})` : label;
}

function entryView(categoryFields: Field[], entry: Entry, packages: PackageInfo[]): { code: string; view: DriverOperativeNoteEntry } {
  const visible = categoryFields.filter((field) => fieldVisible(field, entry, categoryFields));
  const codeField = visible.find((field) => field.kind === "adam_code");
  const view: DriverOperativeNoteEntry = {
    choice: null,
    street: null,
    time: null,
    billing: null,
    reasons: [],
    materials: [],
    notes: [],
  };

  for (const field of visible) {
    if (field.kind === "adam_code") {
      continue;
    }

    if (field.kind === "materials") {
      view.materials.push(
        ...entry.materials
          .filter((line) => line.fieldId === field.id && line.quantity > 0 && line.name.trim())
          .map((line) => materialLabel(line, packages)),
      );
      continue;
    }

    const value = textOf(entry, field.id);
    if (!value) {
      continue;
    }

    if (field.kind === "choice") {
      view.choice = field.options.find((option) => String(option.id) === value)?.label ?? null;
      continue;
    }

    if (field.kind === "yes_no") {
      view.billing = value === "1" ? "Sì" : value === "0" ? "No" : null;
      continue;
    }

    if (field.kind === "time") {
      view.time = value;
      continue;
    }

    if (field.kind === "street") {
      view.street = value;
      continue;
    }

    if (field.kind === "long_text") {
      view.notes.push(value);
      continue;
    }

    if (field.kind === "text") {
      view.reasons.push({ label: field.label, text: value });
    }
  }

  return { code: codeField ? textOf(entry, codeField.id) : "", view };
}

export async function loadDriverOperativeNotesByCode(
  prisma: PrismaClient,
  ymd: string,
): Promise<Map<string, DriverOperativeNoteHit[]>> {
  const notesByCode = new Map<string, DriverOperativeNoteHit[]>();

  try {
    const handoverRows = await prisma.$queryRaw<Array<{ id: number | bigint }>>`
      SELECT id FROM app_handover WHERE work_date = ${ymd} LIMIT 1
    `;
    const handoverId = asNumber(handoverRows[0]?.id);
    if (handoverId <= 0) {
      return notesByCode;
    }

    const categoryRows = await prisma.$queryRaw<
      Array<{ id: number | bigint; handover_id: number | bigint | null; name: string | null }>
    >`
      SELECT id, handover_id, name
      FROM app_handover_category
      WHERE active = 1 AND (handover_id IS NULL OR handover_id = ${handoverId})
      ORDER BY sort_order, id
    `;

    const categories: Category[] = categoryRows
      .map((row) => ({
        id: asNumber(row.id),
        name: asText(row.name).trim(),
        dayOnly: row.handover_id != null,
      }))
      .filter((category) => isDriverOperativeNoteCategory(category.id));

    if (categories.length === 0) {
      return notesByCode;
    }

    const categoryIds = categories.map((category) => category.id);
    const fieldRows = await prisma.$queryRawUnsafe<
      Array<{
        id: number | bigint;
        category_id: number | bigint;
        label: string | null;
        kind: string | null;
        visible_when_option_id: number | bigint | null;
      }>
    >(
      `SELECT id, category_id, label, kind, visible_when_option_id
       FROM app_handover_field
       WHERE active = 1 AND category_id IN (${sqlIntList(categoryIds)})
       ORDER BY sort_order, id`,
    );

    const fieldsByCategory = new Map<number, Field[]>();
    const fieldIds: number[] = [];
    for (const row of fieldRows) {
      const field: Field = {
        id: asNumber(row.id),
        categoryId: asNumber(row.category_id),
        label: asText(row.label),
        kind: (asText(row.kind) || "text") as FieldKind,
        visibleWhenOptionId: row.visible_when_option_id == null ? null : asNumber(row.visible_when_option_id),
        options: [],
      };
      fieldIds.push(field.id);
      const list = fieldsByCategory.get(field.categoryId) ?? [];
      list.push(field);
      fieldsByCategory.set(field.categoryId, list);
    }

    if (fieldIds.length > 0) {
      const optionRows = await prisma.$queryRawUnsafe<
        Array<{ id: number | bigint; field_id: number | bigint; label: string | null }>
      >(
        `SELECT id, field_id, label
         FROM app_handover_option
         WHERE field_id IN (${sqlIntList(fieldIds)})
         ORDER BY sort_order, id`,
      );
      const fieldsById = new Map<number, Field>();
      for (const fields of fieldsByCategory.values()) {
        for (const field of fields) {
          fieldsById.set(field.id, field);
        }
      }
      for (const row of optionRows) {
        fieldsById.get(asNumber(row.field_id))?.options.push({
          id: asNumber(row.id),
          label: asText(row.label),
        });
      }
    }

    const entryRows = await prisma.$queryRaw<
      Array<{ id: number | bigint; category_id: number | bigint; customer_name: string | null }>
    >`
      SELECT id, category_id, customer_name
      FROM app_handover_entry
      WHERE handover_id = ${handoverId}
      ORDER BY sort_order, id
    `;

    const entries: Entry[] = entryRows
      .map((row) => ({
        id: asNumber(row.id),
        categoryId: asNumber(row.category_id),
        customerName: asText(row.customer_name).trim(),
        values: {},
        materials: [],
      }))
      .filter((entry) => categoryIds.includes(entry.categoryId));

    const entryById = new Map(entries.map((entry) => [entry.id, entry]));
    if (entries.length > 0) {
      const entryIds = entries.map((entry) => entry.id);
      const valueRows = await prisma.$queryRawUnsafe<
        Array<{ entry_id: number | bigint; field_id: number | bigint; value: string | null }>
      >(
        `SELECT entry_id, field_id, value
         FROM app_handover_value
         WHERE entry_id IN (${sqlIntList(entryIds)})`,
      );
      for (const row of valueRows) {
        const entry = entryById.get(asNumber(row.entry_id));
        if (!entry || row.value == null) {
          continue;
        }
        entry.values[String(asNumber(row.field_id))] = String(row.value);
      }

      const materialRows = await prisma.$queryRawUnsafe<
        Array<{
          entry_id: number | bigint;
          field_id: number | bigint;
          package_id: number | bigint | null;
          name: string | null;
          quantity: number | bigint | null;
        }>
      >(
        `SELECT em.entry_id, em.field_id, em.package_id, COALESCE(p.name, em.name) AS name, em.quantity
         FROM app_handover_entry_material em
         LEFT JOIN app_handover_material m ON m.id = em.material_id
         LEFT JOIN app_handover_material_package p ON p.id = em.package_id AND p.deleted_at IS NULL
         WHERE em.entry_id IN (${sqlIntList(entryIds)})
           AND (em.material_id IS NULL OR m.deleted_at IS NULL)`,
      );
      for (const row of materialRows) {
        const entry = entryById.get(asNumber(row.entry_id));
        if (!entry) {
          continue;
        }
        entry.materials.push({
          fieldId: asNumber(row.field_id),
          packageId: row.package_id == null ? null : asNumber(row.package_id),
          name: asText(row.name),
          quantity: asNumber(row.quantity),
        });
      }
    }

    const packages = await loadPackages(prisma);

    for (const category of categories) {
      const fields = fieldsByCategory.get(category.id) ?? [];
      for (const entry of entries.filter((item) => item.categoryId === category.id)) {
        const read = entryView(fields, entry, packages);
        const code = operativeNoteCodeKey(read.code);
        if (!code) {
          continue;
        }

        const hitEntry =
          entry.customerName !== ""
            ? { ...read.view, reasons: [{ label: "Cliente", text: entry.customerName }, ...read.view.reasons] }
            : read.view;

        const hits = notesByCode.get(code) ?? [];
        const existing = hits.find((hit) => hit.categoryId === category.id);
        if (existing) {
          existing.entries.push(hitEntry);
        } else {
          hits.push({
            categoryId: category.id,
            category: category.name,
            dayOnly: category.dayOnly,
            entries: [hitEntry],
          });
        }
        notesByCode.set(code, hits);
      }
    }
  } catch {
    return new Map();
  }

  return notesByCode;
}

async function loadPackages(prisma: PrismaClient): Promise<PackageInfo[]> {
  const packageRows = await prisma.$queryRaw<Array<{ id: number | bigint; name: string | null }>>`
    SELECT id, name
    FROM app_handover_material_package
    WHERE deleted_at IS NULL
    ORDER BY id
  `;
  const packages: PackageInfo[] = packageRows.map((row) => ({
    id: asNumber(row.id),
    name: asText(row.name),
    items: [],
  }));
  if (packages.length === 0) {
    return packages;
  }

  const itemRows = await prisma.$queryRawUnsafe<
    Array<{ package_id: number | bigint; name: string | null; quantity: number | bigint | null }>
  >(
    `SELECT i.package_id, m.name, i.quantity
     FROM app_handover_material_package_item i
     JOIN app_handover_material m ON m.id = i.material_id
     WHERE i.package_id IN (${sqlIntList(packages.map((item) => item.id))})
       AND m.deleted_at IS NULL
     ORDER BY i.package_id, i.material_id`,
  );
  const byId = new Map(packages.map((item) => [item.id, item]));
  for (const row of itemRows) {
    byId.get(asNumber(row.package_id))?.items.push({
      name: asText(row.name),
      quantity: asNumber(row.quantity),
    });
  }

  return packages;
}
