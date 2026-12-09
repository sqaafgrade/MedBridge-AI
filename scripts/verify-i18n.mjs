import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const dictionaries = ['en', 'hi'].map((language) =>
  JSON.parse(fs.readFileSync(`src/lib/i18n/${language}.json`, 'utf8')),
);
const [en, hi] = dictionaries;
const problems = [];
const placeholders = (value) =>
  [...value.matchAll(/\{\{(\w+)\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');
for (const key of new Set([...Object.keys(en), ...Object.keys(hi)])) {
  if (!en[key] || !hi[key]) problems.push(`Missing or empty translation: ${key}`);
  else if (placeholders(en[key]) !== placeholders(hi[key]))
    problems.push(`Interpolation mismatch: ${key}`);
}
function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) scan(file);
    else if (/\.tsx?$/.test(file)) {
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      function visit(node) {
        if (
          ts.isCallExpression(node) &&
          node.expression.getText(source) === 't' &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          const key = node.arguments[0].text;
          if (!(key in en)) problems.push(`Missing key ${key} in ${file}`);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
}
scan('src');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `Validated ${Object.keys(en).length} English/Hindi entries, interpolation parity and all literal translation references.`,
  );
