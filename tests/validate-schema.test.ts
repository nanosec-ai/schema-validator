import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname2 = dirname(fileURLToPath(import.meta.url));

const { createMock } = vi.hoisted(() => {
  const createMock = vi.fn();
  return { createMock };
});

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: class Anthropic {
      messages = { create: createMock };
    },
  };
});

import { handleValidateSchema } from "../src/tools/validate-schema.js";
import type { ValidateSchemaOutput } from "../src/types/index.js";

interface FixtureData {
  old: object;
  new: object;
}

function loadFixture(name: string): FixtureData {
  const raw = readFileSync(join(__dirname2, "fixtures", name), "utf-8");
  return JSON.parse(raw) as FixtureData;
}

function mockResponse(output: ValidateSchemaOutput) {
  createMock.mockResolvedValueOnce({
    content: [{ type: "text", text: JSON.stringify(output) }],
  });
}

describe("validate_schema", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("identical schemas returns no breaking changes", async () => {
    const fixture = loadFixture("identical_schemas.json");
    const expected: ValidateSchemaOutput = {
      is_valid: true,
      breaking_changes: [],
      warnings: [],
      summary: "Schemas are identical. No breaking changes detected.",
    };
    mockResponse(expected);

    const result = await handleValidateSchema({
      schema_old: JSON.stringify(fixture.old),
      schema_new: JSON.stringify(fixture.new),
    });

    expect(result.is_valid).toBe(true);
    expect(result.breaking_changes).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("added required field returns breaking change", async () => {
    const fixture = loadFixture("added_required_field.json");
    const expected: ValidateSchemaOutput = {
      is_valid: false,
      breaking_changes: [
        {
          type: "field_required_added",
          path: "$.required.phone",
          description: "New required field 'phone' added to request body. Existing clients do not send this field and will receive validation errors.",
          severity: "breaking",
        },
      ],
      warnings: [],
      summary: "Breaking change: new required field 'phone' added. Existing clients will fail validation.",
    };
    mockResponse(expected);

    const result = await handleValidateSchema({
      schema_old: JSON.stringify(fixture.old),
      schema_new: JSON.stringify(fixture.new),
    });

    expect(result.is_valid).toBe(false);
    expect(result.breaking_changes.length).toBeGreaterThanOrEqual(1);
    expect(result.breaking_changes.some((c) => c.type === "field_required_added")).toBe(true);
    expect(result.breaking_changes.some((c) => c.severity === "breaking")).toBe(true);
  });

  it("removed enum value returns breaking change", async () => {
    const fixture = loadFixture("removed_enum_value.json");
    const expected: ValidateSchemaOutput = {
      is_valid: false,
      breaking_changes: [
        {
          type: "enum_removed",
          path: "$.properties.status.enum",
          description: "Enum value 'archived' removed from status field. Clients that send or expect 'archived' will break.",
          severity: "breaking",
        },
      ],
      warnings: [],
      summary: "Breaking change: enum value 'archived' removed from status field.",
    };
    mockResponse(expected);

    const result = await handleValidateSchema({
      schema_old: JSON.stringify(fixture.old),
      schema_new: JSON.stringify(fixture.new),
    });

    expect(result.is_valid).toBe(false);
    expect(result.breaking_changes.length).toBeGreaterThanOrEqual(1);
    expect(result.breaking_changes.some((c) => c.type === "enum_removed")).toBe(true);
    expect(result.breaking_changes.some((c) => c.severity === "breaking")).toBe(true);
  });

  it("type widening returns info (non-breaking)", async () => {
    const fixture = loadFixture("type_widening.json");
    const expected: ValidateSchemaOutput = {
      is_valid: true,
      breaking_changes: [
        {
          type: "type_changed",
          path: "$.properties.score",
          description: "Type widened from 'integer' to 'number'. Existing integer values are still valid numbers. Clients may receive float values where they previously expected integers.",
          severity: "info",
        },
      ],
      warnings: ["Clients parsing 'score' as integer may encounter floating-point values."],
      summary: "Non-breaking type widening from integer to number on 'score' field.",
    };
    mockResponse(expected);

    const result = await handleValidateSchema({
      schema_old: JSON.stringify(fixture.old),
      schema_new: JSON.stringify(fixture.new),
    });

    expect(result.is_valid).toBe(true);
    expect(result.breaking_changes.length).toBeGreaterThanOrEqual(1);
    expect(result.breaking_changes.some((c) => c.type === "type_changed")).toBe(true);
    expect(result.breaking_changes.some((c) => c.severity === "info")).toBe(true);
  });

  it("validates output schema structure", async () => {
    const expected: ValidateSchemaOutput = {
      is_valid: false,
      breaking_changes: [
        {
          type: "field_removed",
          path: "$.properties.legacy_id",
          description: "Field 'legacy_id' removed from schema. Clients referencing this field will get undefined.",
          severity: "breaking",
        },
      ],
      warnings: ["Consider a deprecation period before removing fields."],
      summary: "One breaking change detected: field removal.",
    };
    mockResponse(expected);

    const result = await handleValidateSchema({
      schema_new: '{"type":"object","properties":{"name":{"type":"string"}}}',
    });

    expect(result).toHaveProperty("is_valid");
    expect(result).toHaveProperty("breaking_changes");
    expect(result).toHaveProperty("warnings");
    expect(result).toHaveProperty("summary");
    expect(typeof result.is_valid).toBe("boolean");
    expect(Array.isArray(result.breaking_changes)).toBe(true);
    expect(Array.isArray(result.warnings)).toBe(true);
    expect(typeof result.summary).toBe("string");

    for (const change of result.breaking_changes) {
      expect(change).toHaveProperty("type");
      expect(change).toHaveProperty("path");
      expect(change).toHaveProperty("description");
      expect(change).toHaveProperty("severity");
      expect(["field_removed", "field_required_added", "type_changed", "enum_removed"]).toContain(change.type);
      expect(["breaking", "warning", "info"]).toContain(change.severity);
    }
  });
});
