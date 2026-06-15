import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const roots = ["src/app", "src/components"];
const files = roots.flatMap((root) => collectTsxFiles(root));
const findings = [];

for (const file of files) {
  const sourceText = fs.readFileSync(file, "utf8");
  const source = ts.createSourceFile(
    file,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  walk(source, (node) => {
    if (
      !ts.isJsxOpeningElement(node) &&
      !ts.isJsxSelfClosingElement(node)
    ) {
      return;
    }
    const tag = node.tagName.getText(source);
    if (tag !== "button" && tag !== "Button") return;

    const attributes = new Set(
      node.attributes.properties
        .filter(ts.isJsxAttribute)
        .map((attribute) => attribute.name.getText(source)),
    );
    const actionable =
      attributes.has("onClick") ||
      attributes.has("asChild") ||
      attributes.has("disabled") ||
      attributes.has("formAction") ||
      hasSubmitType(node, source);
    if (!actionable) {
      report(file, source, node, `${tag} has no action, link, submit type, or explicit disabled state.`);
    }

    if (
      tag === "Button" &&
      !attributes.has("asChild") &&
      hasInteractiveParent(node, source)
    ) {
      report(file, source, node, "Button is nested inside a link; use Button asChild.");
    }
  });
}

if (findings.length > 0) {
  console.error("Control audit failed:\n");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}

console.log(`Control audit passed (${files.length} TSX files).`);

function collectTsxFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectTsxFiles(target);
    return entry.isFile() && entry.name.endsWith(".tsx") ? [target] : [];
  });
}

function walk(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => walk(child, visitor));
}

function hasSubmitType(node, source) {
  return node.attributes.properties.some(
    (property) =>
      ts.isJsxAttribute(property) &&
      property.name.getText(source) === "type" &&
      property.initializer &&
      ts.isStringLiteral(property.initializer) &&
      property.initializer.text === "submit",
  );
}

function hasInteractiveParent(node, source) {
  let current = node.parent;
  while (current) {
    if (ts.isJsxElement(current)) {
      const tag = current.openingElement.tagName.getText(source);
      if (tag === "a" || tag === "Link") return true;
    }
    current = current.parent;
  }
  return false;
}

function report(file, source, node, message) {
  const position = source.getLineAndCharacterOfPosition(node.getStart(source));
  findings.push(`${file}:${position.line + 1}:${position.character + 1} ${message}`);
}
