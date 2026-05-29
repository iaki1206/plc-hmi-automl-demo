import fs from 'node:fs';
import path from 'node:path';

const dir = process.cwd();
const files = [];

function walk(currentDir) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile() && (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx') || fullPath.endsWith('.md'))) {
      files.push(fullPath);
    }
  }
}
walk(dir);

let fixedCount = 0;
for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  if (content.includes('â€”')) {
    content = content.replace(/â€”/g, '—');
    fs.writeFileSync(file, content, 'utf-8');
    console.log('Fixed', path.relative(dir, file));
    fixedCount++;
  }
}
console.log('Total fixed:', fixedCount);
