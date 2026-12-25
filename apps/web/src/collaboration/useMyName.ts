import { useState } from "react";

const KEY = "coherent-name";

/** The name other people see. It is remembered in this browser. */
export function useMyName(): [string, (name: string) => void] {
  const [name, setName] = useState(() => localStorage.getItem(KEY) ?? "Guest");
  return [
    name,
    (next) => {
      localStorage.setItem(KEY, next);
      setName(next);
    },
  ];
}
