import fs from 'fs';
import path from 'path';

function walkDir(dir: string, callback: (path: string) => void) {
  fs.readdirSync(dir).forEach(f => {
    const dirPath = path.join(dir, f);
    const isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      if (f !== 'node_modules' && f !== '.git' && f !== 'dist') {
        walkDir(dirPath, callback);
      }
    } else {
      if (dirPath.endsWith('.ts') || dirPath.endsWith('.tsx') || dirPath.endsWith('.js') || dirPath.endsWith('.jsx')) {
        callback(dirPath);
      }
    }
  });
}

const termsToReplace = [
  { p: /relocation/g, r: "job placement" },
  { p: /Relocation/g, r: "Job Placement" },
  { p: /RELOCATION/g, r: "JOB PLACEMENT" },
  { p: /migrate/ig, r: "place" },
  { p: /migrating/ig, r: "placing" },
  { p: /migration/ig, r: "placement" }
];

walkDir('./src', (filePath) => {
  let content = fs.readFileSync(filePath, 'utf-8');
  let originalContent = content;
  
  for (const { p, r } of termsToReplace) {
    content = content.replace(p, r);
  }
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log(`Updated ${filePath}`);
  }
});
