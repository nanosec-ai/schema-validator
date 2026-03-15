export interface ValidateSchemaInput {
  schema_old?: string;
  schema_new: string;
  mode?: string;
}

export interface BreakingChange {
  type: "field_removed" | "field_required_added" | "type_changed" | "enum_removed";
  path: string;
  description: string;
  severity: "breaking" | "warning" | "info";
}

export interface ValidateSchemaOutput {
  is_valid: boolean;
  breaking_changes: BreakingChange[];
  warnings: string[];
  summary: string;
}
