// The CLI requires Node 22 for JSON.parse's primitive source context.
// Reject decimals rounded into integers and duplicate members hidden by JSON.parse.
export function parseRegister(text: string): unknown {
  let properties = 0;
  const data: unknown = JSON.parse(text, (_key: string, value: unknown, context?: { source?: string }) => {
    if (typeof value === "number" && !/^\d+$/.test(context?.source ?? "")) {
      throw new Error("Use integer literals for cents and basis points.");
    }
    if (value && typeof value === "object" && !Array.isArray(value)) properties += Object.keys(value).length;
    return value;
  });
  // With valid JSON, each unquoted colon starts exactly one object value.
  let quoted = false, members = 0;
  for (let i = 0; i < text.length; i++) {
    if (quoted && text[i] === "\\") i++;
    else if (text[i] === '"') quoted = !quoted;
    else if (!quoted && text[i] === ":") members++;
  }
  if (members !== properties) throw new Error("Duplicate JSON field.");
  return data;
}
