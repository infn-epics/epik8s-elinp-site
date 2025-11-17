#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Extract metadata from start.log file
 */
function extractIocMetadata(startLogPath) {
    const metadata = {};
    if (fs.existsSync(startLogPath)) {
        const content = fs.readFileSync(startLogPath, 'utf8');
        const lines = content.split('\n');
        for (const line of lines) {
            if (line.includes(':')) {
                const [key, ...valueParts] = line.split(':');
                metadata[key.trim()] = valueParts.join(':').trim();
            }
        }
    }
    return metadata;
}

/**
 * Convert URLs in text to markdown links
 */
function makeUrlsClickable(text) {
    const urlPattern = /(https?:\/\/[^\s]+)/g;
    return text.replace(urlPattern, '[$1]($1)');
}

/**
 * Generate IOC documentation pages
 */
function main(iocinfoDir, controlDir) {
    // Get all IOC directories
    const iocDirs = fs.readdirSync(iocinfoDir)
        .filter(d => fs.statSync(path.join(iocinfoDir, d)).isDirectory());

    for (const iocName of iocDirs) {
        const iocPath = path.join(iocinfoDir, iocName);
        const startLog = path.join(iocPath, 'start.log');
        
        // Extract metadata
        const metadata = extractIocMetadata(startLog);
        const devgroup = metadata['IOC Device Group'] || 'other';
        const iocAsset = metadata['IOC Asset'] || '';
        
        // Read start.log
        let startLogContent = '';
        if (fs.existsSync(startLog)) {
            startLogContent = makeUrlsClickable(fs.readFileSync(startLog, 'utf8'));
        }
        
        // Find YAML file
        const yamlFiles = fs.readdirSync(iocPath).filter(f => f.endsWith('.yaml'));
        let yamlContent = '';
        
        if (yamlFiles.length > 0) {
            const yamlPath = path.join(iocPath, yamlFiles[0]);
            yamlContent = fs.readFileSync(yamlPath, 'utf8');
        }
        
        // Read st.cmd if present
        let stcmdContent = '';
        const stcmdPath = path.join(iocPath, 'st.cmd');
        if (fs.existsSync(stcmdPath)) {
            stcmdContent = fs.readFileSync(stcmdPath, 'utf8');
        }
        
        // Read pvlist.txt
        let pvlistContent = '';
        let pvCount = 0;
        const pvlistPath = path.join(iocPath, 'pvlist.txt');
        if (fs.existsSync(pvlistPath)) {
            pvlistContent = fs.readFileSync(pvlistPath, 'utf8');
            pvCount = pvlistContent.trim().split('\n').filter(line => line.trim()).length;
        }
        
        // Generate markdown file
        const mdPath = path.join(controlDir, `${iocName}.md`);
        
        // Build navigation links
        const navLinks = [];
        if (iocAsset) {
            navLinks.push(`- [IOC Asset Documentation](${iocAsset})`);
        }
        navLinks.push('- [Start Log](#startlog)');
        if (yamlContent) {
            navLinks.push('- [Configuration (YAML)](#yaml)');
        }
        if (stcmdContent) {
            navLinks.push('- [EPICS st.cmd](#stcmd)');
        }
        if (pvlistContent) {
            navLinks.push(`- [Process Variables (${pvCount})](#pvlist)`);
        }
        
        let yamlSection = '';
        if (yamlContent) {
            yamlSection = `
## Configuration (YAML) {#yaml}

\`\`\`yaml
${yamlContent}
\`\`\`
`;
        }
        
        let stcmdSection = '';
        if (stcmdContent) {
            stcmdSection = `
## EPICS st.cmd {#stcmd}

\`\`\`bash
${stcmdContent}
\`\`\`
`;
        }
        
        let pvlistSection = '';
        if (pvlistContent) {
            pvlistSection = `
## Process Variables (${pvCount}) {#pvlist}

\`\`\`text
${pvlistContent}
\`\`\`
`;
        }
        
        const mdContent = `---
title: "${iocName}"
linkTitle: "${iocName}"
weight: 10
devgroup: "${devgroup}"
type: docs
---

## Quick Navigation

${navLinks.join('\n')}

## Start Log {#startlog}

\`\`\`
${startLogContent}
\`\`\`
${yamlSection}${stcmdSection}${pvlistSection}
`;
        
        // Ensure control directory exists
        if (!fs.existsSync(controlDir)) {
            fs.mkdirSync(controlDir, { recursive: true });
        }
        
        fs.writeFileSync(mdPath, mdContent);
        
        const assetInfo = iocAsset ? ` | Asset: ${iocAsset.substring(0, 40)}...` : '';
        console.log(`Updated: ${mdPath} (PVs: ${pvCount})${assetInfo}`);
    }

    console.log('Done!');
}

// Parse command line arguments
if (require.main === module) {
    const args = process.argv.slice(2);
    let iocinfoDir = 'static/iocinfo';
    let controlDir = 'content/control';
    
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--iocinfo-dir' && i + 1 < args.length) {
            iocinfoDir = args[i + 1];
            i++;
        } else if (args[i] === '--control-dir' && i + 1 < args.length) {
            controlDir = args[i + 1];
            i++;
        } else if (args[i] === '--help' || args[i] === '-h') {
            console.log('Usage: node iocinfo.js [options]');
            console.log('');
            console.log('Options:');
            console.log('  --iocinfo-dir <path>   Directory containing IOC information (default: static/iocinfo)');
            console.log('  --control-dir <path>   Output directory for control documentation (default: content/control)');
            console.log('  --help, -h             Show this help message');
            process.exit(0);
        }
    }
    
    main(iocinfoDir, controlDir);
}

module.exports = { main, extractIocMetadata, makeUrlsClickable };
