const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

function refactorFile(filePath) {
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;
  
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  // Colors
  content = content.replace(/bg-\[\#0B2530\]/g, 'bg-gray-900');
  content = content.replace(/text-\[\#0B2530\]\/40/g, 'text-gray-500');
  content = content.replace(/text-\[\#0B2530\]\/55/g, 'text-gray-500');
  content = content.replace(/text-\[\#0B2530\]\/60/g, 'text-gray-500');
  content = content.replace(/text-\[\#0B2530\]/g, 'text-gray-900');
  content = content.replace(/border-\[\#0B2530\]/g, 'border-gray-800');

  content = content.replace(/bg-\[\#046A55\]/g, 'bg-gray-900');
  content = content.replace(/text-\[\#046A55\]/g, 'text-gray-900');
  content = content.replace(/border-\[\#046A55\]/g, 'border-gray-800');

  content = content.replace(/bg-\[\#1ABC9C\]/g, 'bg-gray-100');
  content = content.replace(/text-\[\#1ABC9C\]/g, 'text-gray-600');
  content = content.replace(/border-\[\#1ABC9C\]/g, 'border-gray-200');

  content = content.replace(/bg-\[\#F8F9FA\]/g, 'bg-gray-50');
  content = content.replace(/border-\[\#E2E8F0\]/g, 'border-gray-200');

  // Typography
  content = content.replace(/font-black uppercase tracking-widest/g, 'font-medium text-xs text-gray-500 uppercase tracking-wide');
  content = content.replace(/font-black uppercase tracking-wider/g, 'font-medium text-sm text-gray-900');
  content = content.replace(/font-black uppercase/g, 'font-medium uppercase tracking-wide text-gray-500');
  content = content.replace(/font-black/g, 'font-semibold');
  content = content.replace(/font-bold/g, 'font-medium');
  content = content.replace(/tracking-\[0.1em\]/g, 'tracking-normal');
  content = content.replace(/tracking-widest/g, 'tracking-wider');
  content = content.replace(/tracking-wider/g, 'tracking-normal'); // soften large tracking

  // Border Radius
  content = content.replace(/rounded-\[32px\]/g, 'rounded-2xl');
  content = content.replace(/rounded-\[28px\]/g, 'rounded-2xl');
  content = content.replace(/rounded-\[24px\]/g, 'rounded-xl');
  content = content.replace(/rounded-3xl/g, 'rounded-xl');

  // Shadows
  content = content.replace(/shadow-2xl/g, 'shadow-lg');
  content = content.replace(/shadow-xl/g, 'shadow-md');

  // Specific structural tweaks
  content = content.replace(/border-2/g, 'border');

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Refactored:', filePath);
  }
}

walkDir(path.join(__dirname, 'src', 'components'), refactorFile);
walkDir(path.join(__dirname, 'src', 'pages'), refactorFile); // if any
console.log('Refactoring complete.');
