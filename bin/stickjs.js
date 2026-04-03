#!/usr/bin/env node

'use strict';

const fs   = require('fs');
const path = require('path');

// ── Registry ────────────────────────────────────────────────────────────────
const registry = require('./registry.json');
const COMPONENTS = registry.components;
const NAMES = Object.keys(COMPONENTS);

// ── Paths ───────────────────────────────────────────────────────────────────
const PKG_ROOT = path.join(__dirname, '..', 'stick-ui');   // source in npm package
const DEST     = path.resolve(process.cwd(), 'stick-ui');  // user's project

// ── ANSI helpers ────────────────────────────────────────────────────────────
const RESET = '\x1b[0m';
const BOLD  = '\x1b[1m';
const DIM   = '\x1b[2m';
const GREEN = '\x1b[32m';
const CYAN  = '\x1b[36m';
const YELLOW = '\x1b[33m';
const RED   = '\x1b[31m';

function green(s)  { return GREEN + s + RESET; }
function cyan(s)   { return CYAN + s + RESET; }
function yellow(s) { return YELLOW + s + RESET; }
function red(s)    { return RED + s + RESET; }
function dim(s)    { return DIM + s + RESET; }
function bold(s)   { return BOLD + s + RESET; }

// ── Helpers ─────────────────────────────────────────────────────────────────
function copyFile(src, dest) {
  const dir = path.dirname(dest);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
}

// ── Commands ────────────────────────────────────────────────────────────────

function showHelp() {
  console.log(`
${bold('stickjs')} — CLI for Stick.js UI components

${bold('Usage:')}
  npx stickjs ${cyan('list')}                       List available components
  npx stickjs ${cyan('add')} <name> [name...]        Add component(s) to ./stick-ui/
  npx stickjs ${cyan('add')} ${dim('--all')}                   Add all components
  npx stickjs ${cyan('add')} <name> ${dim('--force')}           Overwrite existing files
  npx stickjs ${cyan('add')} <name> ${dim('--template')}        Add full-page template instead of snippet

${bold('Options:')}
  ${dim('--help, -h')}    Show this help message
  ${dim('--all')}         Add every component
  ${dim('--force')}       Overwrite existing files without warning
  ${dim('--template')}    Copy full-page HTML template (ready to open in browser)

${bold('Examples:')}
  npx stickjs add dialog toast
  npx stickjs add dialog --template
  npx stickjs add --all --force
  npx stickjs add --all --template
`);
}

function listComponents() {
  console.log(`\n${bold('Available components')} ${dim('(' + NAMES.length + ')')}\n`);
  const maxLen = Math.max(...NAMES.map(n => n.length));
  for (const name of NAMES) {
    const entry = COMPONENTS[name];
    const plugin   = entry.plugin   ? yellow(' + plugin')   : '';
    const tmpl     = entry.template ? green(' + template')  : '';
    console.log(`  ${cyan(name.padEnd(maxLen))}  ${dim(entry.html)}${plugin}${tmpl}`);
  }
  console.log();
}

function addComponents(args) {
  const force    = args.includes('--force');
  const all      = args.includes('--all');
  const template = args.includes('--template');
  const names = all
    ? NAMES
    : args.filter(a => !a.startsWith('--'));

  if (names.length === 0) {
    console.log(red('\nError: specify at least one component name, or use --all\n'));
    console.log(`Run ${cyan('npx stickjs list')} to see available components.\n`);
    process.exit(1);
  }

  // Validate names
  const invalid = names.filter(n => !COMPONENTS[n]);
  if (invalid.length > 0) {
    console.log(red('\nUnknown component(s): ') + invalid.join(', '));
    console.log(`Run ${cyan('npx stickjs list')} to see available components.\n`);
    process.exit(1);
  }

  let added = 0;
  let skipped = 0;

  if (template) {
    // --template mode: copy full-page HTML templates
    const templateDest = path.resolve(process.cwd(), 'stick-ui', 'templates');

    for (const name of names) {
      const entry = COMPONENTS[name];

      if (!entry.template) {
        console.log(yellow('  ~ ') + name + dim(' (no template available)'));
        skipped++;
        continue;
      }

      const src  = path.join(PKG_ROOT, entry.template);
      const dest = path.join(templateDest, name + '.html');

      if (fs.existsSync(dest) && !force) {
        console.log(yellow('  ~ ') + 'templates/' + name + '.html' + dim(' (exists, use --force to overwrite)'));
        skipped++;
        continue;
      }

      copyFile(src, dest);
      console.log(green('  + ') + 'templates/' + name + '.html');
      added++;
    }

    console.log(`\n${bold('Done:')} ${green(added + ' template(s) added')}, ${yellow(skipped + ' skipped')}\n`);
    return;
  }

  // Default mode: copy component snippets
  // Copy CSS on first add (if not present)
  const cssSrc  = path.join(PKG_ROOT, registry.css);
  const cssDest = path.join(DEST, registry.css);
  if (!fs.existsSync(cssDest)) {
    copyFile(cssSrc, cssDest);
    console.log(green('  + ') + dim('stick-ui.css'));
  }

  for (const name of names) {
    const entry = COMPONENTS[name];

    // HTML file
    const htmlSrc  = path.join(PKG_ROOT, entry.html);
    const htmlDest = path.join(DEST, name + '.html');

    if (fs.existsSync(htmlDest) && !force) {
      console.log(yellow('  ~ ') + name + '.html' + dim(' (exists, use --force to overwrite)'));
      skipped++;
      continue;
    }

    copyFile(htmlSrc, htmlDest);
    console.log(green('  + ') + name + '.html');

    // Plugin file
    if (entry.plugin) {
      const pluginSrc  = path.join(PKG_ROOT, entry.plugin);
      const pluginDest = path.join(DEST, 'plugins', path.basename(entry.plugin));

      if (fs.existsSync(pluginDest) && !force) {
        console.log(yellow('  ~ ') + 'plugins/' + path.basename(entry.plugin) + dim(' (exists, use --force)'));
        skipped++;
      } else {
        copyFile(pluginSrc, pluginDest);
        console.log(green('  + ') + 'plugins/' + path.basename(entry.plugin));
      }
    }

    added++;
  }

  console.log(`\n${bold('Done:')} ${green(added + ' added')}, ${yellow(skipped + ' skipped')}\n`);
}

// ── Main ────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const command = args[0];

if (!command || command === '--help' || command === '-h') {
  showHelp();
} else if (command === 'list') {
  listComponents();
} else if (command === 'add') {
  addComponents(args.slice(1));
} else {
  console.log(red(`\nUnknown command: ${command}`));
  console.log(`Run ${cyan('npx stickjs --help')} for usage.\n`);
  process.exit(1);
}
