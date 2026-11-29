import { describe, expect, it } from "vitest";
import { feedbackAccess } from "./ai-access";

describe("feedbackAccess", () => {
  it("lets Pro accounts analyse and regenerate any recording", () => {
    expect(feedbackAccess({ isPro: true, freeAiUsed: 40, recordingCoached: true, regenerate: true })).toBe("allowed");
  });

  it("gives free accounts AI feedback on their first recording", () => {
    expect(feedbackAccess({ isPro: false, freeAiUsed: 0, recordingCoached: false, regenerate: false })).toBe("allowed");
  });

  it("lets a free account retry the first recording while coaching has not succeeded", () => {
    expect(feedbackAccess({ isPro: false, freeAiUsed: 0, recordingCoached: false, regenerate: true })).toBe("allowed");
  });

  it("requires Pro for further recordings once the free analysis is used", () => {
    expect(feedbackAccess({ isPro: false, freeAiUsed: 1, recordingCoached: false, regenerate: false })).toBe("pro_required");
  });

  it("requires Pro to regenerate coaching that already succeeded", () => {
    expect(feedbackAccess({ isPro: false, freeAiUsed: 1, recordingCoached: true, regenerate: true })).toBe("pro_required");
    expect(feedbackAccess({ isPro: false, freeAiUsed: 1, recordingCoached: true, regenerate: false })).toBe("allowed");
  });
});
