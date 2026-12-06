/**
 * react-scripts@3.2.0 pins html-webpack-plugin@4.0.0-beta.5, which calls
 * require("html-minifier").minify(). That dependency is overridden to
 * html-minifier-terser@7.2.0 (CJS, same minify(html, options) contract, result
 * is a promise that HtmlWebpackPlugin already wraps in Promise.resolve).
 *
 * html-minifier-terser@7.2.0 is still affected by GHSA-9wmg-23wv-h297:
 * the custom-fragment whitespace split and the trailing-whitespace scan in
 * collapseWhitespace are both quadratic. Upstream PR
 * terser/html-minifier-terser#245 is unreleased, so this postinstall applies
 * the linear equivalents. Idempotent.
 */
"use strict";

var fs = require("fs");
var path = require("path");

var SPLIT_NEEDLE =
  "ignoredCustomMarkupChunks.push(/^(\\s*)[\\s\\S]*?(\\s*)$/.exec(match));";
var SPLIT_REPLACEMENT = [
  "var leadingWs = match.length - match.trimStart().length;",
  "var trailingWs = leadingWs === match.length ? 0 : match.length - match.trimEnd().length;",
  "ignoredCustomMarkupChunks.push([match, match.slice(0, leadingWs), trailingWs ? match.slice(match.length - trailingWs) : '']); // GHSA-9wmg-23wv-h297",
].join("\n");

var MIN_SPLIT_NEEDLE =
  "h.push(/^(\\s*)[\\s\\S]*?(\\s*)$/.exec(n))";
var MIN_SPLIT_REPLACEMENT =
  "h.push((function(match){var leadingWs=match.length-match.trimStart().length;var trailingWs=leadingWs===match.length?0:match.length-match.trimEnd().length;return [match,match.slice(0,leadingWs),trailingWs?match.slice(match.length-trailingWs):''];})(n)) /* GHSA-9wmg-23wv-h297 */";

var TRIM_RE =
  /str = str\.replace\(\/\[ \\n\\r\\t\\f\\xA0\]\+\$\/, function \(spaces\) \{\s*const conservative = !lineBreakAfter && options\.conservativeCollapse;\s*if \(conservative && spaces === '\\t'\) \{\s*return '\\t';\s*\}\s*return spaces\.replace\(\/\[\^\\xA0\]\+\(\\xA0\+\)\/g, ' \$1'\)\.replace\(\/\[\^\\xA0\]\+\$\/, ''\) \|\| \(conservative \? ' ' : ''\);\s*\}\);/g;

var TRIM_REPLACEMENT = [
  "var trimEnd = str.length;",
  "while (trimEnd > 0) {",
  "  var trimCh = str.charAt(trimEnd - 1);",
  "  if (trimCh !== ' ' && trimCh !== '\\n' && trimCh !== '\\r' && trimCh !== '\\t' && trimCh !== '\\f' && trimCh !== '\\xA0') break;",
  "  trimEnd--;",
  "}",
  "if (trimEnd < str.length) {",
  "  var trailingSpaces = str.slice(trimEnd);",
  "  var conservativeTrim = !lineBreakAfter && options.conservativeCollapse;",
  "  var trimmedTrailing = (conservativeTrim && trailingSpaces === '\\t') ? '\\t' : (trailingSpaces.replace(/[^\\xA0]+(\\xA0+)/g, ' $1').replace(/[^\\xA0]+$/, '') || (conservativeTrim ? ' ' : ''));",
  "  str = str.slice(0, trimEnd) + trimmedTrailing; // GHSA-9wmg-23wv-h297",
  "}",
].join("\n");

var MIN_TRIM_NEEDLE =
  'e.replace(/[ \\n\\r\\t\\f\\xA0]+$/,(function(e){const n=!a&&t.conservativeCollapse;return n&&"\\t"===e?"\\t":e.replace(/[^\\xA0]+(\\xA0+)/g," $1").replace(/[^\\xA0]+$/,"")||(n?" ":"")}))';
