export const uid = () => crypto.randomUUID();

export const fileName = (path: string) => path.split(/[\\/]/).pop() || path;

export const inputClass =
  "mt-1.5 w-full rounded-md border border-[#d9dde4] bg-white px-3 py-2 text-sm text-[#20242b] outline-none focus:border-[#7183d6]";

export const labelClass = "block text-xs font-medium text-[#606772]";
