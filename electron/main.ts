import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import path from "node:path";
import fs from "node:fs/promises";
import JSZip from "jszip";
import { exiftool } from "exiftool-vendored";
import { PDFDocument } from "pdf-lib";
import { autoUpdater } from "electron-updater";

type Rule = {
  id: string;
  action: "set" | "remove";
  tag: string;
  value?: string;
  format?: string;
};
type PdfRequirements = {
  version?: string;
  minFileSizeMb?: string;
  maxFileSizeMb?: string;
  minWidthMm?: string;
  maxWidthMm?: string;
  minHeightMm?: string;
  maxHeightMm?: string;
  orientation?: "any" | "portrait" | "landscape";
};
type Job = {
  paths: string[];
  rules: Rule[];
  suffix: string;
  outputDir: string;
  extensions: string[];
  pdfRequirements?: PdfRequirements;
  utcOffset?: string;
};
let win: BrowserWindow;

const DATE_TAGS = new Set([
  "CreateDate",
  "ModifyDate",
  "DateTimeOriginal",
  "LastPrinted",
]);

const offsetMinutes = (offset: string): number => {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(offset.trim());
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 180;
};

const zonedDate = (
  value: string | undefined,
  offset: string,
): string | null => {
  const parsed = value ? new Date(value) : new Date();
  if (Number.isNaN(parsed.getTime()) && value) return null;
  const t = new Date(
    (parsed.getTime() || Date.now()) + offsetMinutes(offset) * 60000,
  );
  const p = (n: number) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}:${p(t.getUTCMonth() + 1)}:${p(t.getUTCDate())} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}${offset}`;
};

const exifToIso = (value: string | null): string | null =>
  value ? value.replace(/^(\d{4}):(\d{2}):(\d{2}) /, "$1-$2-$3T") : null;

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const setXmlText = (xml: string, tag: string, value: string | null): string => {
  const re = new RegExp(`(<${tag}(\\s[^>]*)?>)([\\s\\S]*?)(</${tag}>)`);
  if (re.test(xml)) {
    if (value === null) return xml.replace(re, "");
    return xml.replace(re, `$1${value}$4`);
  }
  if (value === null) return xml;
  const lastClose = xml.lastIndexOf("</");
  if (lastClose === -1) return xml;
  return `${xml.slice(0, lastClose)}  <${tag}>${value}</${tag}>\n${xml.slice(lastClose)}`;
};

const writeDocxMeta = async (
  filePath: string,
  args: Record<string, string | null>,
) => {
  const zip = await JSZip.loadAsync(await fs.readFile(filePath));
  const coreFile = zip.file("docProps/core.xml");
  if (coreFile) {
    const entryDate = coreFile.date;
    let core = await coreFile.async("string");
    if ("Author" in args) {
      const author = args.Author === null ? null : escapeXml(args.Author);
      core = setXmlText(core, "dc:creator", author);
    }
    if ("CreateDate" in args)
      core = setXmlText(core, "dcterms:created", args.CreateDate);
    if ("ModifyDate" in args)
      core = setXmlText(core, "dcterms:modified", args.ModifyDate);
    if ("LastPrinted" in args)
      core = setXmlText(core, "cp:lastPrinted", args.LastPrinted);
    zip.file("docProps/core.xml", core, {
      date: entryDate,
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  }
  const appFile = zip.file("docProps/app.xml");
  if (appFile && "Company" in args) {
    const entryDate = appFile.date;
    let appXml = await appFile.async("string");
    appXml = setXmlText(
      appXml,
      "Company",
      args.Company === null ? null : escapeXml(args.Company),
    );
    zip.file("docProps/app.xml", appXml, {
      date: entryDate,
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  }
  for (const name of Object.keys(zip.files))
    if (zip.files[name].dir) zip.remove(name);
  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  await fs.writeFile(filePath, buffer);
};

const dataPath = () => path.join(app.getPath("userData"), "metaflow-data.json");
const readData = async () => {
  try {
    return JSON.parse(await fs.readFile(dataPath(), "utf8"));
  } catch {
    return { contractors: [], configurations: [], history: [] };
  }
};
const writeData = async (data: unknown) => {
  await fs.mkdir(path.dirname(dataPath()), { recursive: true });
  await fs.writeFile(dataPath(), JSON.stringify(data, null, 2), "utf8");
  return true;
};
const createWindow = () => {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: "#f5f6f8",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (process.env.VITE_DEV_SERVER_URL)
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  else void win.loadFile(path.join(__dirname, "../dist/index.html"));
};
const numericRequirement = (value?: string) =>
  value?.trim() ? Number(value) : undefined;
const buildArgs = (
  rules: Rule[],
  offset: string,
): Record<string, string | null> => {
  const args: Record<string, string | null> = {};
  for (const rule of rules) {
    if (!rule.tag.trim()) continue;
    const value = rule.action === "remove" ? null : (rule.value ?? "");
    if (rule.action === "set" && DATE_TAGS.has(rule.tag)) {
      args[rule.tag] = zonedDate(rule.value, offset);
      continue;
    }
    if (rule.tag === "Author") {
      args["Author"] = value;
      args["XMP-dc:Creator"] = value;
    } else if (rule.tag === "Creator") {
      args["XMP:CreatorTool"] = value;
    } else {
      args[rule.tag] = value;
    }
  }
  if (Object.keys(args).length) args["XMPToolkit"] = "";
  return args;
};
const setPdfVersion = async (filePath: string, version: string) => {
  const data = await fs.readFile(filePath);
  const head = data.subarray(0, 64).toString("latin1");
  const match = /%PDF-\d\.\d/.exec(head);
  if (!match || match.index === undefined) return "версия PDF не определена";
  const wanted = `%PDF-${version}`;
  if (match[0] === wanted) return "";
  const out = Buffer.from(data);
  out.write(wanted, match.index, "latin1");
  await fs.writeFile(filePath, out);
  return "";
};
const validatePdf = async (filePath: string, requirements: PdfRequirements) => {
  const issues: string[] = [];
  const fileStats = await fs.stat(filePath);
  const sizeMb = fileStats.size / (1024 * 1024);
  const minSize = numericRequirement(requirements.minFileSizeMb);
  const maxSize = numericRequirement(requirements.maxFileSizeMb);
  if (minSize !== undefined && sizeMb < minSize)
    issues.push(`размер файла ${sizeMb.toFixed(2)} МБ меньше ${minSize} МБ`);
  if (maxSize !== undefined && sizeMb > maxSize)
    issues.push(`размер файла ${sizeMb.toFixed(2)} МБ больше ${maxSize} МБ`);

  const header = (await fs.readFile(filePath))
    .subarray(0, 20)
    .toString("ascii");
  const version = header.match(/%PDF-(\d\.\d)/)?.[1] || "";
  if (requirements.version && version !== requirements.version)
    issues.push(
      `версия PDF ${version || "не определена"}, требуется ${requirements.version}`,
    );

  const hasPageConstraints = Boolean(
    requirements.minWidthMm ||
    requirements.maxWidthMm ||
    requirements.minHeightMm ||
    requirements.maxHeightMm ||
    (requirements.orientation && requirements.orientation !== "any"),
  );
  if (hasPageConstraints) {
    const pdf = await PDFDocument.load(await fs.readFile(filePath), {
      ignoreEncryption: true,
    });
    const pages = pdf.getPages();
    const minWidth = numericRequirement(requirements.minWidthMm);
    const maxWidth = numericRequirement(requirements.maxWidthMm);
    const minHeight = numericRequirement(requirements.minHeightMm);
    const maxHeight = numericRequirement(requirements.maxHeightMm);
    pages.forEach((page, index) => {
      const size = page.getSize();
      const widthMm = (size.width * 25.4) / 72;
      const heightMm = (size.height * 25.4) / 72;
      const pageNumber = index + 1;
      if (minWidth !== undefined && widthMm < minWidth)
        issues.push(
          `страница ${pageNumber}: ширина ${widthMm.toFixed(1)} мм меньше ${minWidth} мм`,
        );
      if (maxWidth !== undefined && widthMm > maxWidth)
        issues.push(
          `страница ${pageNumber}: ширина ${widthMm.toFixed(1)} мм больше ${maxWidth} мм`,
        );
      if (minHeight !== undefined && heightMm < minHeight)
        issues.push(
          `страница ${pageNumber}: высота ${heightMm.toFixed(1)} мм меньше ${minHeight} мм`,
        );
      if (maxHeight !== undefined && heightMm > maxHeight)
        issues.push(
          `страница ${pageNumber}: высота ${heightMm.toFixed(1)} мм больше ${maxHeight} мм`,
        );
      if (requirements.orientation === "portrait" && widthMm > heightMm)
        issues.push(`страница ${pageNumber}: требуется книжная ориентация`);
      if (requirements.orientation === "landscape" && heightMm > widthMm)
        issues.push(`страница ${pageNumber}: требуется альбомная ориентация`);
    });
  }
  return issues;
};

app.whenReady().then(() => {
  autoUpdater.checkForUpdatesAndNotify();
  ipcMain.handle("data:load", readData);
  ipcMain.handle("data:save", (_event, data) => writeData(data));
  ipcMain.handle("paths:desktop", () => app.getPath("desktop"));
  ipcMain.handle("files:choose", async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ["openFile", "multiSelections"],
      filters: [
        {
          name: "Supported files",
          extensions: [
            "jpg",
            "jpeg",
            "png",
            "webp",
            "tif",
            "tiff",
            "pdf",
            "docx",
            "mp3",
            "flac",
            "wav",
            "m4a",
            "mp4",
            "mov",
            "mkv",
            "avi",
          ],
        },
        { name: "All files", extensions: ["*"] },
      ],
    });
    return result.canceled ? [] : result.filePaths;
  });
  ipcMain.handle("output:choose", async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory", "createDirectory"],
    });
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle("file:inspect", async (_event, filePath: string) => {
    const tags = await exiftool.read(filePath);
    return Object.entries(tags)
      .filter(([key, value]) => !key.startsWith("$") && value !== undefined)
      .map(([key, value]) => ({ key, value: String(value) }))
      .slice(0, 150);
  });
  ipcMain.handle("files:process", async (_event, payload: Job) => {
    await fs.mkdir(payload.outputDir, { recursive: true });
    const results: {
      source: string;
      output: string;
      status: "success" | "error";
      message?: string;
    }[] = [];
    for (const source of payload.paths) {
      try {
        const extension = path.extname(source).replace(/^\./, "").toLowerCase();
        if (
          payload.extensions?.length &&
          !payload.extensions.includes(extension)
        ) {
          results.push({
            source,
            output: "",
            status: "error",
            message: `Формат .${extension} не включён в конфигурацию`,
          });
          continue;
        }
        const fileRules = payload.rules.filter(
          (r) => !r.format || r.format === extension,
        );
        const offset = payload.utcOffset || "+03:00";
        const args = buildArgs(fileRules, offset);
        const base = path.basename(source, path.extname(source));
        const output = path.join(
          payload.outputDir,
          `${base}${payload.suffix || "_processed"}${path.extname(source)}`,
        );
        await fs.copyFile(source, output);
        if (extension === "docx" && fileRules.length) {
          const docxArgs: Record<string, string | null> = {};
          for (const rule of fileRules) {
            if (!rule.tag.trim()) continue;
            const raw =
              rule.action === "set"
                ? DATE_TAGS.has(rule.tag)
                  ? exifToIso(zonedDate(rule.value, offset))
                  : (rule.value ?? "")
                : null;
            if (rule.tag === "Author" || rule.tag === "Creator")
              docxArgs.Author = raw;
            else docxArgs[rule.tag] = raw;
          }
          await writeDocxMeta(output, docxArgs);
        } else if (Object.keys(args).length) {
          await exiftool.write(output, args, ["-overwrite_original"]);
        }
        if (extension === "pdf" && Object.keys(args).length) {
          const doc = await PDFDocument.load(await fs.readFile(output), {
            ignoreEncryption: true,
          });
          await fs.writeFile(output, await doc.save());
        }

        if (extension === "pdf" && payload.pdfRequirements) {
          const versionError = payload.pdfRequirements.version
            ? await setPdfVersion(output, payload.pdfRequirements.version)
            : "";
          if (versionError) {
            await fs.unlink(output).catch(() => undefined);
            results.push({
              source,
              output: "",
              status: "error",
              message: versionError,
            });
            continue;
          }
          const issues = await validatePdf(output, payload.pdfRequirements);
          if (issues.length) {
            await fs.unlink(output).catch(() => undefined);
            results.push({
              source,
              output: "",
              status: "error",
              message: issues.join("; "),
            });
            continue;
          }
        }
        results.push({ source, output, status: "success" });
      } catch (error) {
        results.push({
          source,
          output: "",
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return results;
  });
  ipcMain.handle("path:reveal", (_event, target: string) =>
    shell.showItemInFolder(target),
  );
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", async () => {
  await exiftool.end();
});
