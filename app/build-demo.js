#!/usr/bin/env node
"use strict";
/* Builds the example-data demo of the Field from app/field into one standalone file.
     node app/build-demo.js [also-write-artifact-body-to]                                  */
const fs = require("fs"), path = require("path");
const t = fs.readFileSync(path.join(__dirname, "field", "template.html"), "utf8"), js = fs.readFileSync(path.join(__dirname, "field", "app.js"), "utf8"), i = t.indexOf('<div id="app">');
const out = path.join(__dirname, "..", "artifacts", "second-brain-os.html");
fs.writeFileSync(out, '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'+t.slice(0, i)+"</head>\n<body>\n"+t.slice(i)+"\n<script>\n"+js+"</script>\n</body>\n</html>\n");
console.log("wrote", out);
if(process.argv[2]){ fs.writeFileSync(process.argv[2], t+"\n<script>\n"+js+"</script>\n"); console.log("wrote", process.argv[2]); }
