import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("metaFlow", {
  loadData: () => ipcRenderer.invoke("data:load"),
  saveData: (data: unknown) => ipcRenderer.invoke("data:save", data),
  defaultOutput: () => ipcRenderer.invoke("paths:desktop"),
  chooseFiles: () => ipcRenderer.invoke("files:choose"),
  chooseOutput: () => ipcRenderer.invoke("output:choose"),
  inspectFile: (filePath: string) =>
    ipcRenderer.invoke("file:inspect", filePath),
  processFiles: (payload: {
    paths: string[];
    rules: unknown[];
    outputDir: string;
    extensions: string[];
    pdfRequirements: unknown;
  }) => ipcRenderer.invoke("files:process", payload),
  revealPath: (target: string) => ipcRenderer.invoke("path:reveal", target),
});
