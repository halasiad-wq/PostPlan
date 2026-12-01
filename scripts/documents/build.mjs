import fs from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import http from "node:http";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { makeContent, esc } from "./content.mjs";
import { architectureSvg, databaseSvg } from "./diagrams.mjs";
import { studyPages } from "./study.mjs";
import { slides } from "./slides.mjs";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
const out = "deliverables",
  preview = ".work/document-preview";
for (const d of [
  preview,
  ".work/document-images",
  out + "/submission",
  out + "/study",
  out + "/sources",
])
  await fs.mkdir(d, { recursive: true });
const identity = JSON.parse(
  await fs.readFile("scripts/documents/identity.json", "utf8"),
);
const verification = JSON.parse(
  await fs.readFile("test-results/verification.json", "utf8"),
);
if (verification.status !== "passed" || !verification.browser)
  throw new Error(
    "Run npm run test:browser successfully before generating final documents.",
  );
const schema = JSON.parse(
  await fs.readFile("test-results/schema.json", "utf8"),
);
const b64 = async (file) => (await fs.readFile(file)).toString("base64");
const shots = {};
for (const name of [
  "Overview.png",
  "Calendar.png",
  "Subscription.png",
  "Platform.png",
  "Arabic_Mobile.png",
  "Offline.png",
]) {
  if (name === "Arabic_Mobile.png") {
    const data = await sharp("test-results/" + name).metadata();
    shots[name] = (
      await sharp("test-results/" + name)
        .extract({
          left: 0,
          top: 0,
          width: data.width,
          height: Math.min(844, data.height),
        })
        .png()
        .toBuffer()
    ).toString("base64");
  } else shots[name] = await b64("test-results/" + name);
}
const content = makeContent(schema, identity, shots);
const font = await b64("frontend/public/fonts/manrope-0.woff2"),
  arFont = await b64("frontend/public/fonts/noto-arabic-0.woff2"),
  logo = await b64("frontend/public/icon.svg");
