/**
 * The main process's side of Slide Builder's bridge (slides/shared/bridge.ts). Until the slide store is built, each
 * call refuses in plain words, and nothing is made on the disk.
 */
import { Refused } from "../../main/validate";
import { CALLS, type Bridge } from "../shared/bridge";

export function bridge() {
  const notYet = async (): Promise<never> => { throw new Refused("Slide Builder cannot do that yet."); };
  const calls = Object.fromEntries(CALLS.map(name => [name, notYet])) as unknown as { [Name in keyof Bridge]: (...args: unknown[]) => ReturnType<Bridge[Name]> };
  return { calls };
}
