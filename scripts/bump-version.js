#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const APP_JSON_PATH = path.join(ROOT_DIR, 'app.json');
const BUILD_GRADLE_PATH = path.join(ROOT_DIR, 'android', 'app', 'build.gradle');
const VALID_MODES = new Set(['patch', 'minor', 'major', 'code', 'none']);

/**
 * Parse CLI arguments and BUMP environment variable.
 * @param {string[]} argv
 * @returns {{ mode: string, dryRun: boolean }}
 */
function parseArgs(argv) {
  let dryRun = false;
  let cliMode = null;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else if (cliMode === null) {
      cliMode = arg.trim().toLowerCase();
    } else {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }
  }

  const envMode = process.env.BUMP ? process.env.BUMP.trim().toLowerCase() : null;
  const mode = cliMode || envMode || 'patch';

  if (!VALID_MODES.has(mode)) {
    throw new Error(
      `Invalid bump mode "${mode}". Expected one of: patch, minor, major, code, none.`
    );
  }

  return { mode, dryRun };
}

/**
 * Compute the next semver string for the given bump mode.
 * @param {string} currentVersion
 * @param {string} mode
 * @returns {string}
 */
function bumpSemver(currentVersion, mode) {
  if (mode === 'code' || mode === 'none') {
    return currentVersion;
  }

  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(currentVersion);
  if (!match) {
    throw new Error(`Invalid semver version "${currentVersion}" in app.json (expected X.Y.Z).`);
  }

  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);

  if (mode === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (mode === 'minor') {
    minor += 1;
    patch = 0;
  } else if (mode === 'patch') {
    patch += 1;
  }

  return `${major}.${minor}.${patch}`;
}

/**
 * Find the character range [start, end) of the `defaultConfig { ... }` block.
 * @param {string} gradleContent
 * @returns {{ start: number, end: number }}
 */
function findDefaultConfigBlock(gradleContent) {
  const headerMatch = /\bdefaultConfig\s*\{/.exec(gradleContent);
  if (!headerMatch) {
    throw new Error('Could not find defaultConfig block in android/app/build.gradle.');
  }

  const openBraceIndex = gradleContent.indexOf('{', headerMatch.index);
  let depth = 0;
  for (let i = openBraceIndex; i < gradleContent.length; i += 1) {
    const ch = gradleContent[i];
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return { start: headerMatch.index, end: i + 1 };
      }
    }
  }

  throw new Error('Unbalanced braces in defaultConfig block of android/app/build.gradle.');
}

/**
 * Update versionCode and versionName inside the defaultConfig block only.
 * @param {string} gradleContent
 * @param {number} newVersionCode
 * @param {string} newVersionName
 * @returns {string}
 */
function updateBuildGradle(gradleContent, newVersionCode, newVersionName) {
  const { start, end } = findDefaultConfigBlock(gradleContent);
  const block = gradleContent.slice(start, end);

  let codeReplaced = false;
  let updatedBlock = block.replace(
    /^([ \t]*versionCode[ \t]+)\d+([ \t]*\r?$)/m,
    (_, prefix, suffix) => {
      codeReplaced = true;
      return `${prefix}${newVersionCode}${suffix}`;
    }
  );
  if (!codeReplaced) {
    throw new Error('Could not find versionCode inside defaultConfig in android/app/build.gradle.');
  }

  let nameReplaced = false;
  updatedBlock = updatedBlock.replace(
    /^([ \t]*versionName[ \t]+)(["'])[^"']*\2([ \t]*\r?$)/m,
    (_, prefix, quote, suffix) => {
      nameReplaced = true;
      return `${prefix}${quote}${newVersionName}${quote}${suffix}`;
    }
  );
  if (!nameReplaced) {
    throw new Error('Could not find versionName inside defaultConfig in android/app/build.gradle.');
  }

  return gradleContent.slice(0, start) + updatedBlock + gradleContent.slice(end);
}

function main() {
  const { mode, dryRun } = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(APP_JSON_PATH)) {
    throw new Error(`Missing app.json at ${APP_JSON_PATH}`);
  }

  const appConfig = JSON.parse(fs.readFileSync(APP_JSON_PATH, 'utf8'));
  const oldVersion = appConfig?.expo?.version;
  const oldVersionCode = appConfig?.expo?.android?.versionCode;

  if (typeof oldVersion !== 'string') {
    throw new Error('Missing string expo.version in app.json.');
  }
  if (!Number.isInteger(oldVersionCode) || oldVersionCode < 0) {
    throw new Error('Missing non-negative integer expo.android.versionCode in app.json.');
  }

  const newVersion = bumpSemver(oldVersion, mode);
  const newVersionCode = oldVersionCode + 1;

  appConfig.expo.version = newVersion;
  appConfig.expo.android.versionCode = newVersionCode;
  const nextAppJson = `${JSON.stringify(appConfig, null, 2)}\n`;

  const updatedFiles = ['app.json'];
  let nextBuildGradle = null;

  if (fs.existsSync(BUILD_GRADLE_PATH)) {
    const currentBuildGradle = fs.readFileSync(BUILD_GRADLE_PATH, 'utf8');
    nextBuildGradle = updateBuildGradle(currentBuildGradle, newVersionCode, newVersion);
    updatedFiles.push('android/app/build.gradle');
  }

  if (!dryRun) {
    fs.writeFileSync(APP_JSON_PATH, nextAppJson, 'utf8');
    if (nextBuildGradle !== null) {
      fs.writeFileSync(BUILD_GRADLE_PATH, nextBuildGradle, 'utf8');
    }
  }

  const prefix = dryRun ? '[dry-run] ' : '';
  console.log(`${prefix}Bump mode: ${mode}`);
  console.log(`${prefix}version:     ${oldVersion} -> ${newVersion}`);
  console.log(`${prefix}versionCode: ${oldVersionCode} -> ${newVersionCode}`);
  console.log(
    `${prefix}${dryRun ? 'Would update' : 'Updated'} files: ${updatedFiles.join(', ')}`
  );
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
