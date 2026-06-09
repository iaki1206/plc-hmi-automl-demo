const fs = require('fs');
const path = require('path');

const targetFile = path.resolve(__dirname, 'client/src/pages/Home.tsx');
let content = fs.readFileSync(targetFile, 'utf8');
let lines = content.split('\n');

// We need to remove the following sections:
// 1. twinPreviewVal
// 2. 6 Navigation Cards Grid
// 3. Fake CVEs

const newLines = [];
let skipMode = false;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];

  // 1. twinPreviewVal
  if (line.includes('// Simulated live values for Digital Twin preview')) {
    skipMode = 'twin';
    continue;
  }
  if (skipMode === 'twin' && line.includes('  }, []);')) {
    skipMode = false;
    continue;
  }

  // 2. 6 Navigation Cards Grid
  if (line.includes('{/* 6 Navigation Cards Grid */}')) {
    skipMode = 'navgrid';
    continue;
  }
  if (skipMode === 'navgrid') {
    // Wait for the end of the grid:
    // The grid div closes before {/* Critical Asset Outage Context (New) */}
    if (line.includes('{/* Critical Asset Outage Context (New) */}')) {
      skipMode = false;
      // Also, we skipped the closing div of the grid, let's keep it clean
      // Actually, Critical Asset Outage is exactly the next comment. 
      // We push the line.
      newLines.push(line);
      continue;
    }
    continue;
  }

  // 3. Fake CVEs
  if (line.includes('const vulns =')) {
    // We are inside the IIFE for table body
    // Let's rewrite this part
    skipMode = 'cves';
    newLines.push('                      const vulns = vulnerabilities && vulnerabilities.length > 0 ? vulnerabilities : [];');
    newLines.push('                      if (vulns.length === 0) {');
    newLines.push('                        return (');
    newLines.push('                          <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground text-xs py-8">No critical vulnerabilities detected.</TableCell></TableRow>');
    newLines.push('                        );');
    newLines.push('                      }');
    continue;
  }
  if (skipMode === 'cves') {
    if (line.includes('return vulns.slice(0, 5).map')) {
      skipMode = false;
      newLines.push(line);
    }
    continue;
  }

  if (!skipMode) {
    newLines.push(line);
  }
}

fs.writeFileSync(targetFile, newLines.join('\n'), 'utf8');
console.log('Done cleaning up Home.tsx');
