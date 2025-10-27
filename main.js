#!/usr/bin/env node
import http from "http";
import { readFile } from "fs/promises";
import { Command } from "commander";
import { XMLBuilder } from "fast-xml-parser";
import url from "url";

// ---------------- CLI ----------------
const program = new Command();
program
  .requiredOption("-i, --input <path>", "Path to input JSON file")
  .requiredOption("-h, --host <host>", "Server host")
  .requiredOption("-p, --port <port>", "Server port", (v) => parseInt(v, 10));

program.parse(process.argv);
const { input, host, port } = program.opts();

// ---------------- XML Builder ----------------
const builder = new XMLBuilder({
  ignoreAttributes: false,
  format: true,
});

// ---------------- Variant 1 Handler ----------------
function variant1_bankManagers(data, query) {
  const mfo = query.mfo === "true";
  const normal = query.normal === "true";

  // Якщо JSON — це масив
  let rows = Array.isArray(data) ? data : data?.banks || [];

  // Фільтрація за працюючими банками
  if (normal) rows = rows.filter((r) => String(r.COD_STATE) === "1");

  // Формування структури для XML
  const mapped = rows.map((r) => {
    const bank = {};
    if (mfo) bank.mfo_code = r.MFO;
    bank.name = r.NAME;
    bank.state_code = r.COD_STATE;
    return bank;
  });

  return builder.build({ banks: { bank: mapped } });
}

// ---------------- HTTP Server ----------------
const server = http.createServer(async (req, res) => {
  try {
    const fileContent = await readFile(input, "utf-8");
    const data = JSON.parse(fileContent);

    const { query } = url.parse(req.url, true);
    const xml = variant1_bankManagers(data, query);

    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    res.end(xml);
  } catch (err) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Cannot find input file");
  }
});

server.listen(port, host, () => {
  console.log(`Server listening at http://${host}:${port}`);
});
