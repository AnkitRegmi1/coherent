import { useEffect, useState } from "react";
import type { Awareness } from "y-protocols/awareness";

export type Person = { id: number; name: string };

/** Shares our name, and lists everyone else who has the document open. */
export function usePeople(awareness: Awareness, myName: string): Person[] {
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    // The cursor library accepts only hex colours.
    awareness.setLocalStateField("user", { name: myName, color: "#7a3bd1" });
  }, [awareness, myName]);

  useEffect(() => {
    const update = () =>
      setPeople(
        [...awareness.getStates()]
          .filter(([id]) => id !== awareness.clientID)
          .map(([id, state]) => ({ id, name: String(state["user"]?.name ?? "Guest") })),
      );
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [awareness]);

  return people;
}
