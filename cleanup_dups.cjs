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

  content = content.replace(/text-gray-900 text-gray-600/g, 'text-gray-600');
  content = content.replace(/text-gray-600 text-gray-900/g, 'text-gray-900');
  content = content.replace(/text-gray-900 text-gray-400/g, 'text-gray-400');
  content = content.replace(/text-[#F8F9FA]/g, 'text-gray-50');
  content = content.replace(/border-\[#F8F9FA\]/g, 'border-gray-50');
  content = content.replace(/border-gray-150/g, 'border-gray-200');
  
  // Clean empty uppercase tracker
  content = content.replace(/text-xs font-semibold text-gray-900 uppercase tracking-wide/g, 'text-sm font-medium text-gray-900');
  
  content = content.replace(/uppercase tracking-normal/g, '');

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Cleaned duplicates:', filePath);
  }
}

walkDir(path.join(__dirname, 'src', 'components'), refactorFile);
