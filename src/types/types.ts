export type MetadataField = {
  id: string;
  label: string;
  tag: string;
  formats: string[];
};

export type Rule = {
  id: string;
  action: "set" | "remove";
  tag: string;
  fieldId?: string;
  label?: string;
  value?: string;
  format: string;
};

export type PdfRequirements = {
  version: string;
  minFileSizeMb: string;
  maxFileSizeMb: string;
  minWidthMm: string;
  maxWidthMm: string;
  minHeightMm: string;
  maxHeightMm: string;
  orientation: "any" | "portrait" | "landscape";
};

export type Configuration = {
  id: string;
  name: string;
  description: string;
  extensions: string[];
  rules: Rule[];
  pdfRequirements: PdfRequirements;
  utcOffset?: string;
  updatedAt: string;
};

export type ProcessResult = {
  source: string;
  output: string;
  status: "success" | "error";
  message?: string;
};

export type AppData = {
  configurations: Configuration[];
  history: {
    id: string;
    date: string;
    configName: string;
    count: number;
    success: number;
    failed: number;
  }[];
};

export type InspectedTag = { key: string; value: string };

export type ExtensionGroup = {
  label: string;
  values: string[];
};