var MIN_TRIM_REPLACEMENT =
  '(function(){var trimEnd=e.length;while(trimEnd>0){var trimCh=e.charAt(trimEnd-1);if(trimCh!==" "&&trimCh!=="\\n"&&trimCh!=="\\r"&&trimCh!=="\\t"&&trimCh!=="\\f"&&trimCh!=="\\xA0")break;trimEnd--;}if(trimEnd===e.length)return e;var trailingSpaces=e.slice(trimEnd);var conservativeTrim=!a&&t.conservativeCollapse;var trimmedTrailing=(conservativeTrim&&trailingSpaces==="\\t")?"\\t":(trailingSpaces.replace(/[^\\xA0]+(\\xA0+)/g," $1").replace(/[^\\xA0]+$/,"")||(conservativeTrim?" ":""));return e.slice(0,trimEnd)+trimmedTrailing;})() /* GHSA-9wmg-23wv-h297 */';

var VULNERABLE_TRIM = "/[ \\n\\r\\t\\f\\xA0]+$/";
var VULNERABLE_SPLIT = "/^(\\s*)[\\s\\S]*?(\\s*)$/";

function walk(dir, found, inside) {
  var entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    return;
  }
  entries.forEach(function (entry) {
    if (entry.name === ".bin") {
      return;
    }
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      var nextInside = inside || entry.name === "html-minifier";
      if (!inside && entry.name !== "node_modules" && entry.name !== "html-minifier") {
        var nested = path.join(full, "node_modules");
        if (fs.existsSync(nested)) {
          walk(nested, found, false);
        }
        return;
      }
      walk(full, found, nextInside);
      return;
    }
    if (inside && entry.isFile()) {
      found.push(full);
    }
  });
}

function patchFile(file) {
  var source = fs.readFileSync(file, "utf8");
  var next = source;
  if (next.indexOf(SPLIT_NEEDLE) !== -1) {
    next = next.split(SPLIT_NEEDLE).join(SPLIT_REPLACEMENT);
  }
  if (next.indexOf(MIN_SPLIT_NEEDLE) !== -1) {
    next = next.split(MIN_SPLIT_NEEDLE).join(MIN_SPLIT_REPLACEMENT);
  }
  next = next.replace(TRIM_RE, TRIM_REPLACEMENT);
  if (next.indexOf(MIN_TRIM_NEEDLE) !== -1) {
    next = next.split(MIN_TRIM_NEEDLE).join(MIN_TRIM_REPLACEMENT);
  }
  if (next !== source) {
    fs.writeFileSync(file, next);
  }
  return next;
}

function main() {
  var root = path.join(__dirname, "..", "node_modules");
  if (!fs.existsSync(root)) {
    console.warn("patch-html-minifier-redos: node_modules is missing, skipping");
    return;
  }
  var files = [];
  walk(root, files, false);
  if (files.length === 0) {
    console.warn("patch-html-minifier-redos: html-minifier is not installed, skipping");
    return;
  }
  var protectedCount = 0;
  var stillVulnerable = [];
  files.forEach(function (file) {
    var patched = patchFile(file);
    var hasMarker = patched.indexOf("GHSA-9wmg-23wv-h297") !== -1;
    var vulnerable = patched.indexOf(VULNERABLE_SPLIT) !== -1 || patched.indexOf(VULNERABLE_TRIM) !== -1;
    if (hasMarker) {
      protectedCount += 1;
    }
    if (vulnerable) {
      stillVulnerable.push(file);
    }
  });
  if (protectedCount === 0 || stillVulnerable.length > 0) {
    console.error("patch-html-minifier-redos: GHSA-9wmg-23wv-h297 patch did not apply cleanly");
    stillVulnerable.forEach(function (file) {
      console.error("  still vulnerable: " + file);
    });
    process.exit(1);
  }
  console.log("patch-html-minifier-redos: protected " + protectedCount + " file(s)");
}

main();
