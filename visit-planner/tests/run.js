#!/usr/bin/env node
"use strict";
const { spawnSync } = require("child_process");
const path = require("path");
const dir = __dirname;
function run(file) {
  const r = spawnSync(process.execPath, [path.join(dir, file)], { stdio: "inherit" });
  if (r.status) process.exit(r.status || 1);
}
run("unit.test.js");
run("privacy.test.js");
run("browser.test.js");
run("deid-copy.test.js");
console.log("all visit-planner tests passed");
