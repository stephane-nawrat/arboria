import { describe, expect, it, vi } from "vitest";

import * as repository from "@/server/repository/trees";

import { getTreeByCode } from "./trees";

describe("getTreeByCode", () => {
  it.each(["ARB-1", "arb-0001", "../etc/passwd", "ARB-0001;drop", ""])(
    "code mal formé « %s » : null, sans interroger la base",
    async (code) => {
      const read = vi.spyOn(repository, "findTreeByCode");

      expect(await getTreeByCode(code)).toBeNull();
      expect(read).not.toHaveBeenCalled();
      read.mockRestore();
    },
  );

  // Contrôle : sans lui, « pas d'appel » pourrait venir d'un espion qui ne voit rien
  it("code valide : la base est bien interrogée", async () => {
    const read = vi.spyOn(repository, "findTreeByCode").mockResolvedValue(null);

    await getTreeByCode("ARB-0001");

    expect(read).toHaveBeenCalledWith("ARB-0001");
    read.mockRestore();
  });
});
