import { useEffect, useMemo, useState } from "react";
import {
  Check,
  File,
  FolderOpen,
  Plus,
  Play,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { extensionGroups, metadataCatalog, pdfDefaults } from "./config/config";
import type {
  AppData,
  Configuration,
  InspectedTag,
  PdfRequirements,
  ProcessResult,
  Rule,
} from "./types/types";
import { fileName, inputClass, labelClass, uid } from "./utils/utils";

const newConfig = (): Configuration => ({
  id: uid(),
  name: "Новая конфигурация",
  description: "",
  extensions: ["jpg", "jpeg", "png", "pdf"],
  rules: [],
  pdfRequirements: { ...pdfDefaults },
  utcOffset: "+03:00",
  updatedAt: new Date().toISOString(),
});

const App = () => {
  const [data, setData] = useState<AppData>({
    configurations: [],
    history: [],
  });
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<Configuration | null>(null);
  const [activeFormat, setActiveFormat] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [outputDir, setOutputDir] = useState("");
  const [results, setResults] = useState<ProcessResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [inspectedPath, setInspectedPath] = useState("");
  const [inspectedTags, setInspectedTags] = useState<InspectedTag[]>([]);
  const [inspectBusy, setInspectBusy] = useState(false);

  useEffect(() => {
    void window.metaFlow.loadData().then((loaded: AppData) => {
      const safeData: AppData = {
        configurations: (loaded.configurations || []).map((config) => ({
          id: config.id,
          name: config.name,
          description: config.description || "",
          extensions: config.extensions || ["jpg", "jpeg", "png", "pdf"],
          rules: config.rules || [],
          pdfRequirements: { ...pdfDefaults, ...config.pdfRequirements },
          utcOffset: config.utcOffset || "+03:00",
          updatedAt: config.updatedAt || new Date().toISOString(),
        })),
        history: (loaded.history || []).map((item) => ({
          id: item.id,
          date: item.date,
          configName: item.configName,
          count: item.count,
          success: item.success,
          failed: item.failed,
        })),
      };

      setData(safeData);

      void window.metaFlow.defaultOutput().then((dir) => setOutputDir(dir));

      const first = safeData.configurations[0];

      if (first) {
        setSelectedId(first.id);
        setDraft(first);
        setActiveFormat(first.extensions[0] || "");
      }
    });
  }, []);

  const availableFields = useMemo(
    () =>
      metadataCatalog.filter((field) =>
        field.formats.some((format) => format === activeFormat),
      ),
    [activeFormat],
  );

  const persist = async (next: AppData) => {
    setData(next);
    await window.metaFlow.saveData(next);
  };

  const selectConfig = (config: Configuration) => {
    setSelectedId(config.id);
    setDraft({
      ...config,
      rules: config.rules.map((rule) => ({ ...rule })),
      pdfRequirements: { ...pdfDefaults, ...config.pdfRequirements },
      utcOffset: config.utcOffset || "+03:00",
    });
    setActiveFormat(config.extensions[0] || "");
    setResults([]);
    setMessage("");
  };

  const createConfig = () => {
    const config = newConfig();
    setSelectedId(config.id);
    setDraft(config);
    setActiveFormat(config.extensions[0]);
    setResults([]);
    setMessage("");
  };

  const saveConfig = async () => {
    if (!draft?.name.trim()) {
      setMessage("Укажи название конфигурации.");
      return;
    }
    const saved = { ...draft, updatedAt: new Date().toISOString() };
    const configurations = data.configurations.some(
      (item) => item.id === saved.id,
    )
      ? data.configurations.map((item) => (item.id === saved.id ? saved : item))
      : [...data.configurations, saved];
    await persist({ ...data, configurations });
    setDraft(saved);
    setSelectedId(saved.id);
    setMessage("Сохранено");
  };

  const deleteConfig = async () => {
    if (!draft || !window.confirm(`Удалить конфигурацию «${draft.name}»?`))
      return;
    const configurations = data.configurations.filter(
      (item) => item.id !== draft.id,
    );
    await persist({ ...data, configurations });
    const next = configurations[0];
    if (next) selectConfig(next);
    else {
      setSelectedId("");
      setDraft(null);
    }
    setMessage("Конфигурация удалена");
  };

  const addFiles = async () => {
    const chosen = await window.metaFlow.chooseFiles();
    setFiles((current) => [
      ...current,
      ...chosen.filter((path) => !current.includes(path)),
    ]);
    setResults([]);
  };

  const addRule = () => {
    if (!draft || !availableFields.length || !activeFormat) return;
    const field = availableFields[0];
    setDraft({
      ...draft,
      rules: [
        ...draft.rules,
        {
          id: uid(),
          action: "set",
          tag: field.tag,
          fieldId: field.id,
          label: field.label,
          value: "",
          format: activeFormat,
        },
      ],
    });
  };

  const updateRule = (id: string, patch: Partial<Rule>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      rules: draft.rules.map((rule) =>
        rule.id === id ? { ...rule, ...patch } : rule,
      ),
    });
  };

  const removeRule = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      rules: draft.rules.filter((item) => item.id !== id),
    });
  };

  const inspectFile = async (path: string) => {
    setInspectedPath(path);
    setInspectBusy(true);
    try {
      setInspectedTags(await window.metaFlow.inspectFile(path));
    } catch (error) {
      setInspectedTags([
        {
          key: "Ошибка чтения",
          value: error instanceof Error ? error.message : String(error),
        },
      ]);
    } finally {
      setInspectBusy(false);
    }
  };

  const updatePdf = (patch: Partial<PdfRequirements>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      pdfRequirements: { ...pdfDefaults, ...draft.pdfRequirements, ...patch },
    });
  };

  const process = async () => {
    if (!draft || !files.length) {
      setMessage("Добавь файлы для обработки.");
      return;
    }
    let destination = outputDir;
    if (!destination) {
      const selected = await window.metaFlow.chooseOutput();
      if (!selected) return;
      destination = selected;
      setOutputDir(selected);
    }
    setBusy(true);
    setMessage("");
    try {
      const processed = await window.metaFlow.processFiles({
        paths: files,
        rules: draft.rules,
        outputDir: destination,
        extensions: draft.extensions,
        pdfRequirements: draft.pdfRequirements,
        utcOffset: draft.utcOffset || "+03:00",
      });
      setResults(processed);
      const success = processed.filter(
        (item) => item.status === "success",
      ).length;
      const historyItem = {
        id: uid(),
        date: new Date().toISOString(),
        configName: draft.name,
        count: processed.length,
        success,
        failed: processed.length - success,
      };
      await persist({ ...data, history: [historyItem, ...data.history] });
      setMessage(`Готово: ${success} из ${processed.length}`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Не удалось обработать файлы.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!draft) {
    return (
      <main className="min-h-screen bg-[#f5f6f8] text-[#20242b]">
        <header className="flex h-14 items-center border-b border-[#e6e8ec] bg-white px-6">
          <div className="text-base font-semibold tracking-tight">MetaFlow</div>
        </header>
        <div className="mx-auto max-w-375 p-5">
          <div className="flex min-h-105 flex-col items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-center">
            <div className="mb-4 text-sm font-medium">Создай конфигурацию</div>
            <button
              onClick={createConfig}
              className="flex items-center gap-2 rounded-md bg-[#3349a8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#293d95]"
            >
              <Plus size={16} /> Создать конфигурацию
            </button>
          </div>
        </div>
      </main>
    );
  }

  const formatRules = draft.rules.filter(
    (rule) => rule.format === activeFormat,
  );

  return (
    <main className="min-h-screen bg-[#f5f6f8] text-[#20242b]">
      <header className="flex h-14 items-center border-b border-[#e6e8ec] bg-white px-6">
        <div className="text-base font-semibold tracking-tight">MetaFlow</div>
      </header>
      <div className="mx-auto grid max-w-375 grid-cols-[230px_minmax(0,1fr)] gap-5 p-5">
        <aside className="rounded-lg border border-[#e5e7eb] bg-white p-3">
          <div className="flex items-center justify-between px-2 py-2">
            <h2 className="text-sm font-semibold">Конфигурации</h2>
            <button
              onClick={createConfig}
              title="Создать конфигурацию"
              className="rounded-md p-1.5 text-[#555d68] hover:bg-[#f1f2f4]"
            >
              <Plus size={18} />
            </button>
          </div>
          <div className="mt-2 space-y-1">
            {data.configurations.map((config) => (
              <button
                key={config.id}
                onClick={() => selectConfig(config)}
                className={`w-full rounded-md px-3 py-2.5 text-left ${selectedId === config.id ? "bg-[#eef2ff] text-[#3448a5]" : "text-[#4d535c] hover:bg-[#f5f6f8]"}`}
              >
                <span className="block truncate text-sm font-medium">
                  {config.name}
                </span>
                <span className="block truncate text-xs text-[#858b95]">
                  {config.extensions
                    .map((item) => item.toUpperCase())
                    .join(", ")}
                </span>
              </button>
            ))}
            {data.configurations.length === 0 && (
              <p className="px-3 py-5 text-xs text-[#858b95]">
                Нет конфигураций
              </p>
            )}
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-base font-semibold">
                {data.configurations.some((item) => item.id === draft.id)
                  ? "Конфигурация"
                  : "Новая конфигурация"}
              </h1>
              <div className="flex gap-2">
                {data.configurations.some((item) => item.id === draft.id) && (
                  <button
                    onClick={deleteConfig}
                    title="Удалить конфигурацию"
                    className="rounded-md border border-[#e5e7eb] p-2 text-[#777e88] hover:bg-[#fff1f1] hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  onClick={saveConfig}
                  className="rounded-md bg-[#3349a8] px-4 py-2 text-sm font-medium text-white hover:bg-[#293d95]"
                >
                  Сохранить
                </button>
              </div>
            </div>
            <label className={labelClass}>
              Название
              <input
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                className={inputClass}
                placeholder="Например, Документы для клиента"
              />
            </label>
            <div className="mt-4">
              <div className="mb-2 text-xs font-medium text-[#606772]">
                Форматы файлов
              </div>
              <div className="space-y-2">
                {extensionGroups.map((group) => (
                  <div
                    key={group.label}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <span className="w-24 text-xs text-[#858b95]">
                      {group.label}
                    </span>
                    {group.values.map((extension) => (
                      <button
                        key={extension}
                        onClick={() => {
                          const next = draft.extensions.includes(extension)
                            ? draft.extensions.filter(
                                (item) => item !== extension,
                              )
                            : [...draft.extensions, extension];
                          setDraft({ ...draft, extensions: next });
                          if (!next.includes(activeFormat))
                            setActiveFormat(next[0] || "");
                        }}
                        className={`rounded border px-2 py-1 text-xs ${draft.extensions.includes(extension) ? "border-[#aab5e8] bg-[#eef2ff] text-[#3448a5]" : "border-[#e5e7eb] text-[#777e88] hover:bg-[#f7f8fa]"}`}
                      >
                        {extension.toUpperCase()}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 border-t border-[#eceef1] pt-4">
              <label className={labelClass}>
                Часовой пояс для дат документов
                <select
                  value={draft.utcOffset || "+03:00"}
                  onChange={(event) =>
                    setDraft({ ...draft, utcOffset: event.target.value })
                  }
                  className={inputClass}
                >
                  <option value="+03:00">МСК, +03:00</option>
                  <option value="+05:00">+05:00</option>
                </select>
              </label>
            </div>

            <div className="mt-5 border-t border-[#eceef1] pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Метаданные</h2>
                <button
                  onClick={addRule}
                  disabled={!availableFields.length || !activeFormat}
                  className="flex items-center gap-1 rounded-md border border-[#dfe2e7] px-3 py-2 text-xs font-medium hover:bg-[#f7f8fa] disabled:opacity-40"
                >
                  <Plus size={14} /> Добавить поле
                </button>
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {draft.extensions.map((extension) => (
                  <button
                    key={extension}
                    onClick={() => setActiveFormat(extension)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${activeFormat === extension ? "bg-[#eef2ff] text-[#3448a5]" : "text-[#777e88] hover:bg-[#f7f8fa]"}`}
                  >
                    {extension.toUpperCase()}
                  </button>
                ))}
              </div>
              {formatRules.length === 0 ? (
                <p className="rounded-md bg-[#f7f8fa] px-4 py-4 text-center text-xs text-[#858b95]">
                  Поля метаданных не выбраны
                </p>
              ) : (
                <div className="space-y-2">
                  {formatRules.map((rule) => {
                    const selectedField =
                      availableFields.find(
                        (field) => field.id === rule.fieldId,
                      ) ||
                      availableFields.find((field) => field.tag === rule.tag);
                    return (
                      <div
                        key={rule.id}
                        className="grid grid-cols-[minmax(170px,1fr)_110px_minmax(150px,1.3fr)_34px] gap-2"
                      >
                        <select
                          value={selectedField?.id || ""}
                          onChange={(event) => {
                            const field = availableFields.find(
                              (item) => item.id === event.target.value,
                            );
                            if (field)
                              updateRule(rule.id, {
                                fieldId: field.id,
                                tag: field.tag,
                                label: field.label,
                              });
                          }}
                          className="min-w-0 rounded-md border border-[#dfe2e7] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#7183d6]"
                        >
                          {!selectedField && (
                            <option value="">Выбери поле</option>
                          )}
                          {availableFields.map((field) => (
                            <option key={field.id} value={field.id}>
                              {field.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={rule.action}
                          onChange={(event) =>
                            updateRule(rule.id, {
                              action: event.target.value as Rule["action"],
                            })
                          }
                          className="rounded-md border border-[#dfe2e7] bg-white px-2 py-2 text-sm outline-none focus:border-[#7183d6]"
                        >
                          <option value="set">Задать</option>
                          <option value="remove">Удалить</option>
                        </select>
                        {rule.action === "set" ? (
                          <input
                            value={rule.value || ""}
                            onChange={(event) =>
                              updateRule(rule.id, {
                                value: event.target.value,
                              })
                            }
                            placeholder="Значение"
                            className="min-w-0 rounded-md border border-[#dfe2e7] px-3 py-2 text-sm outline-none focus:border-[#7183d6]"
                          />
                        ) : (
                          <div className="flex items-center px-3 text-xs text-[#9a9fa7]">
                            Поле будет удалено
                          </div>
                        )}
                        <button
                          onClick={() => removeRule(rule.id)}
                          title="Удалить поле"
                          className="grid place-items-center rounded-md text-[#9298a1] hover:bg-[#fff1f1] hover:text-red-600"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {draft.extensions.includes("pdf") && activeFormat === "pdf" && (
              <div className="mt-5 border-t border-[#eceef1] pt-4">
                <h2 className="mb-1 text-sm font-semibold">Требования к PDF</h2>
                <p className="mb-3 text-xs text-[#858b95]">
                  Эти параметры проверяются после обработки. Версия задаётся для
                  всех PDF в конфигурации.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <label className={labelClass}>
                    Версия PDF
                    <select
                      value={draft.pdfRequirements?.version || ""}
                      onChange={(event) =>
                        updatePdf({ version: event.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">Любая</option>
                      <option value="1.4">1.4</option>
                      <option value="1.5">1.5</option>
                      <option value="1.6">1.6</option>
                      <option value="1.7">1.7</option>
                      <option value="2.0">2.0</option>
                    </select>
                  </label>
                  <label className={labelClass}>
                    Ориентация страниц
                    <select
                      value={draft.pdfRequirements?.orientation || "any"}
                      onChange={(event) =>
                        updatePdf({
                          orientation: event.target
                            .value as PdfRequirements["orientation"],
                        })
                      }
                      className={inputClass}
                    >
                      <option value="any">Любая</option>
                      <option value="portrait">Книжная</option>
                      <option value="landscape">Альбомная</option>
                    </select>
                  </label>
                </div>
                <div className="mt-3">
                  <div className="mb-1.5 text-xs font-medium text-[#606772]">
                    Размер файла, МБ
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={labelClass}>
                      От
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draft.pdfRequirements?.minFileSizeMb || ""}
                        onChange={(event) =>
                          updatePdf({ minFileSizeMb: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                    <label className={labelClass}>
                      До
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draft.pdfRequirements?.maxFileSizeMb || ""}
                        onChange={(event) =>
                          updatePdf({ maxFileSizeMb: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="mb-1.5 text-xs font-medium text-[#606772]">
                    Ширина страницы, мм
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={labelClass}>
                      От
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={draft.pdfRequirements?.minWidthMm || ""}
                        onChange={(event) =>
                          updatePdf({ minWidthMm: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                    <label className={labelClass}>
                      До
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={draft.pdfRequirements?.maxWidthMm || ""}
                        onChange={(event) =>
                          updatePdf({ maxWidthMm: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="mb-1.5 text-xs font-medium text-[#606772]">
                    Высота страницы, мм
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={labelClass}>
                      От
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={draft.pdfRequirements?.minHeightMm || ""}
                        onChange={(event) =>
                          updatePdf({ minHeightMm: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                    <label className={labelClass}>
                      До
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={draft.pdfRequirements?.maxHeightMm || ""}
                        onChange={(event) =>
                          updatePdf({ maxHeightMm: event.target.value })
                        }
                        className={inputClass}
                        placeholder="Без ограничения"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
            <div className="mt-5 border-t border-[#eceef1] pt-4">
              <label className={labelClass}>
                Описание
                <input
                  value={draft.description}
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                  className={inputClass}
                  placeholder="Необязательно"
                />
              </label>
            </div>
          </section>

          <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Файлы</h2>
              <button
                onClick={addFiles}
                className="flex items-center gap-2 rounded-md border border-[#dfe2e7] px-3 py-2 text-xs font-medium hover:bg-[#f7f8fa]"
              >
                <Upload size={15} /> Добавить файлы
              </button>
            </div>
            {files.length === 0 ? (
              <button
                onClick={addFiles}
                className="flex min-h-24 w-full flex-col items-center justify-center rounded-md border border-dashed border-[#cfd4dc] bg-[#fafbfc] text-[#747b86] hover:border-[#8c9bdc]"
              >
                <File size={20} className="mb-2" />
                <span className="text-sm">Выбрать файлы</span>
              </button>
            ) : (
              <div className="divide-y divide-[#eceef1] rounded-md border border-[#eceef1]">
                {files.map((path) => (
                  <div
                    key={path}
                    className={`flex items-center gap-3 px-3 py-2.5 ${inspectedPath === path ? "bg-[#f7f8ff]" : ""}`}
                  >
                    <File size={16} className="shrink-0 text-[#8b929c]" />
                    <button
                      onClick={() => void inspectFile(path)}
                      className="min-w-0 flex-1 truncate text-left text-sm hover:text-[#3349a8]"
                    >
                      {fileName(path)}
                    </button>
                    <button
                      onClick={() =>
                        setFiles((current) =>
                          current.filter((item) => item !== path),
                        )
                      }
                      className="rounded p-1 text-[#a0a5ad] hover:bg-[#fff1f1] hover:text-red-600"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {inspectedPath && files.includes(inspectedPath) && (
              <div className="mt-3 rounded-md bg-[#f7f8fa] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-xs font-semibold">
                    Метаданные: {fileName(inspectedPath)}
                  </div>
                  <button
                    onClick={() => {
                      setInspectedPath("");
                      setInspectedTags([]);
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
                {inspectBusy ? (
                  <p className="text-xs text-[#858b95]">Чтение…</p>
                ) : (
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {inspectedTags.map((tag) => (
                      <div
                        key={tag.key}
                        className="grid grid-cols-[160px_1fr] gap-3 text-xs"
                      >
                        <span className="text-[#858b95]">{tag.key}</span>
                        <span className="break-all">{tag.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={async () => {
                  const selected = await window.metaFlow.chooseOutput();
                  if (selected) setOutputDir(selected);
                }}
                className="flex shrink-0 items-center gap-2 rounded-md border border-[#dfe2e7] px-3 py-2.5 text-xs font-medium hover:bg-[#f7f8fa]"
              >
                <FolderOpen size={15} /> Папка результата
              </button>
              <span className="min-w-0 truncate text-xs text-[#858b95]">
                {outputDir || "Не выбрана"}
              </span>
              <button
                onClick={process}
                disabled={busy || files.length === 0}
                className="ml-auto flex shrink-0 items-center gap-2 rounded-md bg-[#3349a8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#293d95] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? (
                  "Обработка…"
                ) : (
                  <>
                    <Play size={15} /> Обработать
                  </>
                )}
              </button>
            </div>
            {message && (
              <p className="mt-3 text-xs text-[#667085]">{message}</p>
            )}
            {results.length > 0 && (
              <div className="mt-4 border-t border-[#eceef1] pt-3">
                {results.map((result) => (
                  <div
                    key={result.source}
                    className="flex items-center gap-2 py-1.5 text-xs"
                  >
                    <span
                      className={
                        result.status === "success"
                          ? "text-emerald-600"
                          : "text-red-600"
                      }
                    >
                      {result.status === "success" ? (
                        <Check size={14} />
                      ) : (
                        <X size={14} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {fileName(result.source)}
                    </span>
                    <span className="text-[#858b95]">
                      {result.message ||
                        (result.status === "success" ? "Готово" : "Ошибка")}
                    </span>
                    {result.status === "success" && (
                      <button
                        onClick={() =>
                          window.metaFlow.revealPath(result.output)
                        }
                        className="text-[#4358b2] hover:underline"
                      >
                        Открыть
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </section>
      </div>
    </main>
  );
};

export default App;
