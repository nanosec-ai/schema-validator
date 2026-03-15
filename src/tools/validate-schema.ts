import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "../prompt/system.js";
import type { ValidateSchemaInput, ValidateSchemaOutput } from "../types/index.js";

const client = new Anthropic();

function formatInput(input: ValidateSchemaInput): string {
  let prompt = "";
  if (input.schema_old) {
    prompt += `Old schema:\n\`\`\`json\n${input.schema_old}\n\`\`\`\n\n`;
  }
  prompt += `New schema:\n\`\`\`json\n${input.schema_new}\n\`\`\``;
  if (input.mode) {
    prompt += `\n\nValidation mode: ${input.mode}`;
  }
  return prompt;
}

function parseOutput(raw: string): ValidateSchemaOutput {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  return JSON.parse(cleaned) as ValidateSchemaOutput;
}

export async function handleValidateSchema(input: ValidateSchemaInput): Promise<ValidateSchemaOutput> {
  const msg = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: formatInput(input) }],
  });

  const raw = msg.content[0].type === "text" ? msg.content[0].text : "";
  return parseOutput(raw);
}
