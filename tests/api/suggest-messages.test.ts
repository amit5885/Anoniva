import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest } from "../setup/helpers";

const { generateText } = vi.hoisted(() => ({ generateText: vi.fn() }));
vi.mock("ai", () => ({ generateText }));

import { POST } from "@/app/api/suggest-messages/route";

beforeEach(() => {
  generateText.mockReset();
  generateText.mockResolvedValue({ text: "a?||b?||c?" });
});

describe("POST /api/suggest-messages", () => {
  it("returns suggestions from a model that is still available", async () => {
    const res = await POST(jsonRequest({}));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "a?||b?||c?" });
    expect(generateText.mock.calls[0][0].model.modelId).not.toMatch(/gemini-(1\.|2\.)/);
  });

  it("returns 500 when the AI call fails", async () => {
    generateText.mockRejectedValue(new Error("boom"));
    expect((await POST(jsonRequest({}))).status).toBe(500);
  });

  it("stops calling the AI once the limit is reached", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await POST(jsonRequest({}))).status).toBe(200);
    }
    expect((await POST(jsonRequest({}))).status).toBe(429);
    expect(generateText).toHaveBeenCalledTimes(10);
  });
});
