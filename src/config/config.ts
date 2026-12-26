import { ExtensionGroup, MetadataField, PdfRequirements } from "../types/types";

export const extensionGroups: ExtensionGroup[] = [
  {
    label: "Изображения",
    values: ["jpg", "jpeg", "png", "webp", "tif", "tiff"],
  },
  { label: "Документы", values: ["pdf", "docx"] },
  { label: "Аудио", values: ["mp3", "flac", "wav", "m4a"] },
  { label: "Видео", values: ["mp4", "mov", "mkv", "avi"] },
];

export const pdfDefaults: PdfRequirements = {
  version: "",
  minFileSizeMb: "",
  maxFileSizeMb: "",
  minWidthMm: "",
  maxWidthMm: "",
  minHeightMm: "",
  maxHeightMm: "",
  orientation: "any",
};

export const metadataCatalog: MetadataField[] = [
  {
    id: "image-title",
    label: "Название",
    tag: "XMP-dc:Title",
    formats: ["jpg", "jpeg", "png", "webp", "tif", "tiff"],
  },
  {
    id: "image-author",
    label: "Автор",
    tag: "Artist",
    formats: ["jpg", "jpeg", "png", "webp", "tif", "tiff"],
  },
  {
    id: "image-description",
    label: "Описание",
    tag: "ImageDescription",
    formats: ["jpg", "jpeg", "tif", "tiff"],
  },
  {
    id: "image-copyright",
    label: "Авторские права",
    tag: "Copyright",
    formats: ["jpg", "jpeg", "png", "tif", "tiff"],
  },
  {
    id: "image-date",
    label: "Дата съёмки",
    tag: "DateTimeOriginal",
    formats: ["jpg", "jpeg", "tif", "tiff"],
  },
  {
    id: "image-software",
    label: "Программа",
    tag: "Software",
    formats: ["jpg", "jpeg", "png", "tif", "tiff"],
  },
  { id: "pdf-title", label: "Заголовок", tag: "Title", formats: ["pdf"] },
  { id: "pdf-author", label: "Автор", tag: "Author", formats: ["pdf"] },
  { id: "pdf-subject", label: "Тема", tag: "Subject", formats: ["pdf"] },
  {
    id: "pdf-keywords",
    label: "Ключевые слова",
    tag: "Keywords",
    formats: ["pdf"],
  },
  {
    id: "pdf-creator",
    label: "Приложение, создавшее документ",
    tag: "Creator",
    formats: ["pdf"],
  },
  {
    id: "pdf-producer",
    label: "Программа, сформировавшая PDF",
    tag: "Producer",
    formats: ["pdf"],
  },
  {
    id: "pdf-created",
    label: "Дата создания",
    tag: "CreateDate",
    formats: ["pdf"],
  },
  {
    id: "pdf-modified",
    label: "Дата изменения",
    tag: "ModifyDate",
    formats: ["pdf"],
  },
  { id: "word-author", label: "Автор", tag: "Author", formats: ["docx"] },
  {
    id: "word-organization",
    label: "Организация",
    tag: "Company",
    formats: ["docx"],
  },
  {
    id: "word-created",
    label: "Создано",
    tag: "CreateDate",
    formats: ["docx"],
  },
  {
    id: "word-printed",
    label: "Напечатано",
    tag: "LastPrinted",
    formats: ["docx"],
  },

  {
    id: "audio-title",
    label: "Название",
    tag: "Title",
    formats: ["mp3", "flac", "wav", "m4a"],
  },
  {
    id: "audio-artist",
    label: "Исполнитель",
    tag: "Artist",
    formats: ["mp3", "flac", "wav", "m4a"],
  },
  {
    id: "audio-album",
    label: "Альбом",
    tag: "Album",
    formats: ["mp3", "flac", "wav", "m4a"],
  },
  {
    id: "audio-genre",
    label: "Жанр",
    tag: "Genre",
    formats: ["mp3", "flac", "wav", "m4a"],
  },
  {
    id: "audio-year",
    label: "Год",
    tag: "Year",
    formats: ["mp3", "flac", "wav", "m4a"],
  },
  {
    id: "media-title",
    label: "Название",
    tag: "Title",
    formats: ["mp4", "mov", "mkv", "avi"],
  },
  {
    id: "media-description",
    label: "Описание",
    tag: "Description",
    formats: ["mp4", "mov", "mkv", "avi"],
  },
  {
    id: "media-artist",
    label: "Автор",
    tag: "Artist",
    formats: ["mp4", "mov", "mkv", "avi"],
  },
  {
    id: "media-copyright",
    label: "Авторские права",
    tag: "Copyright",
    formats: ["mp4", "mov", "mkv", "avi"],
  },
];
