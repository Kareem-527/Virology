const fs = require('fs');

function buildHTML() {
    console.log("Reading data.txt...");
    const raw = fs.readFileSync('data.txt', 'utf8');
    
    // Clean headers and footers from OCR if any slipped through
    let lines = raw.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('==') && !l.includes('Faculty of Veterinary Medicine'));
    let cleaned = lines.join(' ');
    
    // Split into question blocks
    let qBlocks = cleaned.split(/Q\d+\.\s*/).filter(b => b.trim());
    let questions = [];

    qBlocks.forEach((block, index) => {
        let num = index + 1;

        let aIdx = block.indexOf('A. ');
        if (aIdx === -1) return;

        let qText = block.substring(0, aIdx).trim();
        let bIdx = block.indexOf('B. ', aIdx);
        let cIdx = block.indexOf('C. ', bIdx);
        let dIdx = block.indexOf('D. ', cIdx);

        if(bIdx === -1 || cIdx === -1 || dIdx === -1) return;

        let optA = block.substring(aIdx + 3, bIdx).trim();
        let optB = block.substring(bIdx + 3, cIdx).trim();
        let optC = block.substring(cIdx + 3, dIdx).trim();
        let optD = block.substring(dIdx + 3).trim();

        let ans = -1;
        if (optA.includes('✓')) { ans = 0; optA = optA.replace(/[✓]/g, '').trim(); }
        if (optB.includes('✓')) { ans = 1; optB = optB.replace(/[✓]/g, '').trim(); }
        if (optC.includes('✓')) { ans = 2; optC = optC.replace(/[✓]/g, '').trim(); }
        if (optD.includes('✓')) { ans = 3; optD = optD.replace(/[✓]/g, '').trim(); }

        // Hard overrides per user instructions:
        if (num === 36) { ans = 2; }
        if (num === 37) { qText = qText.replace(/orange/gi, 'red'); ans = 2; }
        if (num === 38) { ans = 3; optB = optB.replace(/[✓]/g, '').trim(); }
        if (num === 39) { qText = qText.replace(/orange/gi, 'red'); ans = 3; optD = optD.replace(/[✓]/g, '').trim(); }

        questions.push({
            id: num,
            q: qText,
            options: [optA, optB, optC, optD],
            a: ans
        });
    });

    console.log(`Parsed ${questions.length} questions correctly.`);

    const cssContent = fs.readFileSync('style.css', 'utf8');
    const jsContent = fs.readFileSync('app.js', 'utf8');

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Virology Exam Prep Platform</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <!-- Ionicons for beautiful simple icons without external frameworks -->
    <script type="module" src="https://unpkg.com/ionicons@7.1.0/dist/ionicons/ionicons.esm.js"></script>
    <script nomodule src="https://unpkg.com/ionicons@7.1.0/dist/ionicons/ionicons.js"></script>
    <style>
        ${cssContent}
    </style>
</head>
<body>
    <div class="app-container" id="app"></div>
    <script>
        window.VIROLOGY_QUESTIONS = ${JSON.stringify(questions)};
        ${jsContent}
    </script>
</body>
</html>`;

    console.log("Writing standalone index.html...");
    fs.writeFileSync('index.html', htmlContent);
    console.log("Done building standalone index.html!");

    // Clean up dev files
    const toRemove = ['data.txt', 'app.js', 'style.css', 'build.js', 'src/App.tsx', 'src/main.tsx', 'src/index.css', 'vite.config.ts', 'tsconfig.json'];
    toRemove.forEach(f => {
        try { if(fs.existsSync(f)) fs.unlinkSync(f); } catch(e){}
    });
}

buildHTML();