const css = `@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${font})}@font-face{font-family:Noto;src:url(data:font/woff2;base64,${arFont})}*{box-sizing:border-box}body{margin:0;background:#e9eaf3;color:#23263b;font-family:Manrope,Arial,sans-serif;font-size:10.5pt;line-height:1.6}.page{width:210mm;height:297mm;position:relative;padding:17mm 19mm 21mm;background:#fff;break-after:page;margin:15px auto;overflow:hidden}.page:last-child{break-after:auto}.running{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #dedff0;padding-bottom:12px;color:#6b708a;font-size:8pt;height:38px}.running img{height:24px;width:24px;vertical-align:middle;margin-right:8px}.chapter{margin-top:24px;text-transform:uppercase;letter-spacing:.1em;font-size:8pt;font-weight:700;color:#7974ad}h1{font-size:27pt;line-height:1.23;letter-spacing:-.05em;margin:10px 0 25px;color:#403c99}h2{font-size:13pt;line-height:1.4;color:#403c99;margin:20px 0 7px}p{margin:10px 0}ul{padding-left:22px}li{margin:13px 0}.subtitle{font-size:19pt;line-height:1.5;color:#737094;margin:20px 0 35px}.identity{font-size:11pt;line-height:2;margin:30px 0}.cover-mark{font-size:34pt;line-height:1.22;font-weight:800;letter-spacing:-.04em;color:#5451d6;margin:70px 0 40px;border-left:5px solid #ffaf8e;padding-left:25px}.footer{position:absolute;left:19mm;right:19mm;bottom:12mm;padding-top:9px;border-top:1px solid #dedff0;display:flex;justify-content:space-between;color:#76758d;font-size:8pt}.note{font-size:9pt;color:#76758d}table{border-collapse:collapse;width:100%;font-size:9pt;line-height:1.55;margin:18px 0}th{text-align:left;background:#eeedfc;color:#49449e;font-weight:700}th,td{padding:10px 9px;border-bottom:1px solid #e2e3ef;vertical-align:top}code,.mono,pre{font-family:Consolas,monospace;font-size:.92em}pre{background:#efeffb;border-radius:8px;padding:19px;font-size:14pt;line-height:1.9;white-space:pre-wrap}.diagram{width:100%;height:auto;max-height:420px;display:block;margin:23px 0}.entity{border-bottom:1px solid #e5e6f0;padding-bottom:12px;margin-bottom:12px;break-inside:avoid}.entity h2{font-family:Consolas,monospace;font-size:12pt;margin:14px 0 5px}.entity p{font-size:9pt;line-height:1.5;margin:4px 0}.columns{font-size:8.3pt;line-height:1.7;color:#77778d;overflow-wrap:anywhere}.columns code{color:#49449e;font-size:8.7pt}.arabic{font-family:Noto,Arial,sans-serif;line-height:1.9;font-size:10.5pt;color:#5e6077}.arabic h2{font-family:Noto}figure{margin:18px 0}figure img{max-width:100%;display:block;border:1px solid #e1e2ef;border-radius:8px}figure.wide img{height:270px;width:100%;object-fit:cover;object-position:top}.mobile-shot img{height:285px;max-width:100%;width:auto;object-fit:contain;background:#f6f7fb}.mobile-shot{display:flex;gap:24px;align-items:center}.mobile-shot figcaption{max-width:290px;font-size:11pt;line-height:1.8}figcaption{font-size:8.5pt;color:#73748c;margin-top:8px}a{color:#49449e;text-decoration:none}@page{size:A4;margin:0}@media print{body{background:white}.page{margin:0}}`;
const jobs = [
  ["Project_Proposal", "Project proposal", content.proposal, "submission"],
  [
    "System_Architecture",
    "System architecture",
    content.architecture,
    "submission",
  ],
  ["Database_Design", "Database design", content.database, "submission"],
  ["Final_Project_Report", "Final report", content.report, "submission"],
  ["Teacher_Access", "Teacher access", content.teacher, "submission"],
  [
    "Live_Demonstration_Guide",
    "Live demonstration",
    content.demo,
    "submission",
  ],
  ["PostPlan_Study_Guide_AR_EN", "Study guide", studyPages(), "study"],
];
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
  headless: true,
});
const results = [];
try {
  for (const [name, title, pages, folder] of jobs) {
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="author" content="${esc(identity.name)}"><title>${title} · PostPlan</title><style>${css}</style></head><body>${pages.map((s, i) => `<section class="page"><header class="running"><span><img src="data:image/svg+xml;base64,${logo}" alt="">PostPlan</span><span>Small business content planning</span></header><main><div class="chapter">${esc(s.chapter)}</div><h1>${esc(s.title)}</h1><div class="content">${s.body}</div></main><footer class="footer"><span>${title}</span><span>${esc(identity.name)} · ${identity.studentId}</span><span>${i + 1} / ${pages.length}</span></footer></section>`).join("")}</body></html>`;
    const source = path.resolve(out, "sources", name + ".html");
    await fs.writeFile(source, html);
    const pg = await browser.newPage();
    await pg.goto(pathToFileURL(source).href);
    await pg.emulateMedia({ media: "print" });
    await pg.evaluate(() => document.fonts.ready);
    const overflow = await pg.locator(".page").evaluateAll((nodes) =>
      nodes.flatMap((n, i) => {
        const content = n.querySelector(".content").getBoundingClientRect(),
          footer = n.querySelector(".footer").getBoundingClientRect();
        return content.bottom > footer.top - 12
          ? [
              {
                page: i + 1,
                overflow: Math.ceil(content.bottom - footer.top + 12),
              },
            ]
          : [];
      }),
    );
    if (overflow.length)
      throw new Error(name + " overflow " + JSON.stringify(overflow));
    const file = path.resolve(out, folder, name + ".pdf");
    await pg.pdf({
      path: file,
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
    });
    results.push({ name, file, pages: pages.length });
    await pg.close();
    console.log(name + ": " + pages.length + " pages");
  }
} finally {
  await browser.close();
}
await fs.writeFile(out + "/sources/System_Architecture.svg", architectureSvg);
await fs.writeFile(out + "/sources/Database_Relationships.svg", databaseSvg);
await fs.writeFile(
  out + "/sources/Presentation_Content.json",
  JSON.stringify({ identity, slides: slides(identity) }, null, 2),
);
await fs.copyFile(
  "test-results/verification.json",
  out + "/sources/Verification.json",
);
await fs.copyFile(
  "test-results/verification.log",
  out + "/sources/Verification_Log.txt",
);
await fs.copyFile("test-results/schema.json", out + "/sources/Schema.json");
if (existsSync("test-results/handoff.json"))
  await fs.copyFile(
    "test-results/handoff.json",
    out + "/sources/Handoff_Verification.json",
  );
for (const [name, data] of Object.entries(shots))
  await fs.writeFile(
    ".work/document-images/" + name,
    Buffer.from(data, "base64"),
  );
await sharp("test-results/Overview.png")
  .extract({ left: 238, top: 82, width: 1202, height: 570 })
  .png()
  .toFile(".work/document-images/Overview_Slide.png");
await sharp("frontend/public/images/cafe-counter.webp")
  .png()
  .toFile(".work/document-images/Cover.png");
await fs.writeFile(
  out + "/submission/Submission_Checklist.txt",
  `PostPlan submission\n${identity.name} | ${identity.studentId}\n${identity.university}\n${identity.course}\n\nIncluded:\nProject_Proposal.pdf\nSystem_Architecture.pdf\nDatabase_Design.pdf\nFinal_Project_Report.pdf (includes full architecture and database sections)\nPresentation.pptx (editable, speaker notes)\nTeacher_Access.pdf\nLive_Demonstration_Guide.pdf\nSource code in PostPlan_Source.zip\n\nSeparate study file: study/PostPlan_Study_Guide_AR_EN.pdf\nEditable report sources and verification evidence: sources/\n\nLocal startup: npm ci, then npm run dev; http://localhost:3000\nNo deployment, online URL or new repository invitation is claimed.\nDocker runtime was not tested on the preparation computer.\n`,
);
// Render the exported PDFs, rather than trusting the HTML preview alone.
const pdfRoot = path.resolve("node_modules/pdfjs-dist");
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/") {
      res.setHeader("Content-Type", "text/html");
      res.end(
        '<!doctype html><html><body style="margin:0"><canvas></canvas></body></html>',
      );
      return;
    }
    const file = path.resolve(
      pdfRoot,
      "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname),
    );
    if (!file.startsWith(pdfRoot + path.sep)) throw new Error();
    res.setHeader(
      "Content-Type",
      file.endsWith(".mjs")
        ? "application/javascript"
        : file.endsWith(".wasm")
          ? "application/wasm"
          : "application/octet-stream",
    );
    res.end(await fs.readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const viewer = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
  headless: true,
});
const qa = [];
try {
  const pg = await viewer.newPage();
  await pg.goto("http://127.0.0.1:" + server.address().port);
  await pg.evaluate(async () => {
    window.pdfjs = await import("/build/pdf.mjs");
    window.pdfjs.GlobalWorkerOptions.workerSrc = "/build/pdf.worker.mjs";
  });
  for (const job of results) {
    const count = await pg.evaluate(
      async (encoded) => {
        window.doc = await window.pdfjs.getDocument({
          data: Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
          cMapUrl: "/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/standard_fonts/",
          wasmUrl: "/wasm/",
        }).promise;
        return window.doc.numPages;
      },
      await b64(job.file),
    );
    if (count !== job.pages)
      throw new Error("Unexpected PDF page count for " + job.name);
    const thumbs = [];
    let text = "";
    for (let i = 1; i <= count; i++) {
      const r = await pg.evaluate(async (i) => {
        const p = await window.doc.getPage(i),
          v = p.getViewport({ scale: 1.3 }),
          c = document.querySelector("canvas");
        c.width = Math.ceil(v.width);
        c.height = Math.ceil(v.height);
        await p.render({ canvasContext: c.getContext("2d"), viewport: v })
          .promise;
        return {
          png: c.toDataURL().split(",")[1],
          text: (await p.getTextContent()).items
            .map((x) => x.str || "")
            .join(" "),
        };
      }, i);
      if (!r.text.trim()) throw new Error("PDF page has no text");
      text += r.text + "\n";
      const png = Buffer.from(r.png, "base64");
      await fs.writeFile(`${preview}/${job.name}-${i}.png`, png);
      thumbs.push(await sharp(png).resize({ width: 220 }).png().toBuffer());
    }
    await fs.writeFile(`${preview}/${job.name}.txt`, text);
    if (
      /Mawid|22411149|Jack Bannoura|Stayra|Instructor\s*:|generated by (AI|ChatGPT)|made by AI/i.test(
        text,
      )
    )
      throw new Error("Unexpected project identity or authorship label");
    await sharp({
      create: {
        width: 928,
        height: Math.ceil(count / 4) * 330,
        channels: 3,
        background: "#e2e3ef",
      },
    })
      .composite(
        thumbs.map((input, i) => ({
          input,
          left: (i % 4) * 232 + 6,
          top: Math.floor(i / 4) * 330 + 6,
        })),
      )
      .png()
      .toFile(`${preview}/${job.name}-montage.png`);
    qa.push({
      file: job.name,
      pages: count,
      textChecked: true,
      overflow: false,
    });
    console.log("Rendered " + job.name);
  }
} finally {
  await viewer.close();
  await new Promise((r) => server.close(r));
}
await fs.writeFile(
  ".work/document-preview/QA.json",
  JSON.stringify(qa, null, 2),
);
