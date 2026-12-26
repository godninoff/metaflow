/// <reference types="vite/client" />

import type {
  AppData,
  Configuration,
  InspectedTag,
  PdfRequirements,
  Rule,
} from "./types/types";

declare global {
  interface Window {
    metaFlow: {
      loadData: () => Promise<AppData>;
      saveData: (data: AppData) => Promise<boolean>;
      chooseFiles: () => Promise<string[]>;
      chooseOutput: () => Promise<string | null>;
      inspectFile: (path: string) => Promise<InspectedTag[]>;
      defaultOutput: () => Promise<string>;
      processFiles: (payload: {
        paths: string[];
        rules: Rule[];
        outputDir: string;
        extensions: string[];
        pdfRequirements: PdfRequirements;
        utcOffset: string;
      }) => Promise<ProcessResult[]>;
      revealPath: (path: string) => Promise<void>;
    };
  }
}

export {};
