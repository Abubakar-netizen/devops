const fs = require('fs');
const path = require('path');
function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else if (file.endsWith('.jsx')) {
            results.push(file);
        }
    });
    return results;
}
const files = walk('c:/Users/Rehman Computers/Desktop/Eitmaad Engineering/Productive Timer/TaskManager/src/View/Pages');
files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;
    
    // Fix the broken replacements
    if (content.includes('userId=')) {
        content = content.replace(/userId=\/g, 'userId=\\');
        changed = true;
    }
    if (content.includes('userId=,')) {
        content = content.replace(/userId=,\/g, 'userId=\\,\');
        changed = true;
    }
    if (content.includes('userId="')) {
        content = content.replace(/userId="/g, 'userId="');
        changed = true;
    }
    if (content.includes('userId=')) {
        // Find any 'userId=' right before closing backtick or similar
        content = content.replace(/userId=\/g, 'userId=\\');
        content = content.replace(/userId=\}\/g, 'userId=\\\}');
        changed = true;
    }
    if (content.includes('employeeId=\')) {
        content = content.replace(/employeeId=\/g, 'employeeId=\\');
        changed = true;
    }
    if (content.includes('/tasks/\')) {
        content = content.replace(/\/tasks\/\/g, '/tasks/\\');
        changed = true;
    }

    // Finally apply the change safely
    fs.writeFileSync(file, content);
    if (changed) console.log('Fixed ' + file);
});
